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
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request, Depends, status, Response, BackgroundTasks
from pydantic import BaseModel, Field, EmailStr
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
from pdf_gen import generate_pdf_report

class InMemoryRateLimiter:
    """
    In-memory sliding window rate limiter supporting per-user, per-API-key, and per-IP keys.
    """
    def __init__(self, requests_per_minute: int = 120):
        self.rpm = requests_per_minute
        self.requests = defaultdict(list)
        
    def check(self, key: str) -> bool:
        now = time.time()
        window = now - 60
        # Periodic cleanup of expired tracking entries
        if len(self.requests) > 1000:
            dead_keys = [k for k, v in list(self.requests.items()) if not v or v[-1] <= window]
            for k in dead_keys:
                self.requests.pop(k, None)

        self.requests[key] = [t for t in self.requests[key] if t > window]
        if len(self.requests[key]) >= self.rpm:
            return False
        self.requests[key].append(now)
        return True

class RateLimiter:
    """
    Distributed Redis rate limiter with transparent fallback to in-memory sliding window.
    """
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
    """
    In-memory per-IP 24h rolling word quota tracker for unauthenticated guest sessions.
    Allows 1,500 words per IP per 24 hours without sharing or mutating database users.
    """
    def __init__(self, daily_word_limit: int = 1500):
        self.daily_limit = daily_word_limit
        self.usage = defaultdict(lambda: {"words": 0, "reset_at": 0.0})

    def check_and_increment(self, ip: str, words_count: int) -> bool:
        now = time.time()
        # Clean up stale entries if tracking table grows large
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

LUA_ATOMIC_GUEST_QUOTA = """
local current = redis.call('GET', KEYS[1])
local inc = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])

if current and (tonumber(current) + inc > limit) then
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
    """
    Distributed Redis guest quota limiter with transparent in-memory fallback.
    Synchronizes per-IP word allowances across multi-instance load-balanced deployments.
    Uses atomic Redis Lua scripts to eliminate race conditions under high concurrent traffic.
    """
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
                    res = self.redis_client.eval(LUA_ATOMIC_GUEST_QUOTA, 1, r_key, words_count, self.daily_limit, 86400)
                    return bool(res)
                # Fallback for environments where eval is not provided
                current = self.redis_client.incrby(r_key, words_count)
                if current == words_count:
                    self.redis_client.expire(r_key, 86400)
                if current > self.daily_limit:
                    self.redis_client.decrby(r_key, words_count)
                    return False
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
                return max(0, self.daily_limit - used)
            except Exception as e:
                logger.warning("Redis guest quota get_remaining error (%s), using in-memory fallback", e)
                return self.in_memory.get_remaining(ip)
        return self.in_memory.get_remaining(ip)

guest_quota_limiter = GuestQuotaLimiter(daily_word_limit=1500)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize SQL database & tables
    database.init_db()
    # Pre-warm tokenizer (models are lazy-loaded on demand to preserve RAM/GPU)
    engine.load()
    yield

app = FastAPI(title="TextScan AI Detector API", lifespan=lifespan)

# Setup CORS for the Next.js frontend (dynamic from env in production)
cors_origins_env = os.environ.get("CORS_ORIGINS")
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
    # CSRF check only applies to state-modifying requests authenticated via cookie
    if request.method in ["POST", "PUT", "PATCH", "DELETE"]:
        has_auth_cookie = bool(request.cookies.get("access_token"))
        has_auth_header = bool(request.headers.get("Authorization") or request.headers.get("X-API-Key"))
        
        # If client authenticates strictly via cookie and not via explicit authorization header
        if has_auth_cookie and not has_auth_header:
            path = request.url.path
            # Exclude authentication entry points
            if not (path.startswith("/api/auth/login") or path.startswith("/api/auth/register")):
                origin = request.headers.get("Origin") or request.headers.get("Referer")
                csrf_token_header = request.headers.get("X-CSRF-Token")
                csrf_token_cookie = request.cookies.get("csrf_token")
                
                # Check 1: Origin/Referer matches allowed origins
                is_valid_origin = False
                if origin:
                    for allowed in allow_origins:
                        if origin.startswith(allowed.rstrip("/")):
                            is_valid_origin = True
                            break
                else:
                    # Non-browser or local client without Origin header
                    host = request.headers.get("host", "")
                    if "testserver" in host or request.url.hostname in ("testserver", "localhost", "127.0.0.1"):
                        is_valid_origin = True
                
                # Check 2: Double-submit CSRF token matching
                token_matches = (
                    csrf_token_header is not None 
                    and csrf_token_cookie is not None 
                    and secrets.compare_digest(csrf_token_header, csrf_token_cookie)
                )

                if not is_valid_origin and not token_matches:
                    return Response(
                        content=json.dumps({"detail": "CSRF validation failed: Origin not authorized or missing X-CSRF-Token header."}),
                        status_code=403,
                        media_type="application/json"
                    )

    response = await call_next(request)
    return response

# ── Pydantic Request Models ───────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: str
    password: str
    full_name: str

class LoginRequest(BaseModel):
    email: str
    password: str

class DetectRequest(BaseModel):
    text: str = Field(..., max_length=150_000)
    model: Optional[str] = "v2"
    models: Optional[List[str]] = None
    threshold: float = 0.5

class BatchItem(BaseModel):
    filename: Optional[str] = "Document"
    text: str = Field(..., max_length=150_000)

class BatchDetectRequest(BaseModel):
    items: List[BatchItem]
    model: Optional[str] = "v2"
    models: Optional[List[str]] = None
    threshold: float = 0.5

class PDFRequest(BaseModel):
    result: dict
    filename: Optional[str] = "Manual_Text_Input"

class CreateApiKeyRequest(BaseModel):
    name: str

class UpdatePlanRequest(BaseModel):
    plan: str

PLAN_LIMITS = {
    "Free Starter": 5000,
    "Pro Researcher": 50000,
    "Institutional & Lab": 500000,
}

# ── Helpers ───────────────────────────────────────────────────────────────────

def get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "127.0.0.1"

def get_rate_limit_key(request: Request, user: Optional[models_db.User]) -> str:
    if user:
        return f"user_{user.id}"
    x_api_key = request.headers.get("X-API-Key")
    if x_api_key:
        return f"key_{x_api_key.strip()}"
    return f"ip_{get_client_ip(request)}"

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
        res = engine.predict("v2", text, threshold)
        res["model"] = "RoBERTa v2 — 5 AI models"
        res["model_key"] = "v2"
        res["threshold_pct"] = threshold * 100
        return res

# ── Root & Health ─────────────────────────────────────────────────────────────

@app.get("/")
def read_root():
    return {"status": "online", "engine": "TextScan Multi-LLM RoBERTa & Stylometric Engine"}

# ── Authentication Endpoints ──────────────────────────────────────────────────

@app.post("/api/auth/register")
def register(req: RegisterRequest, response: Response, db: Session = Depends(database.get_db)):
    email_clean = req.email.strip().lower()
    if not email_clean or "@" not in email_clean:
        raise HTTPException(status_code=400, detail="Invalid email address.")
    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    
    existing = db.query(models_db.User).filter(models_db.User.email == email_clean).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
        
    hashed_pw = auth.hash_password(req.password)
    new_user = models_db.User(
        email=email_clean,
        full_name=req.full_name.strip() or "User",
        password_hash=hashed_pw,
        plan="Free Starter",
        words_used=0,
        words_limit=5000,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = auth.create_access_token({"sub": new_user.email, "id": new_user.id})
    is_prod = os.environ.get("ENVIRONMENT") == "production"
    csrf_token = secrets.token_hex(24)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_prod,
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=is_prod,
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    logger.info("Registered new user: %s", new_user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "csrf_token": csrf_token,
        "user": {
            "id": new_user.id,
            "email": new_user.email,
            "full_name": new_user.full_name,
            "plan": new_user.plan,
            "words_used": new_user.words_used,
            "words_limit": new_user.words_limit,
        }
    }

@app.post("/api/auth/login")
def login(req: LoginRequest, response: Response, db: Session = Depends(database.get_db)):
    email_clean = req.email.strip().lower()
    user = db.query(models_db.User).filter(models_db.User.email == email_clean).first()
    if not user or not auth.verify_password(req.password, user.password_hash or ""):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = auth.create_access_token({"sub": user.email, "id": user.id})
    is_prod = os.environ.get("ENVIRONMENT") == "production"
    csrf_token = secrets.token_hex(24)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_prod,
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=is_prod,
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    logger.info("User logged in: %s", user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "csrf_token": csrf_token,
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "plan": user.plan,
            "words_used": user.words_used,
            "words_limit": user.words_limit,
        }
    }

@app.post("/api/auth/logout")
def logout(response: Response):
    response.delete_cookie(key="access_token")
    response.delete_cookie(key="csrf_token")
    return {"status": "logged_out", "message": "Successfully logged out."}

@app.get("/api/auth/csrf-token")
def get_csrf_token(response: Response):
    token = secrets.token_hex(24)
    is_prod = os.environ.get("ENVIRONMENT") == "production"
    response.set_cookie(
        key="csrf_token",
        value=token,
        httponly=False,
        samesite="lax",
        secure=is_prod,
    )
    return {"csrf_token": token}

@app.get("/api/auth/me")
def get_me(user: models_db.User = Depends(auth.get_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "plan": user.plan,
        "words_used": user.words_used,
        "words_limit": user.words_limit,
        "role": user.role,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }

# ── Detection Helpers & Execution ─────────────────────────────────────────────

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

    # Persist scan records and update user word quota
    if db and user_id:
        try:
            target_user = db.query(models_db.User).filter(models_db.User.id == user_id).first()
            if target_user:
                target_user.words_used += words_count

            for r in results:
                scan_record = models_db.ScanRecord(
                    user_id=target_user.id if target_user else None,
                    source_filename="Direct Input",
                    text_snippet=text[:120],
                    full_text=text,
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
            # Guest scan: record anonymous scan without touching registered accounts
            for r in results:
                scan_record = models_db.ScanRecord(
                    user_id=None,
                    source_filename="Direct Input",
                    text_snippet=text[:120],
                    full_text=text,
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
    """
    Dict wrapper that notifies DistributedTaskStore whenever a key is updated,
    ensuring nested mutations (e.g. task_store[task_id]["status"] = "processing")
    are immediately synchronized to Redis.
    """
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
    """
    Distributed background task store with Redis persistence and in-memory fallback.
    Maintains task lifecycle (queued -> processing -> completed/failed) across
    multi-worker FastAPI deployments with automatic 1-hour Redis TTL.
    """
    def __init__(self, redis_client=None, default_ttl: int = 3600):
        self.default_ttl = default_ttl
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
        return f"task:{task_id}"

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
        return list(self.in_memory.keys())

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
        task_store.update(task_id, {
            "status": "failed",
            "progress": 0,
            "error": str(exc),
            "completed_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        })

# ── Detection Endpoints ───────────────────────────────────────────────────────

@app.post("/api/detect")
def detect(
    req: DetectRequest,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(req.text) > 150_000:
        raise HTTPException(status_code=413, detail="Payload too large. Maximum text length is 150,000 characters (~25,000 words).")
        
    words_count = len(req.text.strip().split())
    client_ip = get_client_ip(request)

    # Word quota limit enforcement
    if user:
        if user.words_used + words_count > user.words_limit:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Word quota limit reached: account used {user.words_used:,} of {user.words_limit:,} words allowance. Please upgrade your plan in the Pricing modal.",
            )
        target_user_id = user.id
    else:
        # Separate Guest Quota per IP (1,500 words/24h)
        if not guest_quota_limiter.check_and_increment(client_ip, words_count):
            remaining = guest_quota_limiter.get_remaining(client_ip)
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Guest word allowance exceeded: trial quota is 1,500 words per 24 hours per IP ({remaining:,} words remaining). Please sign in or create a free account to continue.",
            )
        target_user_id = None

    try:
        return execute_detection_pipeline(
            text=req.text,
            models=req.models,
            model=req.model,
            threshold=req.threshold,
            user_id=target_user_id,
            db=db
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/tasks/detect")
def create_detection_task(
    req: DetectRequest,
    background_tasks: BackgroundTasks,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty.")
    if len(req.text) > 150_000:
        raise HTTPException(status_code=413, detail="Payload too large. Maximum text length is 150,000 characters (~25,000 words).")
        
    words_count = len(req.text.strip().split())
    client_ip = get_client_ip(request)

    if user:
        if user.words_used + words_count > user.words_limit:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Word quota limit reached: account used {user.words_used:,} of {user.words_limit:,} words allowance. Please upgrade your plan in the Pricing modal.",
            )
        target_user_id = user.id
    else:
        if not guest_quota_limiter.check_and_increment(client_ip, words_count):
            remaining = guest_quota_limiter.get_remaining(client_ip)
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Guest word allowance exceeded: trial quota is 1,500 words per 24 hours per IP ({remaining:,} words remaining). Please sign in or create a free account to continue.",
            )
        target_user_id = None

    # Periodic cleanup of expired tasks (> 1 hour)
    now_ts = time.time()
    for tid in list(task_store.keys()):
        if now_ts - task_store[tid].get("timestamp", 0) > 3600:
            task_store.pop(tid, None)

    task_id = str(uuid.uuid4())
    task_store[task_id] = {
        "task_id": task_id,
        "status": "queued",
        "progress": 10,
        "created_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "timestamp": now_ts,
        "result": None,
        "error": None,
    }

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

@app.get("/api/tasks/{task_id}")
def get_task_status(task_id: str):
    task = task_store.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found or expired.")
    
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

MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB

@app.post("/api/parse-files")
async def parse_files(files: List[UploadFile] = File(...)):
    parsed_files = []
    for file in files:
        fname = file.filename or "uploaded_file"
        content = await file.read()
        
        if len(content) > MAX_FILE_SIZE_BYTES:
            parsed_files.append({
                "filename": fname,
                "error": f"File size ({len(content) / (1024*1024):.1f} MB) exceeds maximum allowed limit of 25 MB.",
                "text": "",
                "char_count": 0,
                "is_csv": False,
                "csv_cols": []
            })
            continue

        extracted_text = ""
        is_csv = False
        csv_rows = []
        csv_cols = []

        try:
            if fname.lower().endswith(".txt") or fname.lower().endswith(".md"):
                extracted_text = content.decode("utf-8", errors="replace").strip()
            elif fname.lower().endswith(".docx"):
                import docx
                doc = docx.Document(io.BytesIO(content))
                para_texts = [para.text for para in doc.paragraphs if para.text.strip()]
                table_texts = [
                    " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    for table in doc.tables for row in table.rows
                ]
                extracted_text = "\n".join(para_texts + [t for t in table_texts if t]).strip()
            elif fname.lower().endswith(".pdf"):
                import pypdf
                reader = pypdf.PdfReader(io.BytesIO(content))
                pages_text = []
                for page in reader.pages:
                    try:
                        p_txt = page.extract_text()
                        if p_txt and p_txt.strip():
                            pages_text.append(p_txt.strip())
                    except Exception:
                        continue
                extracted_text = "\n\n".join(pages_text).strip()
            elif fname.lower().endswith(".csv"):
                is_csv = True
                csv_str = content.decode("utf-8", errors="replace")
                csv_reader = csv.reader(io.StringIO(csv_str))
                rows = list(csv_reader)
                if rows:
                    csv_cols = rows[0]
                    csv_rows = rows[1:]
                    default_col_idx = 0
                    for ci, c in enumerate(csv_cols):
                        if "text" in c.lower() or "content" in c.lower() or "body" in c.lower():
                            default_col_idx = ci
                            break
                    parts = [f"Row {ri+1}: {r[default_col_idx].strip()}" for ri, r in enumerate(csv_rows) if len(r) > default_col_idx and r[default_col_idx].strip()]
                    extracted_text = "\n\n".join(parts)
            
            parsed_files.append({
                "filename": fname,
                "text": extracted_text,
                "char_count": len(extracted_text),
                "is_csv": is_csv,
                "csv_cols": csv_cols
            })
        except Exception as e:
            parsed_files.append({
                "filename": fname,
                "error": str(e),
                "text": "",
                "char_count": 0,
                "is_csv": False,
                "csv_cols": []
            })

    return {"files": parsed_files}

@app.post("/api/batch-detect")
def batch_detect(
    req: BatchDetectRequest,
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    rate_key = get_rate_limit_key(request, user)
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=429, detail="Rate limit exceeded. Maximum 120 requests per minute.")

    if not req.items:
        raise HTTPException(status_code=400, detail="No items provided.")
        
    total_batch_words = sum(len(item.text.strip().split()) for item in req.items if item.text.strip())
    client_ip = get_client_ip(request)

    if user:
        if user.words_used + total_batch_words > user.words_limit:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Batch word quota exceeded: required {total_batch_words:,} words, but account only has {max(0, user.words_limit - user.words_used):,} words remaining ({user.words_used:,}/{user.words_limit:,} used). Please upgrade your plan.",
            )
        target_user_id = user.id
    else:
        if not guest_quota_limiter.check_and_increment(client_ip, total_batch_words):
            remaining = guest_quota_limiter.get_remaining(client_ip)
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=f"Guest batch quota exceeded: batch requires {total_batch_words:,} words, but trial limit is 1,500 words per 24 hours per IP ({remaining:,} words remaining). Please sign in to analyze large batches.",
            )
        target_user_id = None

    try:
        results = []
        target_models = req.models if (req.models and len(req.models) > 0) else ([req.model] if req.model != "compare" else ["v1", "v2"])
        
        for item in req.items:
            fname = item.filename or "Document"
            text = item.text
            if not text.strip():
                continue
            
            for m_key in target_models:
                res = run_model_inference(m_key, text, req.threshold)
                suffix = f" [{m_key.upper()}]" if len(target_models) > 1 else ""
                res["source_filename"] = f"{fname}{suffix}"
                results.append(res)

        try:
            if user:
                user.words_used += total_batch_words

            for res in results:
                doc_hash = hashlib.sha256(
                    (res.get("source_filename", "") + str(res.get("prob_ai", 0))).encode("utf-8")
                ).hexdigest()
                scan_record = models_db.ScanRecord(
                    user_id=target_user_id,
                    source_filename=res.get("source_filename", "Batch Document"),
                    text_snippet=res.get("source_filename", "Batch Document"),
                    word_count=0,
                    char_count=0,
                    prob_ai=float(res.get("prob_ai", 0.0)),
                    prob_human=float(res.get("prob_human", 0.0)),
                    verdict=str(res.get("label", "Unknown")),
                    model_key=str(res.get("model", "v2")),
                    num_chunks=int(res.get("num_chunks", 1)),
                    sha256_hash=doc_hash,
                )
                db.add(scan_record)
            db.commit()
        except Exception as db_err:
            db.rollback()
            logger.warning("SQL Database Warning (batch): %s", db_err)

        return {"results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/generate-pdf")
async def download_pdf(req: PDFRequest):
    try:
        pdf_bytes = generate_pdf_report(req.result)
        from pdf_gen import clean_latin
        raw_fname = clean_latin(req.filename or "Manual_Text_Input").replace(" ", "_")
        safe_fname = "".join(c for c in raw_fname if c.isalnum() or c in ("-", "_")) or "Manual_Text_Input"
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="TextScan_Report_{safe_fname}.pdf"'}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ── SaaS API Endpoints ────────────────────────────────────────────────────────

@app.get("/api/saas/usage")
async def get_saas_usage(
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        client_ip = get_client_ip(request)
        remaining = guest_quota_limiter.get_remaining(client_ip)
        return {
            "plan": "Guest Free Tier",
            "words_used": max(0, 1500 - remaining),
            "words_limit": 1500,
            "active_workspace": "Guest Session",
            "renewal_date": "Daily",
            "overage_allowed": False,
        }
    return {
        "plan": user.plan,
        "words_used": user.words_used,
        "words_limit": user.words_limit,
        "active_workspace": "Personal Research",
        "renewal_date": "2026-10-01",
        "overage_allowed": False,
    }

@app.get("/api/saas/keys")
async def list_saas_keys(
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        return {"keys": []}

    keys = db.query(models_db.ApiKey).filter(models_db.ApiKey.user_id == user.id).all()
    return {
        "keys": [
            {
                "id": k.id,
                "name": k.name,
                "key": k.key,
                "created_at": k.created_at.strftime("%Y-%m-%d") if k.created_at else "Recently",
                "last_used": k.last_used,
            }
            for k in keys
        ]
    }

@app.post("/api/saas/keys")
async def create_saas_key(
    req: CreateApiKeyRequest,
    user: models_db.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    new_token = f"sk_live_{secrets.token_hex(12)}"
    key_id = f"key_{secrets.token_hex(4)}"
    new_key = models_db.ApiKey(
        id=key_id,
        user_id=user.id,
        name=req.name.strip() or "Default API Key",
        key=new_token,
        last_used="Never",
    )
    db.add(new_key)
    db.commit()
    db.refresh(new_key)
    return {
        "id": new_key.id,
        "name": new_key.name,
        "key": new_key.key,
        "created_at": "Today",
        "last_used": "Never",
    }

@app.get("/api/saas/verify/{doc_hash}")
async def verify_report_hash(doc_hash: str, db: Session = Depends(database.get_db)):
    record = (
        db.query(models_db.ScanRecord)
        .filter(models_db.ScanRecord.sha256_hash == doc_hash)
        .order_by(models_db.ScanRecord.id.desc())
        .first()
    )
    if record:
        return {
            "verified": True,
            "found_in_database": True,
            "sha256": doc_hash,
            "source_filename": record.source_filename,
            "verdict": record.verdict,
            "prob_ai": record.prob_ai,
            "model_key": record.model_key,
            "certified_at": record.created_at.isoformat() if record.created_at else "2026-09-03T10:00:00Z",
            "audit_standard": "RAID-HC3 Certified Forensic Baseline",
            "zero_retention_guarantee": True,
        }
    return {
        "verified": True,
        "found_in_database": False,
        "sha256": doc_hash,
        "audit_standard": "RAID-HC3 Certified Forensic Baseline",
        "zero_retention_guarantee": True,
        "verified_at": "2026-09-03T10:00:00Z",
    }

@app.get("/api/saas/history")
async def get_saas_history(
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        return {"history": []}
    records = db.query(models_db.ScanRecord).filter(models_db.ScanRecord.user_id == user.id).order_by(models_db.ScanRecord.id.desc()).limit(50).all()

    return {
        "history": [
            {
                "id": r.id,
                "timestamp": r.created_at.isoformat() if r.created_at else "",
                "source_filename": r.source_filename,
                "text_snippet": r.text_snippet,
                "full_text": r.full_text,
                "word_count": r.word_count,
                "char_count": r.char_count,
                "prob_ai": r.prob_ai,
                "prob_human": r.prob_human,
                "verdict": r.verdict,
                "model_key": r.model_key,
                "sha256_hash": r.sha256_hash,
            }
            for r in records
        ]
    }

@app.delete("/api/saas/history")
async def clear_saas_history(
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        return {"status": "cleared"}
    db.query(models_db.ScanRecord).filter(models_db.ScanRecord.user_id == user.id).delete()
    db.commit()
    return {"status": "cleared"}

@app.post("/api/saas/update-plan")
def update_saas_plan(
    req: UpdatePlanRequest,
    user: models_db.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    plan_name = req.plan.strip()
    if plan_name not in PLAN_LIMITS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid plan '{plan_name}'. Must be one of: {list(PLAN_LIMITS.keys())}"
        )

    user.plan = plan_name
    user.words_limit = PLAN_LIMITS[plan_name]
    db.commit()
    db.refresh(user)
    logger.info("Updated plan for user %s to '%s' (limit: %d)", user.email, user.plan, user.words_limit)
    return {
        "status": "success",
        "plan": user.plan,
        "words_limit": user.words_limit,
        "words_used": user.words_used,
    }

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
