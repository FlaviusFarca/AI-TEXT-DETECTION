import os
import datetime
import hashlib
import logging
from typing import Optional
import jwt
import bcrypt
from fastapi import Header, HTTPException, status, Depends, Request
from sqlalchemy.orm import Session
import database
import models_db

logger = logging.getLogger("textscan.auth")

JWT_ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))  # 24 hours

KNOWN_INSECURE_SECRETS = {
    "replace-with-a-cryptographically-secure-random-32char-secret-key-here",
    "textscan-dev-insecure-test-jwt-secret-key-32chars-min-2026!",
    "textscan-super-secret-jwt-local-dev-key-2026!",
    "your-secret-key-here-must-be-at-least-32-characters-long",
}

# Precomputed dummy bcrypt hash (12 rounds) used to mitigate user enumeration timing attacks on login
DUMMY_BCRYPT_HASH = "$2b$12$MAsd2SJX5v6Ufnc9NOb6SO3BhFTqMZV/h3YhGcLSEj2bXY0u1/jle"

def get_jwt_secret() -> str:
    secret = os.environ.get("JWT_SECRET")
    if not secret:
        env = (os.environ.get("ENVIRONMENT") or "").strip().lower()
        if env in ("testing", "development"):
            return "textscan-dev-insecure-test-jwt-secret-key-32chars-min-2026!"
        raise RuntimeError("FATAL SECURITY CONFIGURATION: JWT_SECRET environment variable is not defined.")
    return secret

def validate_auth_config():
    """Validated during application lifespan startup rather than at module import time."""
    secret = os.environ.get("JWT_SECRET")
    env = (os.environ.get("ENVIRONMENT") or "").strip().lower()
    if not secret:
        if env == "production" or env not in ("testing", "development"):
            raise RuntimeError(
                "FATAL SECURITY CONFIGURATION: JWT_SECRET environment variable is not defined. "
                "Server startup halted. Please define JWT_SECRET in .env or system environment."
            )
        else:
            logger.warning("Security Warning: JWT_SECRET environment variable is not defined. Using development fallback.")
    elif len(secret) < 32:
        if env == "production":
            raise RuntimeError(
                "FATAL SECURITY CONFIGURATION: JWT_SECRET must be at least 32 characters long in production to resist brute-force cryptographic attacks."
            )
        else:
            logger.warning("Security Notice: JWT_SECRET should be at least 32 characters long.")
    elif env == "production":
        secret_lower = secret.lower()
        forbidden_patterns = [
            "replace-with", "replace_with", "change_me", "change-me", "changeme",
            "example", "placeholder", "your-secret", "your_secret", "secret-key",
            "secret_key", "password"
        ]
        has_forbidden_pattern = any(pat in secret_lower for pat in forbidden_patterns)
        has_low_entropy = len(set(secret)) < 10

        if secret in KNOWN_INSECURE_SECRETS or has_forbidden_pattern or has_low_entropy:
            raise RuntimeError(
                "FATAL SECURITY CONFIGURATION: JWT_SECRET is configured with an insecure placeholder or weak low-entropy secret in production. "
                "Please generate a strong, random 32+ character cryptographic secret for production."
            )

    allow_test_tokens = (os.environ.get("ALLOW_TEST_PAYMENT_TOKENS") or "").strip().lower() in ("true", "1", "yes")
    if env == "production" and allow_test_tokens:
        raise RuntimeError(
            "FATAL SECURITY CONFIGURATION: ALLOW_TEST_PAYMENT_TOKENS cannot be enabled in production environment. "
            "Disable test payment tokens to protect paid subscription tiers."
        )

def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt with a salt."""
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a bcrypt hash."""
    if not hashed_password or not plain_password:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def create_access_token(data: dict, expires_delta: Optional[datetime.timedelta] = None) -> str:
    """Create a signed JWT access token."""
    to_encode = data.copy()
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    if expires_delta:
        expire = now_utc + expires_delta
    else:
        expire = now_utc + datetime.timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({
        "iat": int(now_utc.timestamp()),
        "exp": expire,
    })
    return jwt.encode(to_encode, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None

def get_optional_current_user(
    request: Request,
    authorization: Optional[str] = Header(None),
    x_api_key: Optional[str] = Header(None),
    db: Session = Depends(database.get_db),
) -> Optional[models_db.User]:
    """
    Extract user from Bearer JWT, X-API-Key, or httpOnly cookie ('access_token') if provided.
    If no credentials are provided at all, returns None (guest mode).
    If credentials ARE provided but expired, invalid, or corrupted, raises 401 Unauthorized
    so expired credentials are NOT silently treated as guest.
    """
    # 1. Check Bearer Token in Authorization header
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ")[1].strip()
        if token.startswith(("sk_live_", "test_sk_", "mock_key_")):
            # Seamlessly support API keys passed via standard Authorization: Bearer header
            x_api_key = token
        else:
            payload = decode_access_token(token)
            if not payload or "sub" not in payload:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Authentication token is expired or invalid. Please sign in again.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            email = payload["sub"]
            user = db.query(models_db.User).filter(models_db.User.email == email).first()
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User account associated with this token no longer exists.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            if getattr(user, "password_changed_at", None):
                pw_changed = user.password_changed_at
                changed_ts = pw_changed.replace(tzinfo=datetime.timezone.utc).timestamp() if pw_changed.tzinfo is None else pw_changed.timestamp()
                token_iat = payload.get("iat")
                if token_iat is None or (token_iat + 1) < changed_ts:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Password was recently updated. Please sign in again with your new credentials.",
                        headers={"WWW-Authenticate": "Bearer"},
                    )
            return user

    # 2. Check X-API-Key (or Bearer sk_live_...)
    if x_api_key:
        cleaned_key = x_api_key.strip()
        k_hash = hashlib.sha256(cleaned_key.encode("utf-8")).hexdigest()
        api_key_record = db.query(models_db.ApiKey).filter(
            (models_db.ApiKey.key_hash == k_hash) | (models_db.ApiKey.key == cleaned_key)
        ).first()
        if not api_key_record or not api_key_record.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid API key provided.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        # Backfill key_hash and key_prefix for legacy records, and null out plaintext key
        if not api_key_record.key_hash or api_key_record.key is not None:
            if not api_key_record.key_hash:
                api_key_record.key_hash = k_hash
            if not api_key_record.key_prefix:
                api_key_record.key_prefix = cleaned_key[:12]
            api_key_record.key = None  # Zero out plaintext in database
            try:
                db.commit()
            except Exception:
                db.rollback()

        # Sampled/throttled last_used audit: update DB at most once per 5 minutes per key
        now_utc = datetime.datetime.now(datetime.timezone.utc)
        now_str = now_utc.strftime("%Y-%m-%d %H:%M UTC")
        update_needed = False
        if not api_key_record.last_used or api_key_record.last_used == "Never":
            update_needed = True
        else:
            try:
                last_dt = datetime.datetime.strptime(api_key_record.last_used, "%Y-%m-%d %H:%M UTC").replace(tzinfo=datetime.timezone.utc)
                if (now_utc - last_dt).total_seconds() >= 300:
                    update_needed = True
            except Exception:
                update_needed = True

        if update_needed:
            api_key_record.last_used = now_str
            try:
                db.commit()
            except Exception:
                db.rollback()
        return api_key_record.user

    # 3. Check httpOnly cookie ('access_token')
    if request:
        cookie_token = request.cookies.get("access_token")
        if cookie_token:
            payload = decode_access_token(cookie_token)
            if not payload or "sub" not in payload:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Authentication session expired. Please sign in again.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            email = payload["sub"]
            user = db.query(models_db.User).filter(models_db.User.email == email).first()
            if not user:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="User account associated with this session no longer exists.",
                    headers={"WWW-Authenticate": "Bearer"},
                )
            if getattr(user, "password_changed_at", None):
                pw_changed = user.password_changed_at
                changed_ts = pw_changed.replace(tzinfo=datetime.timezone.utc).timestamp() if pw_changed.tzinfo is None else pw_changed.timestamp()
                token_iat = payload.get("iat")
                if token_iat is None or (token_iat + 1) < changed_ts:
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="Password was recently updated. Please sign in again with your new credentials.",
                        headers={"WWW-Authenticate": "Bearer"},
                    )
            return user

    # No credentials supplied -> Guest Mode
    return None

def get_current_user(
    user: Optional[models_db.User] = Depends(get_optional_current_user)
) -> models_db.User:
    """
    Enforce authenticated user via Bearer JWT or API Key. Raises 401 if missing or invalid.
    """
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Provide a valid 'Authorization: Bearer <token>' or 'X-API-Key: <key>' header.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user
