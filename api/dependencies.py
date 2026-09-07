import logging
from typing import Optional
from fastapi import Request, HTTPException, status
from sqlalchemy.orm import Session
import models_db

logger = logging.getLogger("textscan.dependencies")

def get_client_ip(request: Request) -> str:
    """Extract genuine client IP from proxy headers or socket connection."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip.strip()
    return request.client.host if request.client else "127.0.0.1"

def get_rate_limit_key(request: Request, user: Optional[models_db.User]) -> str:
    """Construct unique identifier key for sliding window rate limiting."""
    if user:
        return f"user_{user.id}"
    x_api_key = request.headers.get("X-API-Key")
    if x_api_key:
        return f"key_{x_api_key.strip()}"
    return f"ip_{get_client_ip(request)}"

def check_and_consume_quota(
    request: Request,
    user: Optional[models_db.User],
    words_count: int,
    db: Optional[Session] = None,
    guest_quota_limiter=None,
    is_batch: bool = False,
) -> Optional[int]:
    """
    Validates and consumes words quota for authenticated users or unauthenticated guest IPs.
    Returns target user_id (int) for authenticated users, or None for guest sessions.
    Raises HTTPException(402) when word quota allowance is exceeded.
    """
    if user:
        if user.words_used + words_count > user.words_limit:
            if is_batch:
                detail = (
                    f"Batch word quota exceeded: required {words_count:,} words, "
                    f"but account only has {max(0, user.words_limit - user.words_used):,} words remaining "
                    f"({user.words_used:,}/{user.words_limit:,} used). Please upgrade your plan."
                )
            else:
                detail = (
                    f"Word quota limit reached: account used {user.words_used:,} of {user.words_limit:,} words allowance. "
                    f"Please upgrade your plan in the Pricing modal."
                )
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=detail,
            )
        return user.id
    else:
        if guest_quota_limiter is None:
            from main import guest_quota_limiter as gq
            guest_quota_limiter = gq

        client_ip = get_client_ip(request)
        if not guest_quota_limiter.check_and_increment(client_ip, words_count):
            remaining = guest_quota_limiter.get_remaining(client_ip)
            if is_batch:
                detail = (
                    f"Guest batch quota exceeded: batch requires {words_count:,} words, "
                    f"but trial limit is 1,500 words per 24 hours per IP ({remaining:,} words remaining). "
                    f"Please sign in to analyze large batches."
                )
            else:
                detail = (
                    f"Guest word allowance exceeded: trial quota is 1,500 words per 24 hours per IP "
                    f"({remaining:,} words remaining). Please sign in or create a free account to continue."
                )
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail=detail,
            )
        return None