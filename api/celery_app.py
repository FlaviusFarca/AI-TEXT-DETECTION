import os
import logging
from celery import Celery

logger = logging.getLogger("textscan.celery")

redis_url = os.environ.get("REDIS_URL", "").strip() or "redis://127.0.0.1:6379/0"

celery_app = Celery(
    "textscan",
    broker=redis_url,
    backend=redis_url,
    include=["tasks"],
)

celery_app.conf.update(
    broker_connection_retry=False,
    broker_connection_retry_on_startup=False,
    broker_connection_max_retries=0,
    task_publish_retry=False,
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=300,
    task_soft_time_limit=240,
)