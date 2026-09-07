import os
import datetime
import logging
from typing import Optional
import jwt
import bcrypt
from fastapi import Header, HTTPException, status, Depends, Request
from sqlalchemy.orm import Session
import database
import models_db

logger = logging.getLogger("textscan.auth")

DEFAULT_DEV_SECRET = "textscan-dev-secret-key-change-in-production-2026-sha256"
JWT_SECRET = os.environ.get("JWT_SECRET", DEFAULT_DEV_SECRET)
JWT_ALGORITHM = os.environ.get("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))  # 24 hours
ENVIRONMENT = os.environ.get("ENVIRONMENT", "development").lower()

if ENVIRONMENT == "production":
    if not os.environ.get("JWT_SECRET") or JWT_SECRET == DEFAULT_DEV_SECRET:
        raise RuntimeError(
            "FATAL SECURITY CONFIGURATION: JWT_SECRET environment variable must be explicitly defined with a strong secret in production."
        )
    if len(JWT_SECRET) < 32:
        raise RuntimeError(
            "FATAL SECURITY CONFIGURATION: JWT_SECRET must be at least 32 characters long in production to resist brute-force cryptographic attacks."
        )
else:
    if JWT_SECRET == DEFAULT_DEV_SECRET:
        logger.warning("Using default dev JWT_SECRET. Set JWT_SECRET in environment for production deployments.")
    elif len(JWT_SECRET) < 32:
        logger.warning("Security Notice: JWT_SECRET should be at least 32 characters long.")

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
    if expires_delta:
        expire = datetime.datetime.now(datetime.timezone.utc) + expires_delta
    else:
        expire = datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_access_token(token: str) -> Optional[dict]:
    """Decode and validate a JWT access token."""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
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
        token = authorization.split(" ")[1]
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
        return user

    # 2. Check X-API-Key
    if x_api_key:
        api_key_record = db.query(models_db.ApiKey).filter(models_db.ApiKey.key == x_api_key.strip()).first()
        if not api_key_record or not api_key_record.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid API key provided.",
                headers={"WWW-Authenticate": "Bearer"},
            )
        api_key_record.last_used = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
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
