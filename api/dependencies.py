import logging
import hashlib
from typing import Optional
from fastapi import Request, HTTPException, status
from sqlalchemy.orm import Session
import models_db

logger = logging.getLogger("textscan.dependencies")

import os
import ipaddress

TRUSTED_PROXIES_ENV = os.environ.get("TRUSTED_PROXIES", "")
EXTRA_TRUSTED = {p.strip().lower() for p in TRUSTED_PROXIES_ENV.split(",") if p.strip()}

PRIVATE_NETWORKS = [
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
]

def is_trusted_proxy(client_host: str) -> bool:
    """Check if the direct socket peer is a trusted reverse proxy (loopback, private network, or configured)."""
    if not client_host:
        return False
    host_clean = client_host.strip().lower()
    if host_clean in ("127.0.0.1", "::1", "localhost", "testserver", "testclient", "nginx") or host_clean in EXTRA_TRUSTED:
        return True
    try:
        ip = ipaddress.ip_address(host_clean)
        return any(ip in net for net in PRIVATE_NETWORKS)
    except ValueError:
        return False

def get_client_ip(request: Request) -> str:
    """
    Extract genuine client IP safely.
    Forwarded proxy headers (X-Forwarded-For, X-Real-IP) are ONLY trusted if the
    direct connecting socket peer (request.client.host) is a verified trusted proxy
    (loopback, private Docker network, or TRUSTED_PROXIES).
    If an untrusted direct client connects, spoofed proxy headers are rejected.
    """
    direct_host = request.client.host if request.client else "127.0.0.1"

    if is_trusted_proxy(direct_host):
        # 1. Prioritize canonical X-Real-IP set by Nginx ($remote_addr cannot be forged by client)
        real_ip = request.headers.get("X-Real-IP")
        if real_ip and real_ip.strip():
            return real_ip.strip()

        # 2. If parsing X-Forwarded-For, traverse right-to-left to find the last untrusted IP
        # (Client-forged IPs are prepended at parts[0], while legitimate proxies append)
        forwarded = request.headers.get("X-Forwarded-For")
        if forwarded:
            parts = [p.strip() for p in forwarded.split(",") if p.strip()]
            if parts:
                for ip in reversed(parts):
                    if not is_trusted_proxy(ip):
                        return ip
                return parts[-1]

    return direct_host

def get_rate_limit_key(request: Request, user: Optional[models_db.User]) -> str:
    """Construct unique identifier key for sliding window rate limiting."""
    if user:
        return f"user_{user.id}"
    x_api_key = request.headers.get("X-API-Key")
    if x_api_key:
        key_hash = hashlib.sha256(x_api_key.strip().encode("utf-8")).hexdigest()[:16]
        return f"key_{key_hash}"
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
        if db is not None:
            from sqlalchemy import update
            stmt = (
                update(models_db.User)
                .where(
                    models_db.User.id == user.id,
                    (models_db.User.words_used + words_count) <= models_db.User.words_limit
                )
                .values(words_used=models_db.User.words_used + words_count)
            )
            result = db.execute(stmt)
            db.commit()
            if result.rowcount == 0:
                db.refresh(user)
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
            db.refresh(user)
            return user.id
        else:
            # DEPRECATED: db=None fallback path is non-atomic and deprecated; callers should always provide an active db Session.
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
            user.words_used += words_count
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

def refund_word_quota(
    request: Request,
    user: Optional[models_db.User],
    words_count: int,
    db: Optional[Session] = None,
    guest_quota_limiter=None,
):
    """
    Refunds consumed word quota if analysis failed or model inference crashed.
    """
    try:
        if user:
            if db is not None:
                from sqlalchemy import update
                stmt = (
                    update(models_db.User)
                    .where(models_db.User.id == user.id)
                    .values(words_used=models_db.User.words_used - words_count)
                )
                db.execute(stmt)
                db.commit()
                db.refresh(user)
                if user.words_used < 0:
                    user.words_used = 0
                    db.commit()
            else:
                user.words_used = max(0, user.words_used - words_count)
        else:
            if guest_quota_limiter is None:
                from main import guest_quota_limiter as gq
                guest_quota_limiter = gq
            client_ip = get_client_ip(request)
            if hasattr(guest_quota_limiter, "refund"):
                guest_quota_limiter.refund(client_ip, words_count)
    except Exception as e:
        logger.warning("Failed to refund word quota (%s words): %s", words_count, e)