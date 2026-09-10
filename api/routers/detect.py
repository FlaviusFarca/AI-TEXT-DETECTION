import os
import time
import uuid
import hashlib
import datetime
import logging
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Request, BackgroundTasks
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import database
import models_db
import auth
from dependencies import get_client_ip, get_rate_limit_key, check_and_consume_quota, refund_word_quota

logger = logging.getLogger("textscan.routers.detect")
router = APIRouter(tags=["Detection"])
_last_task_cleanup = 0.0

class DetectRequest(BaseModel):
    text: str = Field(..., max_length=150_000)
    models: Optional[List[str]] = ["v2"]
    model: Optional[str] = "v2"
    threshold: Optional[float] = Field(0.5, ge=0.0, le=1.0)

class BatchItem(BaseModel):
    filename: str
    text: str = Field(..., max_length=150_000)

class BatchDetectRequest(BaseModel):
    items: List[BatchItem] = Field(..., max_items=50)
    models: Optional[List[str]] = ["v2"]
    model: Optional[str] = "v2"
    threshold: Optional[float] = Field(0.5, ge=0.0, le=1.0)

@router.post("/api/detect")
def detect(
    req: DetectRequest,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter, execute_detection_pipeline
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(req.text) > 150_000:
        raise HTTPException(status_code=413, detail="Payload too large. Maximum text length is 150,000 characters (~25,000 words).")
        
    words_count = len(req.text.strip().split())
    target_user_id = check_and_consume_quota(request=request, user=user, words_count=words_count, db=db)

    try:
        return execute_detection_pipeline(
            text=req.text,
            models=req.models,
            model=req.model,
            threshold=req.threshold,
            user_id=target_user_id,
            db=db
        )
    except HTTPException:
        refund_word_quota(request=request, user=user, words_count=words_count, db=db)
        raise
    except Exception as e:
        refund_word_quota(request=request, user=user, words_count=words_count, db=db)
        logger.exception("Detection pipeline failure: %s", e)
        is_prod = os.environ.get("ENVIRONMENT", "development").lower() == "production"
        err_msg = "Internal server error during forensic text evaluation. Please retry." if is_prod else str(e)
        raise HTTPException(status_code=500, detail=err_msg)

@router.post("/api/tasks/detect")
def create_detection_task(
    req: DetectRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter, task_store, process_detection_task
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(req.text) > 150_000:
        raise HTTPException(status_code=413, detail="Payload too large. Maximum text length is 150,000 characters (~25,000 words).")
        
    words_count = len(req.text.strip().split())
    target_user_id = check_and_consume_quota(request=request, user=user, words_count=words_count, db=db)

    # Throttled periodic cleanup of expired in-memory tasks (> 1 hour, checked every 10 min)
    global _last_task_cleanup
    now_ts = time.time()
    if now_ts - _last_task_cleanup > 600:
        _last_task_cleanup = now_ts
        task_store.cleanup_expired()

    task_id = str(uuid.uuid4())
    client_ip = get_client_ip(request)
    task_store[task_id] = {
        "task_id": task_id,
        "user_id": target_user_id,
        "client_ip": client_ip,
        "status": "queued",
        "progress": 10,
        "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "timestamp": now_ts,
        "result": None,
        "error": None,
    }

    # Dispatch to Celery worker only if REDIS_URL is explicitly configured;
    # otherwise immediately use FastAPI in-process background tasks (instant, zero delay)
    celery_dispatched = False
    redis_url = os.environ.get("REDIS_URL", "").strip()
    if redis_url:
        try:
            from tasks import process_detection_task_celery, celery_app
            # Inspect active workers with a fast ping to verify worker availability
            inspector = celery_app.control.inspect(timeout=0.5)
            active_workers = inspector.ping() if inspector else None
            if active_workers:
                process_detection_task_celery.apply_async(
                    kwargs={
                        "task_id": task_id,
                        "text": req.text,
                        "models": req.models,
                        "model": req.model,
                        "threshold": req.threshold,
                        "user_id": target_user_id,
                    },
                    retry=False,
                )
                celery_dispatched = True
                logger.info("Dispatched task %s to active Celery worker", task_id)
            else:
                logger.warning("Redis connected but no active Celery workers responded; falling back to in-process worker for %s", task_id)
        except Exception as c_err:
            logger.warning("Celery dispatch unavailable (%s), queuing via in-process background worker", c_err)

    if not celery_dispatched:
        background_tasks.add_task(
            process_detection_task,
            task_id=task_id,
            text=req.text,
            models=req.models,
            model=req.model,
            threshold=req.threshold,
            user_id=target_user_id,
        )

    return {
        "task_id": task_id,
        "status": "queued",
        "progress": 10,
        "poll_url": f"/api/tasks/{task_id}",
    }

@router.get("/api/tasks/{task_id}")
def get_task_status(
    task_id: str,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user)
):
    from main import task_store
    task = task_store.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found or expired.")

    # Ownership verification
    task_user_id = task.get("user_id")
    task_client_ip = task.get("client_ip")

    if task_user_id is not None:
        if not user or user.id != task_user_id:
            logger.warning("Ownership verification failed for task %s (task_user=%s, caller=%s)", task_id, task_user_id, user.id if user else "anonymous")
            raise HTTPException(
                status_code=403,
                detail="Access denied: You do not have permission to inspect this evaluation task."
            )
    elif task_client_ip:
        caller_ip = get_client_ip(request)
        loopback_set = {"127.0.0.1", "::1", "localhost", "testclient", "testserver"}
        is_same_caller = (caller_ip == task_client_ip) or (caller_ip in loopback_set and task_client_ip in loopback_set)
        if not is_same_caller:
            logger.warning("Ownership verification failed for guest task %s (task_ip=%s, caller_ip=%s)", task_id, task_client_ip, caller_ip)
            raise HTTPException(
                status_code=403,
                detail="Access denied: You do not have permission to inspect this evaluation task."
            )
    
    resp = {
        "task_id": task_id,
        "status": task["status"],
        "progress": task.get("progress", 0),
        "created_at": task["created_at"],
    }
    if task["status"] == "completed":
        resp["result"] = task["result"]
        resp["completed_at"] = task.get("completed_at")
    elif task["status"] == "failed":
        resp["error"] = task.get("error")
        resp["completed_at"] = task.get("completed_at")
    return resp

@router.post("/api/batch-detect")
def batch_detect(
    req: BatchDetectRequest,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter, run_model_inference
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.items:
        raise HTTPException(status_code=400, detail="No items provided.")
        
    total_batch_words = sum(len(item.text.strip().split()) for item in req.items if item.text.strip())
    target_user_id = check_and_consume_quota(request=request, user=user, words_count=total_batch_words, db=db, is_batch=True)

    results = []
    target_models = req.models if (req.models and len(req.models) > 0) else ([req.model] if req.model != "compare" else ["v1", "v2"])
    
    items_data = []
    try:
        for item in req.items:
            fname = item.filename or "Document"
            text = item.text
            if not text.strip():
                continue
            
            doc_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
            w_cnt = len(text.strip().split())
            c_cnt = len(text)
            
            for m_key in target_models:
                res = run_model_inference(m_key, text, req.threshold)
                suffix = f" [{m_key.upper()}]" if len(target_models) > 1 else ""
                res["source_filename"] = f"{fname}{suffix}"
                res["sha256_hash"] = doc_hash
                results.append(res)
                items_data.append((res, doc_hash, text, w_cnt, c_cnt, m_key))
    except Exception as inf_err:
        refund_word_quota(request=request, user=user, words_count=total_batch_words, db=db)
        logger.exception("Batch detection inference failure: %s", inf_err)
        raise

    try:
        # Quota was already atomically consumed in check_and_consume_quota
        store_full_text = os.environ.get("STORE_FULL_TEXT_ENABLED", "false").lower() == "true"
        for res, doc_hash, text_content, w_cnt, c_cnt, m_key in items_data:
            if target_user_id is None:
                # Anonymous guest scans: strictly zero retention of text under GDPR
                rec_snippet = f"[Anonymous Evaluation - {w_cnt} words]"
                rec_full_text = None
            else:
                rec_snippet = text_content[:120]
                rec_full_text = text_content if store_full_text else None

            scan_record = models_db.ScanRecord(
                user_id=target_user_id,
                source_filename=res.get("source_filename", "Batch Document"),
                text_snippet=rec_snippet,
                full_text=rec_full_text,
                word_count=w_cnt,
                char_count=c_cnt,
                prob_ai=float(res.get("prob_ai", 0.0)),
                prob_human=float(res.get("prob_human", 0.0)),
                verdict=str(res.get("label", "Unknown")),
                model_key=str(res.get("model_key") or m_key or "v2"),
                num_chunks=int(res.get("num_chunks", 1)),
                sha256_hash=doc_hash,
            )
            db.add(scan_record)
        db.commit()
    except Exception as db_err:
        db.rollback()
        logger.warning("SQL Database Warning (batch): %s", db_err)

    return {"results": results}