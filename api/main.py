import io
import csv
import base64
import time
import datetime
import hashlib
import secrets
import os
import json
import uuid
import logging
from collections import defaultdict
from contextlib import asynccontextmanager
from typing import List, Optional, Dict, Any

from dotenv import load_dotenv

# Load environment configuration (.env from project root or current dir)
load_dotenv()
load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from fastapi import FastAPI, HTTPException, Request, Depends, status, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
import uvicorn

# ── Logging Configuration (Text & Structured JSON for Datadog / ELK) ────────
class JSONLogFormatter(logging.Formatter):
    """Structured JSON log formatter for ELK / Datadog / CloudWatch."""
    def format(self, record: logging.LogRecord) -> str:
        log_entry = {
            "timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
        }
        if record.exc_info:
            log_entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(log_entry)

log_format = os.environ.get("LOG_FORMAT", "text").lower()
log_handler = logging.StreamHandler()
if log_format == "json":
    log_handler.setFormatter(JSONLogFormatter())
else:
    log_handler.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] [%(name)s]: %(message)s"))

root_logger = logging.getLogger()
root_logger.setLevel(logging.INFO)
if not any(type(h) is logging.StreamHandler for h in root_logger.handlers):
    root_logger.addHandler(log_handler)
logger = logging.getLogger("textscan")

# ── Optional Sentry Error Tracking Integration ──────────────────────────────
sentry_dsn = os.environ.get("SENTRY_DSN")
if sentry_dsn:
    try:
        import sentry_sdk
        from sentry_sdk.integrations.fastapi import FastApiIntegration
        sentry_sdk.init(
            dsn=sentry_dsn,
            traces_sample_rate=float(os.environ.get("SENTRY_TRACES_SAMPLE_RATE", "0.2")),
            environment=os.environ.get("ENVIRONMENT", "development"),
            integrations=[FastApiIntegration()],
        )
        logger.info("Sentry monitoring integration initialized")
    except Exception as sentry_err:
        logger.warning("Failed to initialize Sentry: %s", sentry_err)

import database
import models_db
import auth
from model_engine import engine
from stylometric_engine import stylometric_engine
from linguistics import compute_text_linguistics
from dependencies import get_client_ip, get_rate_limit_key, check_and_consume_quota

from services.rate_limiter import (
    InMemoryRateLimiter,
    RateLimiter,
    InMemoryGuestQuotaLimiter,
    GuestQuotaLimiter,
)

def is_production() -> bool:
    return (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"

is_prod = is_production()

rate_limiter = RateLimiter(requests_per_minute=120)
guest_quota_limiter = GuestQuotaLimiter(daily_word_limit=1500)
redis_client = getattr(rate_limiter, "redis_client", None)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Validate auth security configuration
    auth.validate_auth_config()

    # C4: Refuse startup in production if Redis is unreachable to prevent per-worker guest quota bypass
    if is_production():
        redis_conn = getattr(guest_quota_limiter, "redis_client", None) or getattr(rate_limiter, "redis_client", None)
        redis_ok = False
        if redis_conn:
            try:
                redis_ok = bool(redis_conn.ping())
            except Exception:
                redis_ok = False
        if not redis_ok:
            allow_in_mem = os.environ.get("ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION", "false").strip().lower() in ("true", "1")
            if not allow_in_mem:
                logger.critical(
                    "FATAL SECURITY GUARD: Redis is unreachable in production environment. "
                    "Refusing startup to prevent multi-worker guest quota circumvention. "
                    "Configure REDIS_URL or set ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION=true to override."
                )
                raise RuntimeError(
                    "Redis is unreachable in production mode. Refusing startup to prevent per-worker guest quota circumvention. "
                    "Configure REDIS_URL or set ALLOW_IN_MEMORY_QUOTA_IN_PRODUCTION=true to allow in-memory fallback."
                )

        stripe_key = os.environ.get("STRIPE_SECRET_KEY")
        webhook_sec = os.environ.get("STRIPE_WEBHOOK_SECRET")
        if stripe_key and not webhook_sec:
            logger.critical("FATAL SECURITY GUARD: STRIPE_SECRET_KEY is configured in production without STRIPE_WEBHOOK_SECRET.")
            raise RuntimeError(
                "FATAL SECURITY CONFIGURATION: STRIPE_WEBHOOK_SECRET must be defined in production when Stripe billing is enabled. "
                "Refusing startup to prevent unsigned webhook payment forgery."
            )

    # Initialize SQL database & tables
    database.init_db()
    # Pre-warm tokenizer
    engine.load()
    # Pre-warm primary RoBERTa model and stylometric engine before accepting traffic
    try:
        engine.get_model("v2")
        logger.info("Pre-warmed RoBERTa v2 neural model into memory.")
    except Exception as e:
        logger.warning("Could not pre-warm RoBERTa v2 model: %s", e)

    try:
        stylometric_engine.load()
        logger.info("Pre-warmed Stylometric engine into memory.")
    except Exception as e:
        logger.warning("Could not pre-warm stylometric engine: %s", e)

    yield

app = FastAPI(
    title="TextScan AI Detector API",
    lifespan=lifespan,
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

# Setup CORS for the Next.js frontend (strict production origin enforcement)
cors_origins_env = os.environ.get("CORS_ORIGINS")

if is_prod:
    if cors_origins_env:
        allow_origins = [orig.strip() for orig in cors_origins_env.split(",") if orig.strip()]
    else:
        # In strict production without explicit CORS_ORIGINS, reject arbitrary origins
        allow_origins = []
        logger.warning("Production environment active with no CORS_ORIGINS defined.")
else:
    if cors_origins_env:
        allow_origins = [orig.strip() for orig in cors_origins_env.split(",") if orig.strip()]
    else:
        allow_origins = [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "http://localhost:8000",
            "http://127.0.0.1:8000",
        ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── CSRF Defense Middleware for HttpOnly Cookie Sessions ──────────────────────
@app.middleware("http")
async def csrf_protection_middleware(request: Request, call_next):
    if request.method in ["POST", "PUT", "PATCH", "DELETE"]:
        has_auth_cookie = bool(request.cookies.get("access_token"))
        has_auth_header = bool(request.headers.get("Authorization") or request.headers.get("X-API-Key"))
        
        if has_auth_cookie and not has_auth_header:
            path = request.url.path
            if not (path.startswith("/api/auth/login") or path.startswith("/api/auth/register")):
                origin = request.headers.get("Origin") or request.headers.get("Referer")
                csrf_token_header = request.headers.get("X-CSRF-Token")
                csrf_token_cookie = request.cookies.get("csrf_token")
                
                is_valid_origin = False
                if origin:
                    from urllib.parse import urlparse
                    try:
                        parsed_origin = urlparse(origin)
                        origin_netloc = parsed_origin.netloc.lower()
                        origin_scheme = parsed_origin.scheme.lower()
                        for allowed in allow_origins:
                            parsed_allowed = urlparse(allowed)
                            if (parsed_allowed.netloc.lower() == origin_netloc and 
                                parsed_allowed.scheme.lower() == origin_scheme):
                                is_valid_origin = True
                                break
                    except Exception:
                        is_valid_origin = False
                else:
                    host = request.headers.get("host", "")
                    curr_env = (os.environ.get("ENVIRONMENT") or "development").strip().lower()
                    if curr_env == "testing" and ("testserver" in host or request.url.hostname in ("testserver", "localhost", "127.0.0.1")):
                        is_valid_origin = True
                
                token_matches = bool(
                    csrf_token_header
                    and csrf_token_cookie
                    and secrets.compare_digest(csrf_token_header, csrf_token_cookie)
                )

                if not is_valid_origin and not token_matches:
                    logger.warning("CSRF validation rejected request from %s on %s", origin, path)
                    response_headers = {}
                    req_origin = request.headers.get("origin")
                    if req_origin:
                        response_headers["Access-Control-Allow-Origin"] = req_origin
                        response_headers["Access-Control-Allow-Credentials"] = "true"
                    return Response(
                        content=json.dumps({"detail": "CSRF validation failed: Origin not authorized or missing X-CSRF-Token header."}),
                        status_code=403,
                        media_type="application/json",
                        headers=response_headers,
                    )

    response = await call_next(request)
    return response

# ── Model Inference & Detection Helpers ───────────────────────────────────────

def run_model_inference(m_key: str, text: str, threshold: float) -> dict:
    if m_key == "v1":
        res = engine.predict("v1", text, threshold)
        res["model"] = "RoBERTa v1 — ChatGPT only"
        res["model_key"] = "v1"
        res["threshold_pct"] = threshold * 100
    elif m_key == "v2":
        res = engine.predict("v2", text, threshold)
        res["model"] = "RoBERTa v2 — Multi-Model"
        res["model_key"] = "v2"
        res["threshold_pct"] = threshold * 100
    elif m_key in ["rf", "stylometric", "statistical"]:
        res = stylometric_engine.predict(text, threshold)
        res["model"] = "Stylometric Random Forest"
        res["model_key"] = "rf"
        res["threshold_pct"] = threshold * 100
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid model '{m_key}'. Supported models: 'v1', 'v2', 'rf'."
        )
    res["timestamp"] = datetime.datetime.now(datetime.timezone.utc).isoformat()
    return res

def execute_detection_pipeline(
    text: str,
    models: Optional[List[str]],
    model: Optional[str],
    threshold: float,
    user_id: Optional[int],
    db: Optional[Session] = None
) -> dict:
    ling_stats = compute_text_linguistics(text)
    
    if models and len(models) > 0:
        target_models = models
    elif model == "compare":
        target_models = ["v1", "v2"]
    elif model:
        target_models = [model]
    else:
        target_models = ["v2"]
        
    results = [run_model_inference(m, text, threshold) for m in target_models]
    mode = "single" if len(results) == 1 else "compare"

    doc_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
    words_count = len(text.strip().split())
    chars_count = len(text)

    for r in results:
        r["sha256_hash"] = doc_hash

    if db and user_id:
        try:
            target_user = db.query(models_db.User).filter(models_db.User.id == user_id).first()
            # Quota was already atomically reserved & incremented in check_and_consume_quota

            # Data minimization: full_text is disabled by default (opt-in via STORE_FULL_TEXT_ENABLED);
            # a 120-char snippet, SHA-256 hash, and sentence segments (for /verify/{hash}) are stored.
            store_full_text = os.environ.get("STORE_FULL_TEXT_ENABLED", "false").strip().lower() in ("true", "1")
            rec_full_text = text if store_full_text else None
            import json
            for r in results:
                segs = r.get("all_segments")
                segs_json = json.dumps(segs) if segs else None
                scan_record = models_db.ScanRecord(
                    user_id=target_user.id if target_user else None,
                    source_filename="Direct Input",
                    text_snippet=text[:120],
                    full_text=rec_full_text,
                    segments_json=segs_json,
                    word_count=words_count,
                    char_count=chars_count,
                    prob_ai=float(r.get("prob_ai", 0.0)),
                    prob_human=float(r.get("prob_human", 0.0)),
                    verdict=str(r.get("label", "Unknown")),
                    model_key=str(r.get("model_key", "v2")),
                    num_chunks=int(r.get("num_chunks", 1)),
                    sha256_hash=doc_hash,
                )
                db.add(scan_record)
            db.commit()
        except Exception as db_err:
            db.rollback()
            logger.warning("SQL Database Warning: %s", db_err)
    elif db:
        try:
            # Anonymous guest scans: omit raw text_snippet and full_text; keep segments_json for /verify/{hash}
            import json
            for r in results:
                segs = r.get("all_segments")
                segs_json = json.dumps(segs) if segs else None
                scan_record = models_db.ScanRecord(
                    user_id=None,
                    source_filename="Direct Input",
                    text_snippet=f"[Anonymous Evaluation - {words_count} words]",
                    full_text=None,
                    segments_json=segs_json,
                    word_count=words_count,
                    char_count=chars_count,
                    prob_ai=float(r.get("prob_ai", 0.0)),
                    prob_human=float(r.get("prob_human", 0.0)),
                    verdict=str(r.get("label", "Unknown")),
                    model_key=str(r.get("model_key", "v2")),
                    num_chunks=int(r.get("num_chunks", 1)),
                    sha256_hash=doc_hash,
                )
                db.add(scan_record)
            db.commit()
        except Exception as db_err:
            db.rollback()
            logger.warning("SQL Database Warning (guest scan): %s", db_err)
    
    return {
        "results": results,
        "mode": mode,
        "linguistics": ling_stats,
        "sha256_hash": doc_hash,
    }

# ── Background Tasks Store & Worker ───────────────────────────────────────────
from services.task_store import TaskDict, DistributedTaskStore

task_store = DistributedTaskStore(prefix="task")

def process_detection_task(
    task_id: str,
    text: str,
    models: Optional[List[str]],
    model: Optional[str],
    threshold: float,
    user_id: Optional[int],
):
    try:
        task_store.update(task_id, {"status": "processing", "progress": 35})
        db = database.SessionLocal()
        try:
            task_store.update(task_id, {"progress": 65})
            res = execute_detection_pipeline(
                text=text,
                models=models,
                model=model,
                threshold=threshold,
                user_id=user_id,
                db=db,
            )
            task_store.update(task_id, {
                "status": "completed",
                "progress": 100,
                "result": res,
                "completed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            })
        finally:
            db.close()
    except Exception as exc:
        logger.error("Background task %s failed: %s", task_id, exc, exc_info=True)
        # Automatic quota refund on inference crash
        try:
            words_count = len(text.strip().split())
            t_data = task_store.get(task_id) or {}
            c_ip = t_data.get("client_ip")
            if user_id is not None:
                r_db = database.SessionLocal()
                try:
                    from sqlalchemy import update
                    stmt = (
                        update(models_db.User)
                        .where(models_db.User.id == user_id)
                        .values(words_used=models_db.User.words_used - words_count)
                    )
                    r_db.execute(stmt)
                    r_db.commit()
                finally:
                    r_db.close()
            elif c_ip:
                guest_quota_limiter.refund(c_ip, words_count)
        except Exception as ref_err:
            logger.warning("Failed to refund quota on background task %s failure: %s", task_id, ref_err)

        task_store.update(task_id, {
            "status": "failed",
            "progress": 0,
            "error": str(exc),
            "completed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        })

# ── Root & Health ─────────────────────────────────────────────────────────────

@app.get("/")
def read_root():
    return {"status": "online", "engine": "TextScan Multi-LLM RoBERTa & Stylometric Engine"}

@app.get("/health")
def health_check(db: Session = Depends(database.get_db)):
    health_status = {
        "status": "healthy",
        "database": "unknown",
        "redis": "disabled",
        "models": "ready" if getattr(engine.loader, "models", None) else "idle"
    }
    
    # Check Database connectivity
    try:
        from sqlalchemy import text
        db.execute(text("SELECT 1"))
        health_status["database"] = "up"
    except Exception as e:
        health_status["database"] = f"down: {e}"
        health_status["status"] = "degraded"

    # Check Redis connectivity
    r_client = redis_client or getattr(rate_limiter, "redis_client", None)
    if r_client:
        try:
            if r_client.ping():
                health_status["redis"] = "up"
            else:
                health_status["redis"] = "unresponsive"
                health_status["status"] = "degraded"
        except Exception as e:
            health_status["redis"] = f"down: {e}"
            health_status["status"] = "degraded"
            
    status_code = 200 if health_status["status"] == "healthy" else 503
    return Response(content=json.dumps(health_status), status_code=status_code, media_type="application/json")

# ── Include Modular Routers ───────────────────────────────────────────────────

from routers.auth import router as auth_router
from routers.detect import router as detect_router
from routers.saas import router as saas_router
from routers.files import router as files_router
from routers.pdf import router as pdf_router

app.include_router(auth_router)
app.include_router(detect_router)
app.include_router(saas_router)
app.include_router(files_router)
app.include_router(pdf_router)

# ── Include Versioned API Routes (/api/v1/* aliases) ──────────────────────────
# Enterprise clients can pin to /api/v1/* while existing callers use /api/*
from fastapi import APIRouter
v1_router = APIRouter(prefix="/api/v1")

registered_v1_paths = set()
for r in [auth_router, detect_router, saas_router, files_router, pdf_router]:
    for route in r.routes:
        if hasattr(route, "path") and route.path.startswith("/api/"):
            subpath = route.path[len("/api"):]
            route_methods = tuple(sorted(route.methods or []))
            route_key = (subpath, route_methods)
            if not subpath.startswith("/v1") and route_key not in registered_v1_paths:
                registered_v1_paths.add(route_key)
                v1_router.add_api_route(
                    subpath,
                    route.endpoint,
                    methods=route.methods,
                    response_model=getattr(route, "response_model", None),
                    status_code=getattr(route, "status_code", 200),
                    tags=route.tags,
                    dependencies=route.dependencies,
                    summary=getattr(route, "summary", None),
                    description=getattr(route, "description", None),
                )

app.include_router(v1_router)

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)