import datetime
import logging
from typing import Optional, List
import database
from celery_app import celery_app

logger = logging.getLogger("textscan.celery_tasks")

@celery_app.task(name="tasks.process_detection_task_celery", bind=True)
def process_detection_task_celery(
    self,
    task_id: str,
    text: str,
    models: Optional[List[str]],
    model: Optional[str],
    threshold: float,
    user_id: Optional[int],
):
    """
    Asynchronous Celery task for computing deep neural & stylometric inference.
    Executes in a dedicated background worker, eliminating event loop blockage.
    Updates DistributedTaskStore in Redis for real-time frontend polling.
    """
    from main import task_store, execute_detection_pipeline
    logger.info("Celery worker starting detection task %s", task_id)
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
            return res
        finally:
            db.close()
    except Exception as exc:
        logger.error("Celery worker task %s failed: %s", task_id, exc, exc_info=True)
        from main import task_store, guest_quota_limiter
        try:
            words_count = len(text.strip().split())
            t_data = task_store.get(task_id) or {}
            c_ip = t_data.get("client_ip")
            if user_id is not None:
                import models_db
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
            logger.warning("Celery quota refund failed on task %s: %s", task_id, ref_err)

        task_store.update(task_id, {
            "status": "failed",
            "progress": 0,
            "error": str(exc),
            "completed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        })
        raise exc