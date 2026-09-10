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
root_logger.handlers = [log_handler]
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
            environment=os.environ.get("ENVIRONMENT", "production"),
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

class InMemoryRateLimiter:
    """In-memory sliding window rate limiter supporting per-user, per-API-key, and per-IP keys."""
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.requests = defaultdict(list)
        self.last_cleanup = time.time()
        
    def check(self, key: str) -> bool:
        now = time.time()
        window = now - 60
        if len(self.requests) > 1000 or (now - self.last_cleanup > 60):
            self.last_cleanup = now
            dead_keys = [k for k, v in list(self.requests.items()) if not v or v[-1] <= window]
            for k in dead_keys:
                self.requests.pop(k, None)

        self.requests[key] = [t for t in self.requests[key] if t > window]
        if len(self.requests[key]) >= self.rpm:
            return False
        self.requests[key].append(now)
        return True

class RateLimiter:
    """Distributed Redis rate limiter with transparent fallback to in-memory sliding window."""
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.in_memory = InMemoryRateLimiter(requests_per_minute=requests_per_minute)
        self.redis_client = None
        
        redis_url = os.environ.get("REDIS_URL")
        if redis_url:
            try:
                import redis
                client = redis.from_url(redis_url, decode_responses=True)
                client.ping()
                self.redis_client = client
                logger.info("Distributed Redis rate limiter initialized (%s)", redis_url)
            except Exception as e:
                logger.warning("Redis rate limiter unavailable (%s), falling back to in-memory: %s", redis_url, e)
                self.redis_client = None

    def check(self, key: str) -> bool:
        if self.redis_client:
            try:
                r_key = f"ratelimit:{key}"
                current = self.redis_client.incr(r_key)
                if current == 1:
                    self.redis_client.expire(r_key, 60)
                return current <= self.rpm
            except Exception as e:
                logger.warning("Redis rate limit check error (%s), using in-memory fallback", e)
                return self.in_memory.check(key)
        return self.in_memory.check(key)

rate_limiter = RateLimiter(requests_per_minute=120)

# ── Guest Quota Limiter (1,500 words per IP per 24h) ──────────────────────────
class InMemoryGuestQuotaLimiter:
    def __init__(self, daily_word_limit: int = 1500):
        self.daily_limit = daily_word_limit
        self.usage = defaultdict(lambda: {"words": 0, "reset_at": 0.0})

    def check_and_increment(self, ip: str, words_count: int) -> bool:
        now = time.time()
        if len(self.usage) > 2000:
            stale_ips = [k for k, v in list(self.usage.items()) if now > v["reset_at"] + 86400]
            for sip in stale_ips:
                self.usage.pop(sip, None)

        data = self.usage[ip]
        if now >= data["reset_at"]:
            data["words"] = 0
            data["reset_at"] = now + 86400

        if data["words"] + words_count > self.daily_limit:
            return False
        data["words"] += words_count
        return True

    def get_remaining(self, ip: str) -> int:
        now = time.time()
        data = self.usage[ip]
        if now >= data["reset_at"]:
            return self.daily_limit
        return max(0, self.daily_limit - data["words"])

    def refund(self, ip: str, words_count: int):
        data = self.usage[ip]
        data["words"] = max(0, data["words"] - words_count)

LUA_ATOMIC_GUEST_QUOTA = """
local current = redis.call('GET', KEYS[1])
local inc = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

local current_val = current and tonumber(current) or 0
if current_val + inc > limit then
    return 0
else
    local val = redis.call('INCRBY', KEYS[1], inc)
    if val == inc then
        redis.call('EXPIRE', KEYS[1], ttl)
    end
    return 1
end
"""

class GuestQuotaLimiter:
    def __init__(self, daily_word_limit: int = 1500, redis_client=None):
        self.daily_limit = daily_word_limit
        self.in_memory = InMemoryGuestQuotaLimiter(daily_word_limit=daily_word_limit)
        self.redis_client = redis_client

        if self.redis_client is None:
            redis_url = os.environ.get("REDIS_URL")
            if redis_url:
                try:
                    import redis
                    client = redis.from_url(redis_url, decode_responses=True)
                    client.ping()
                    self.redis_client = client
                    logger.info("Distributed Redis guest quota tracker initialized (%s)", redis_url)
                except Exception as e:
                    logger.warning("Redis guest quota unavailable (%s), falling back to in-memory: %s", redis_url, e)
                    self.redis_client = None

    def check_and_increment(self, ip: str, words_count: int) -> bool:
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                if hasattr(self.redis_client, "eval"):
                    try:
                        res = self.redis_client.eval(LUA_ATOMIC_GUEST_QUOTA, 1, r_key, words_count, self.daily_limit, 86400)
                        if res:
                            # Shadow-sync into in-memory to prevent quota bypass if Redis goes down
                            val = self.redis_client.get(r_key)
                            if val:
                                self.in_memory.usage[ip] = {"words": int(val), "reset_at": time.time() + 86400}
                        return bool(res)
                    except Exception as lua_err:
                        logger.warning("Redis Lua script failed (%s), falling back to incrby pipeline", lua_err)
                current = self.redis_client.incrby(r_key, words_count)
                if current == words_count:
                    self.redis_client.expire(r_key, 86400)
                if current > self.daily_limit:
                    self.redis_client.decrby(r_key, words_count)
                    return False
                self.in_memory.usage[ip] = {"words": int(current), "reset_at": time.time() + 86400}
                return True
            except Exception as e:
                logger.warning("Redis guest quota check error (%s), using in-memory fallback", e)
                return self.in_memory.check_and_increment(ip, words_count)
        return self.in_memory.check_and_increment(ip, words_count)

    def get_remaining(self, ip: str) -> int:
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                val = self.redis_client.get(r_key)
                used = int(val) if val else 0
                self.in_memory.usage[ip] = {"words": used, "reset_at": time.time() + 86400}
                return max(0, self.daily_limit - used)
            except Exception as e:
                logger.warning("Redis guest quota get_remaining error (%s), using in-memory fallback", e)
                return self.in_memory.get_remaining(ip)
        return self.in_memory.get_remaining(ip)

    def refund(self, ip: str, words_count: int):
        if self.redis_client:
            try:
                r_key = f"guest_quota:{ip}"
                val = self.redis_client.decrby(r_key, words_count)
                if val < 0:
                    self.redis_client.set(r_key, 0)
            except Exception as e:
                logger.warning("Redis guest quota refund error (%s)", e)
        self.in_memory.refund(ip, words_count)

guest_quota_limiter = GuestQuotaLimiter(daily_word_limit=1500)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Validate auth security configuration
    auth.validate_auth_config()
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

def is_production() -> bool:
    return (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"

is_prod = is_production()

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
                    if "testserver" in host or request.url.hostname in ("testserver", "localhost", "127.0.0.1"):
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
        return res
    elif m_key == "v2":
        res = engine.predict("v2", text, threshold)
        res["model"] = "RoBERTa v2 — 5 AI models"
        res["model_key"] = "v2"
        res["threshold_pct"] = threshold * 100
        return res
    elif m_key in ["rf", "stylometric", "statistical"]:
        res = stylometric_engine.predict(text, threshold)
        res["model"] = "Stylometric Random Forest"
        res["model_key"] = "rf"
        res["threshold_pct"] = threshold * 100
        return res
    else:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid model '{m_key}'. Supported models: 'v1', 'v2', 'rf'."
        )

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

            # Zero Retention & GDPR compliance:
            # Full text is never retained in the database; only a short snippet for history preview
            # and cryptographic SHA-256 hash for document audit verification.
            store_full_text = os.environ.get("STORE_FULL_TEXT_ENABLED", "false").lower() == "true"
            for r in results:
                scan_record = models_db.ScanRecord(
                    user_id=target_user.id if target_user else None,
                    source_filename="Direct Input",
                    text_snippet=text[:120],
                    full_text=text if store_full_text else None,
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
        # Anonymous guest scans: strictly zero retention of text under GDPR
        try:
            for r in results:
                scan_record = models_db.ScanRecord(
                    user_id=None,
                    source_filename="Direct Input",
                    text_snippet=f"[Anonymous Evaluation - {words_count} words]",
                    full_text=None,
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
class TaskDict(dict):
    def __init__(self, store, task_id: str, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._store = store
        self._task_id = task_id

    def __setitem__(self, key, value):
        super().__setitem__(key, value)
        if self._store is not None:
            self._store._sync_task(self._task_id, dict(self))

    def update(self, *args, **kwargs):
        super().update(*args, **kwargs)
        if self._store is not None:
            self._store._sync_task(self._task_id, dict(self))

class DistributedTaskStore:
    def __init__(self, redis_client=None, default_ttl: int = 3600, prefix: str = "task"):
        self.default_ttl = default_ttl
        self.prefix = prefix
        self.in_memory: Dict[str, Dict[str, Any]] = {}
        self.redis_client = redis_client

        if self.redis_client is None:
            redis_url = os.environ.get("REDIS_URL")
            if redis_url:
                try:
                    import redis
                    client = redis.from_url(redis_url, decode_responses=True)
                    client.ping()
                    self.redis_client = client
                    logger.info("Distributed Redis TaskStore initialized (%s)", redis_url)
                except Exception as e:
                    logger.warning("Redis TaskStore unavailable (%s), falling back to in-memory: %s", redis_url, e)
                    self.redis_client = None

    def _redis_key(self, task_id: str) -> str:
        return f"{self.prefix}:{task_id}"

    def _sync_task(self, task_id: str, data: Dict[str, Any]) -> None:
        self.in_memory[task_id] = data
        if self.redis_client:
            try:
                self.redis_client.setex(self._redis_key(task_id), self.default_ttl, json.dumps(data))
            except Exception as e:
                logger.warning("Redis TaskStore sync error (%s)", e)

    def get(self, task_id: str) -> Optional[TaskDict]:
        if self.redis_client:
            try:
                raw = self.redis_client.get(self._redis_key(task_id))
                if raw:
                    data = json.loads(raw)
                    return TaskDict(self, task_id, data)
            except Exception as e:
                logger.warning("Redis TaskStore get error (%s), using in-memory fallback", e)
        val = self.in_memory.get(task_id)
        if val is not None:
            return TaskDict(self, task_id, val)
        return None

    def set(self, task_id: str, data: Dict[str, Any], ttl: Optional[int] = None) -> None:
        expiry = ttl or self.default_ttl
        self.in_memory[task_id] = data
        if self.redis_client:
            try:
                self.redis_client.setex(self._redis_key(task_id), expiry, json.dumps(data))
            except Exception as e:
                logger.warning("Redis TaskStore set error (%s)", e)

    def update(self, task_id: str, updates: Dict[str, Any]) -> None:
        curr = self.get(task_id) or {}
        curr.update(updates)
        self.set(task_id, dict(curr))

    def __getitem__(self, task_id: str) -> TaskDict:
        val = self.get(task_id)
        if val is None:
            raise KeyError(task_id)
        return val

    def __setitem__(self, task_id: str, data: Dict[str, Any]) -> None:
        self.set(task_id, data)

    def __contains__(self, task_id: str) -> bool:
        if self.redis_client:
            try:
                if self.redis_client.exists(self._redis_key(task_id)):
                    return True
            except Exception:
                pass
        return task_id in self.in_memory

    def keys(self):
        if self.redis_client:
            try:
                pattern = f"{self.prefix}:*"
                if hasattr(self.redis_client, "scan_iter"):
                    r_keys = list(self.redis_client.scan_iter(match=pattern, count=100))
                else:
                    r_keys = self.redis_client.keys(pattern)
                return [k.replace(f"{self.prefix}:", "") for k in r_keys]
            except Exception as e:
                logger.warning("Redis TaskStore keys error: %s", e)
        return list(self.in_memory.keys())

    def cleanup_expired(self) -> None:
        now_ts = time.time()
        for tid in list(self.in_memory.keys()):
            t = self.in_memory.get(tid)
            if t and (now_ts - t.get("timestamp", 0) > self.default_ttl):
                self.in_memory.pop(tid, None)

    def pop(self, task_id: str, default=None):
        if self.redis_client:
            try:
                self.redis_client.delete(self._redis_key(task_id))
            except Exception:
                pass
        return self.in_memory.pop(task_id, default)

task_store = DistributedTaskStore()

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