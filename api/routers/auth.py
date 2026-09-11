import os
import secrets
import logging
import datetime
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Request, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session

import database
import models_db
import auth
from dependencies import get_client_ip

logger = logging.getLogger("textscan.routers.auth")
router = APIRouter(prefix="/api/auth", tags=["Authentication"])

class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: Optional[str] = "User"

class LoginRequest(BaseModel):
    email: str
    password: str

@router.post("/register")
def register(req: RegisterRequest, request: Request, response: Response, db: Session = Depends(database.get_db)):
    from main import rate_limiter
    email_clean = req.email.strip().lower()
    ip_key = f"auth_{get_client_ip(request)}"
    email_key = f"auth_email_{email_clean}"
    if not rate_limiter.check(ip_key) or not rate_limiter.check(email_key):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many registration attempts. Please wait before retrying.")

    if not email_clean or "@" not in email_clean:
        raise HTTPException(status_code=400, detail="Invalid email address.")
    if len(req.password.strip()) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
    
    existing = db.query(models_db.User).filter(models_db.User.email == email_clean).first()
    if existing:
        try:
            from services.email import send_existing_account_notification_email
            send_existing_account_notification_email(to_email=existing.email)
        except Exception as mail_err:
            logger.warning("Could not dispatch duplicate registration notice: %s", mail_err)
        logger.info("Registration attempt for already registered email: %s", email_clean)
        return {
            "status": "success",
            "message": "If the email is valid, you will receive confirmation.",
            "access_token": None,
            "token_type": "bearer",
            "csrf_token": None,
            "user": None,
        }
        
    hashed_pw = auth.hash_password(req.password)
    new_user = models_db.User(
        email=email_clean,
        full_name=(req.full_name or "User").strip(),
        password_hash=hashed_pw,
        plan="Free Starter",
        words_used=0,
        words_limit=5000,
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    token = auth.create_access_token({"sub": new_user.email, "id": new_user.id})
    is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
    is_secure_cookie = is_prod or (request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https")
    csrf_token = secrets.token_hex(24)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_secure_cookie,
        path="/",
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=is_secure_cookie,
        path="/",
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    logger.info("Registered new user: %s", new_user.email)
    return {
        "status": "success",
        "message": "If the email is valid, you will receive confirmation.",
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

@router.post("/login")
def login(req: LoginRequest, request: Request, response: Response, db: Session = Depends(database.get_db)):
    from main import rate_limiter
    email_clean = req.email.strip().lower()
    ip_key = f"auth_{get_client_ip(request)}"
    email_key = f"auth_email_{email_clean}"
    if not rate_limiter.check(ip_key) or not rate_limiter.check(email_key):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many authentication attempts. Please wait before retrying.")

    user = db.query(models_db.User).filter(models_db.User.email == email_clean).first()
    pw_hash = user.password_hash if (user and user.password_hash) else auth.DUMMY_BCRYPT_HASH
    is_valid_pw = auth.verify_password(req.password, pw_hash)
    if not user or not is_valid_pw:
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = auth.create_access_token({"sub": user.email, "id": user.id})
    is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
    is_secure_cookie = is_prod or (request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https")
    csrf_token = secrets.token_hex(24)
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        samesite="lax",
        secure=is_secure_cookie,
        path="/",
        max_age=auth.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
    )
    response.set_cookie(
        key="csrf_token",
        value=csrf_token,
        httponly=False,
        samesite="lax",
        secure=is_secure_cookie,
        path="/",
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

@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key="access_token", path="/")
    response.delete_cookie(key="csrf_token", path="/")
    return {"status": "logged_out", "message": "Successfully logged out."}

@router.get("/csrf-token")
def get_csrf_token(request: Request, response: Response):
    token = secrets.token_hex(24)
    is_secure_cookie = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production" and (request.url.scheme == "https" or request.headers.get("x-forwarded-proto") == "https")
    response.set_cookie(
        key="csrf_token",
        value=token,
        httponly=False,
        samesite="lax",
        secure=is_secure_cookie,
        path="/",
    )
    return {"csrf_token": token}

@router.get("/me")
def get_me(user: models_db.User = Depends(auth.get_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "plan": user.plan,
        "words_used": user.words_used,
        "words_limit": user.words_limit,
        "created_at": user.created_at.isoformat() if hasattr(user.created_at, "isoformat") else str(user.created_at),
    }

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

@router.post("/change-password")
def change_password(
    req: ChangePasswordRequest,
    user: models_db.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    if not auth.verify_password(req.current_password, user.password_hash or ""):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(req.new_password.strip()) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    user.password_hash = auth.hash_password(req.new_password)
    user.password_changed_at = datetime.datetime.now(datetime.timezone.utc)
    user.reset_token_jti = None
    db.commit()
    logger.info("Password changed for user %s", user.email)
    return {"status": "success", "message": "Password successfully updated."}

class ResetPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordConfirm(BaseModel):
    token: str
    new_password: str

# In-memory store for used reset token JTIs: jti -> expiry_timestamp
_used_reset_jtis: dict[str, float] = {}

def _is_jti_used(jti: str, db: Optional[Session] = None) -> bool:
    # 1. Check persistent database record if db session is provided
    if db is not None:
        try:
            rec = db.query(models_db.PasswordResetJti).filter(models_db.PasswordResetJti.jti == jti).first()
            if rec and rec.used_at is not None:
                return True
        except Exception:
            pass

    # 2. Redis fast cache
    try:
        from main import redis_client
        if redis_client:
            return bool(redis_client.exists(f"used_jti:{jti}"))
    except Exception:
        pass

    # 3. Local worker in-memory store
    import time
    now = time.time()
    for k in list(_used_reset_jtis.keys()):
        if _used_reset_jtis[k] < now:
            _used_reset_jtis.pop(k, None)
    return jti in _used_reset_jtis

def _mark_jti_used(jti: str, ttl_seconds: int = 1800) -> None:
    try:
        from main import redis_client
        if redis_client:
            redis_client.setex(f"used_jti:{jti}", ttl_seconds, "1")
    except Exception:
        pass
    import time
    _used_reset_jtis[jti] = time.time() + ttl_seconds

@router.post("/reset-password-request")
def reset_password_request(
    req: ResetPasswordRequest,
    request: Request,
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter
    rate_key = f"reset_{get_client_ip(request)}"
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many password reset requests. Please wait before retrying.")
    email_clean = str(req.email).strip().lower()
    user = db.query(models_db.User).filter(models_db.User.email == email_clean).first()
    if user:
        jti = secrets.token_hex(16)
        user.reset_token_jti = jti
        db.add(models_db.PasswordResetJti(
            jti=jti,
            user_id=user.id,
            used_at=None,
        ))
        db.commit()
        now_dt = datetime.datetime.now(datetime.timezone.utc)
        reset_token = auth.create_access_token(
            {
                "sub": user.email,
                "id": user.id,
                "type": "password_reset",
                "jti": jti,
                "iat": int(now_dt.timestamp()),
            },
            expires_delta=datetime.timedelta(minutes=30)
        )
        # Dispatch transactional email via SMTP if configured
        try:
            from services.email import send_password_reset_email
            send_password_reset_email(to_email=user.email, reset_token=reset_token)
        except Exception as mail_err:
            logger.error("Could not dispatch password reset email: %s", mail_err)

        env = (os.environ.get("ENVIRONMENT") or "development").strip().lower()
        log_dev_tokens = os.environ.get("LOG_DEV_RESET_TOKENS", "false").strip().lower() in ("true", "1")
        if env == "development" and log_dev_tokens:
            logger.info("DEVELOPMENT ONLY - Password reset token for %s: %s", email_clean, reset_token)
        logger.info("Password reset requested for user: %s", email_clean)
    return {
        "status": "success",
        "message": "If this email address is registered, password reset instructions have been dispatched."
    }

@router.post("/reset-password-confirm")
def reset_password_confirm(
    req: ResetPasswordConfirm,
    request: Request,
    db: Session = Depends(database.get_db)
):
    from main import rate_limiter
    rate_key = f"reset_confirm_{get_client_ip(request)}"
    if not rate_limiter.check(rate_key):
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Too many password reset attempts. Please wait before retrying.")

    payload = auth.decode_access_token(req.token)
    if not payload or payload.get("type") != "password_reset" or "sub" not in payload:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")

    jti = payload.get("jti")
    if not jti or _is_jti_used(jti, db=db):
        raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")

    email = payload.get("sub")
    user = db.query(models_db.User).filter(models_db.User.email == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    # Strict distributed single-use verification via DB-persisted token JTI
    if not getattr(user, "reset_token_jti", None) or user.reset_token_jti != jti:
        raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")

    token_iat = payload.get("iat")
    if token_iat and getattr(user, "password_changed_at", None):
        pw_changed = user.password_changed_at
        changed_ts = pw_changed.replace(tzinfo=datetime.timezone.utc).timestamp() if pw_changed.tzinfo is None else pw_changed.timestamp()
        if changed_ts > (token_iat + 1):
            raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")

    if len(req.new_password.strip()) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")

    now_utc = datetime.datetime.now(datetime.timezone.utc)

    # 1. Atomic JTI claim to defeat concurrent TOCTOU race conditions
    updated_jti = db.query(models_db.PasswordResetJti).filter(
        models_db.PasswordResetJti.jti == jti,
        models_db.PasswordResetJti.used_at.is_(None)
    ).update({"used_at": now_utc}, synchronize_session=False)

    if updated_jti == 0:
        existing_jti = db.query(models_db.PasswordResetJti).filter(models_db.PasswordResetJti.jti == jti).first()
        if existing_jti:
            db.rollback()
            raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")
        else:
            try:
                db.add(models_db.PasswordResetJti(
                    jti=jti,
                    user_id=user.id,
                    used_at=now_utc,
                ))
                db.flush()
            except Exception:
                db.rollback()
                raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")

    # 2. Atomic user credential update and reset_token_jti clearing
    updated_user = db.query(models_db.User).filter(
        models_db.User.id == user.id,
        models_db.User.reset_token_jti == jti
    ).update({
        "password_hash": auth.hash_password(req.new_password),
        "password_changed_at": now_utc,
        "reset_token_jti": None
    }, synchronize_session=False)

    if updated_user == 0:
        db.rollback()
        raise HTTPException(status_code=400, detail="Invalid, expired, or already used reset token.")

    _mark_jti_used(jti, ttl_seconds=1800)
    db.commit()
    logger.info("Password successfully reset for user: %s", user.email)
    return {
        "status": "success",
        "message": "Password has been successfully updated. You may now sign in."
    }