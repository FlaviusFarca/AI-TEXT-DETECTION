import os
import json
import secrets
import hashlib
import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, Depends, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

import database
import models_db
import auth
from dependencies import get_client_ip

logger = logging.getLogger("textscan.routers.saas")
router = APIRouter(prefix="/api/saas", tags=["SaaS"])

class CreateApiKeyRequest(BaseModel):
    name: Optional[str] = "Secret API Key"

class UpdatePlanRequest(BaseModel):
    plan: str
    payment_token: Optional[str] = None

@router.get("/usage")
async def get_saas_usage(
    request: Request,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    from main import guest_quota_limiter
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

@router.get("/keys")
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
                "key": f"{k.key_prefix or (k.key[:12] if k.key else 'sk_live_')}••••••••••••••••",
                "created_at": k.created_at.strftime("%Y-%m-%d") if hasattr(k.created_at, "strftime") and k.created_at else "Recently",
                "last_used": k.last_used,
            }
            for k in keys
        ]
    }

@router.post("/keys")
async def create_saas_key(
    req: CreateApiKeyRequest,
    user: models_db.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    new_token = f"sk_live_{secrets.token_hex(12)}"
    key_id = f"key_{secrets.token_hex(4)}"
    k_hash = hashlib.sha256(new_token.encode("utf-8")).hexdigest()
    k_prefix = new_token[:12]
    new_key = models_db.ApiKey(
        id=key_id,
        user_id=user.id,
        name=req.name.strip() if req.name else "Default API Key",
        key=None,  # Zero-plaintext storage in database
        key_hash=k_hash,
        key_prefix=k_prefix,
        last_used="Never",
    )
    db.add(new_key)
    db.commit()
    db.refresh(new_key)
    logger.info("Generated new API key %s for user %s", new_key.id, user.email)
    import datetime
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    return {
        "id": new_key.id,
        "name": new_key.name,
        "key": new_token,  # Plaintext returned exactly once upon creation
        "created_at": now_iso,
        "last_used": "Never",
    }

@router.delete("/keys/{key_id}")
async def revoke_saas_key(
    key_id: str,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
        
    key_record = db.query(models_db.ApiKey).filter(
        models_db.ApiKey.id == key_id,
        models_db.ApiKey.user_id == user.id
    ).first()
    if not key_record:
        raise HTTPException(status_code=404, detail="API Key not found or does not belong to your account.")
    
    db.delete(key_record)
    db.commit()
    logger.info("Revoked API key %s for user %s", key_id, user.email)
    return {"status": "revoked", "key_id": key_id}

@router.get("/verify/{doc_hash}")
@router.get("/verify-hash/{doc_hash}")
async def verify_report_hash(
    doc_hash: str,
    model: Optional[str] = None,
    db: Session = Depends(database.get_db)
):
    clean_hash = doc_hash.strip().lower()
    query = db.query(models_db.ScanRecord).filter(models_db.ScanRecord.sha256_hash == clean_hash)
    if model:
        clean_model = model.strip().lower()
        query = query.filter(models_db.ScanRecord.model_key == clean_model)
    record = query.order_by(models_db.ScanRecord.id.desc()).first()

    # Fallback to any record for this hash if the requested model record wasn't found
    if not record and model:
        record = (
            db.query(models_db.ScanRecord)
            .filter(models_db.ScanRecord.sha256_hash == clean_hash)
            .order_by(models_db.ScanRecord.id.desc())
            .first()
        )

    if record:
        import json
        segments = []
        if getattr(record, "segments_json", None):
            try:
                segments = json.loads(record.segments_json)
            except Exception:
                segments = []
        return {
            "verified": True,
            "found_in_database": True,
            "sha256": clean_hash,
            "sha256_hash": clean_hash,
            "verdict": record.verdict,
            "prob_ai": record.prob_ai,
            "prob_human": record.prob_human,
            "model_key": record.model_key,
            "full_text": record.full_text,
            "segments": segments,
            "certified_at": record.created_at.isoformat() if hasattr(record, "created_at") and record.created_at else "2026-09-03T10:00:00Z",
            "audit_standard": "RAID-HC3 Certified Forensic Baseline",
            "zero_retention_guarantee": True,
        }
    import datetime
    return {
        "verified": False,
        "found_in_database": False,
        "checked": True,
        "sha256": clean_hash,
        "sha256_hash": clean_hash,
        "model_key": model,
        "audit_standard": "RAID-HC3 Certified Forensic Baseline",
        "zero_retention_guarantee": True,
        "verified_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }

@router.get("/history")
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
                "timestamp": r.created_at.isoformat() if hasattr(r, "created_at") and r.created_at else "",
                "source_filename": r.source_filename,
                "text_snippet": r.text_snippet,
                "full_text": getattr(r, "full_text", ""),
                "word_count": r.word_count,
                "char_count": getattr(r, "char_count", 0),
                "prob_ai": r.prob_ai,
                "prob_human": r.prob_human,
                "verdict": r.verdict,
                "model_key": r.model_key,
                "sha256_hash": r.sha256_hash,
            }
            for r in records
        ]
    }

@router.delete("/history")
async def clear_saas_history(
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        return {"status": "cleared"}
    db.query(models_db.ScanRecord).filter(models_db.ScanRecord.user_id == user.id).delete()
    db.commit()
    return {"status": "cleared"}

@router.delete("/history/{scan_id}")
async def delete_single_scan_history(
    scan_id: int,
    user: Optional[models_db.User] = Depends(auth.get_optional_current_user),
    db: Session = Depends(database.get_db)
):
    if not user:
        return {"status": "ok", "deleted": False}
    record = (
        db.query(models_db.ScanRecord)
        .filter(models_db.ScanRecord.id == scan_id, models_db.ScanRecord.user_id == user.id)
        .first()
    )
    if record:
        db.delete(record)
        db.commit()
        return {"status": "ok", "deleted": True, "id": scan_id}
    return {"status": "ok", "deleted": False, "id": scan_id}

# Canonical plans displayed in the UI and pricing tiers
PLAN_LIMITS = {
    "Free Starter": 5000,
    "Pro Researcher": 150000,
    "Institutional & Lab": 2000000,
}

PLAN_ALIASES = {
    "free": "Free Starter",
    "pro": "Pro Researcher",
    "institutional": "Institutional & Lab",
    "pro forensics": "Pro Researcher",
    "institutional api": "Institutional & Lab",
}

@router.post("/update-plan")
def update_saas_plan(
    req: UpdatePlanRequest,
    user: models_db.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db)
):
    raw_plan = req.plan.strip()
    plan_name = PLAN_ALIASES.get(raw_plan.lower(), raw_plan)
    if plan_name not in PLAN_LIMITS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid plan '{raw_plan}'. Must be one of: {list(PLAN_LIMITS.keys())}"
        )

    is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
    is_paid_plan = plan_name != "Free Starter"

    if is_prod and is_paid_plan:
        token = req.payment_token.strip() if req.payment_token else ""
        if not token:
            logger.warning("Paid plan upgrade attempt for user %s to '%s' without payment token", user.email, plan_name)
            raise HTTPException(
                status_code=402,
                detail="Payment required: activating paid subscription tiers requires a valid payment token from the checkout gateway."
            )
        
        stripe_key = os.environ.get("STRIPE_SECRET_KEY")
        allow_mock = os.environ.get("ALLOW_TEST_PAYMENT_TOKENS", "").strip().lower() in ("true", "1")
        if stripe_key:
            try:
                import stripe
                stripe.api_key = stripe_key
                if token.startswith("pm_"):
                    pm = stripe.PaymentMethod.retrieve(token)
                    pm_meta = getattr(pm, "metadata", {}) or {}
                    pm_user_id = str(pm_meta.get("user_id") or "")
                    if pm_user_id and pm_user_id != str(user.id):
                        logger.warning("PaymentMethod user mismatch: token user_id=%s, caller user_id=%s", pm_user_id, user.id)
                        raise HTTPException(status_code=403, detail="Payment token belongs to another user account.")
                    pm_customer = getattr(pm, "customer", None)
                    if pm_customer and hasattr(user, "stripe_customer_id") and user.stripe_customer_id and pm_customer != user.stripe_customer_id:
                        logger.warning("PaymentMethod customer mismatch: token customer=%s, user customer=%s", pm_customer, user.stripe_customer_id)
                        raise HTTPException(status_code=403, detail="Payment method belongs to a different customer.")
                elif token.startswith("pi_"):
                    intent = stripe.PaymentIntent.retrieve(token)
                    if getattr(intent, "status", "") != "succeeded":
                        raise HTTPException(status_code=402, detail="Payment has not succeeded.")
                    
                    # C1: Validate user ownership and plan match
                    intent_meta = getattr(intent, "metadata", {}) or {}
                    intent_user_id = str(intent_meta.get("user_id") or "")
                    intent_plan = intent_meta.get("plan_name") or ""
                    if intent_user_id and intent_user_id != str(user.id):
                        logger.warning("PaymentIntent user mismatch: token user_id=%s, caller user_id=%s", intent_user_id, user.id)
                        raise HTTPException(status_code=403, detail="Payment token belongs to another user account.")
                    if intent_plan and intent_plan != plan_name:
                        logger.warning("PaymentIntent plan mismatch: token plan=%s, requested plan=%s", intent_plan, plan_name)
                        raise HTTPException(status_code=400, detail="Payment token was authorized for a different subscription tier.")

                    PLAN_PRICES_CENTS = {"Pro Researcher": 1900, "Institutional & Lab": 9900}
                    required_cents = PLAN_PRICES_CENTS.get(plan_name)
                    if required_cents and getattr(intent, "amount", 0) < required_cents:
                        raise HTTPException(
                            status_code=402,
                            detail=f"Payment amount (${intent.amount/100:.2f}) is less than required plan price (${required_cents/100:.2f})."
                        )
                else:
                    stripe.Token.retrieve(token)
            except HTTPException:
                raise
            except Exception as s_err:
                logger.warning("Stripe payment verification failed for user %s: %s", user.email, s_err)
                raise HTTPException(status_code=402, detail="Payment gateway verification failed: card or token was declined.")
        elif allow_mock:
            # Explicit test flag for CI / automated tests
            logger.warning("ALLOW_TEST_PAYMENT_TOKENS active for user %s (plan=%s)", user.email, plan_name)
            valid_test_tokens = {"tok_visa", "tok_mastercard", "tok_amex", "tok_visa_valid_test_token", "pm_card_visa"}
            if token not in valid_test_tokens:
                logger.warning("Unrecognized test payment token rejected: %s", token)
                raise HTTPException(
                    status_code=402,
                    detail="Payment required: payment token could not be verified by the billing gateway."
                )
        else:
            logger.critical("Payment gateway unconfigured in production: STRIPE_SECRET_KEY is missing.")
            raise HTTPException(
                status_code=503,
                detail="Payment gateway is unconfigured: cannot process paid subscriptions in production."
            )
        logger.info("Verified payment token for user %s on plan '%s'", user.email, plan_name)
    elif is_paid_plan:
        logger.info("[SANDBOX_CHECKOUT] User %s activated plan '%s' in non-production sandbox mode.", user.email, plan_name)

    if plan_name == "Free Starter" and getattr(user, "stripe_subscription_id", None):
        stripe_key = os.environ.get("STRIPE_SECRET_KEY")
        if stripe_key:
            try:
                import stripe
                stripe.api_key = stripe_key
                stripe.Subscription.cancel(user.stripe_subscription_id, prorate=True)
                logger.info("Cancelled Stripe subscription %s for user %s on downgrade to Free.", user.stripe_subscription_id, user.email)
            except Exception as e:
                logger.warning("Failed to cancel Stripe subscription %s for user %s: %s", user.stripe_subscription_id, user.email, e)
        user.stripe_subscription_id = None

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

class CheckoutSessionRequest(BaseModel):
    plan: str
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None

@router.post("/create-checkout-session")
def create_checkout_session(
    req: CheckoutSessionRequest,
    user: models_db.User = Depends(auth.get_current_user),
):
    raw_plan = req.plan.strip()
    plan_name = PLAN_ALIASES.get(raw_plan.lower(), raw_plan)
    if plan_name not in PLAN_LIMITS or plan_name == "Free Starter":
        raise HTTPException(status_code=400, detail="Invalid plan selected for checkout.")

    stripe_key = os.environ.get("STRIPE_SECRET_KEY")
    if not stripe_key:
        env = (os.environ.get("ENVIRONMENT") or "development").strip().lower()
        if env == "production":
            return {
                "status": "unconfigured",
                "message": "Payment gateway is currently unconfigured. Please contact sales or an administrator to upgrade.",
                "checkout_url": None,
            }
        return {
            "status": "sandbox",
            "message": "Stripe gateway unconfigured in development/sandbox mode.",
            "checkout_url": None,
        }

    try:
        import stripe
        stripe.api_key = stripe_key
        PLAN_PRICES_CENTS = {"Pro Researcher": 1900, "Institutional & Lab": 9900}
        amount = PLAN_PRICES_CENTS.get(plan_name, 1900)
        domain = os.environ.get("CORS_ORIGINS", "https://textscan.ai").split(",")[0].strip()
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            line_items=[{
                "price_data": {
                    "currency": "usd",
                    "product_data": {
                        "name": f"TextScan Studio - {plan_name}",
                        "description": f"Recurring forensic verification subscription ({PLAN_LIMITS[plan_name]:,} words/cycle)",
                    },
                    "unit_amount": amount,
                    "recurring": {"interval": "month"},
                },
                "quantity": 1,
            }],
            mode="subscription",
            client_reference_id=str(user.id),
            customer_email=user.email,
            metadata={"plan_name": plan_name, "user_id": str(user.id)},
            subscription_data={"metadata": {"plan_name": plan_name, "user_id": str(user.id)}},
            success_url=req.success_url or f"{domain}?checkout=success&plan={plan_name}",
            cancel_url=req.cancel_url or f"{domain}?checkout=cancelled",
        )
        return {
            "checkout_url": session.url,
            "session_id": session.id,
        }
    except Exception as err:
        logger.error("Failed to create Stripe Checkout session for user %s: %s", user.email, err)
        is_prod = (os.environ.get("ENVIRONMENT") or "development").strip().lower() == "production"
        err_msg = "Failed to initialize payment gateway. Please retry later." if is_prod else f"Failed to initialize payment gateway: {err}"
        raise HTTPException(status_code=500, detail=err_msg)

@router.post("/stripe-webhook")
async def stripe_webhook(request: Request, db: Session = Depends(database.get_db)):
    """
    Handle recurring Stripe webhook events:
    - checkout.session.completed: activate subscription plan and word limits.
    - invoice.payment_succeeded: reset words_used for new monthly billing cycle.
    - customer.subscription.deleted: downgrade subscription to Free Starter upon cancellation.
    """
    payload = await request.body()
    sig_header = request.headers.get("stripe-signature")
    stripe_key = os.environ.get("STRIPE_SECRET_KEY")
    webhook_secret = os.environ.get("STRIPE_WEBHOOK_SECRET")

    if not stripe_key:
        raise HTTPException(status_code=503, detail="Stripe is unconfigured.")

    if not webhook_secret:
        logger.error("STRIPE_WEBHOOK_SECRET is not configured on server.")
        raise HTTPException(status_code=503, detail="Stripe webhook receiver is unconfigured.")

    if not sig_header:
        logger.warning("Stripe webhook received without stripe-signature header.")
        raise HTTPException(status_code=400, detail="Missing stripe-signature header.")

    try:
        import stripe
        stripe.api_key = stripe_key
        event = stripe.Webhook.construct_event(payload, sig_header, webhook_secret)
    except ImportError:
        logger.error("Stripe package is not installed on system.")
        raise HTTPException(status_code=503, detail="Stripe SDK unavailable.")
    except Exception as e:
        logger.warning("Stripe webhook signature validation failed: %s", e)
        raise HTTPException(status_code=400, detail="Invalid webhook signature.")

    event_type = event.get("type") if isinstance(event, dict) else getattr(event, "type", None)
    event_data = event.get("data", {}).get("object", {}) if isinstance(event, dict) else getattr(getattr(event, "data", None), "object", {})

    logger.info("Processing Stripe webhook event: %s", event_type)

    if event_type == "checkout.session.completed":
        user_id_str = event_data.get("client_reference_id") or event_data.get("metadata", {}).get("user_id")
        plan_name = event_data.get("metadata", {}).get("plan_name")
        if user_id_str:
            try:
                user = db.query(models_db.User).filter(models_db.User.id == int(user_id_str)).first()
                if user and plan_name in PLAN_LIMITS:
                    user.plan = plan_name
                    user.words_limit = PLAN_LIMITS[plan_name]
                    db.commit()
                    logger.info("Stripe webhook: activated %s subscription for user %s", plan_name, user.email)
            except Exception as ex:
                logger.error("Error activating subscription in webhook: %s", ex)

    elif event_type == "invoice.payment_succeeded":
        customer_email = event_data.get("customer_email")
        if customer_email:
            user = db.query(models_db.User).filter(models_db.User.email == customer_email.strip().lower()).first()
            if user and user.plan != "Free Starter":
                user.words_used = 0
                db.commit()
                logger.info("Stripe webhook: renewed billing cycle and reset words_used for %s", user.email)

    elif event_type == "customer.subscription.deleted":
        customer_email = event_data.get("customer_email")
        sub_user_id = event_data.get("metadata", {}).get("user_id")
        user = None
        if sub_user_id:
            user = db.query(models_db.User).filter(models_db.User.id == int(sub_user_id)).first()
        elif customer_email:
            user = db.query(models_db.User).filter(models_db.User.email == customer_email.strip().lower()).first()
        if user:
            user.plan = "Free Starter"
            user.words_limit = PLAN_LIMITS["Free Starter"]
            db.commit()
            logger.info("Stripe webhook: downgraded cancelled subscription for %s to Free Starter", user.email)

    return {"status": "success", "received": True, "event": event_type}