import os
import smtplib
import logging
from email.message import EmailMessage
from typing import Optional

logger = logging.getLogger("textscan.services.email")

def send_password_reset_email(to_email: str, reset_token: str, custom_app_url: Optional[str] = None) -> bool:
    """
    Dispatch a secure password reset link to the recipient email address.
    If SMTP_HOST is not configured, logs the link in development/testing mode.
    """
    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    smtp_port = int(os.environ.get("SMTP_PORT", "587").strip() or "587")
    smtp_user = os.environ.get("SMTP_USER", "").strip()
    smtp_password = os.environ.get("SMTP_PASSWORD", "").strip()
    smtp_from = os.environ.get("SMTP_FROM", "noreply@textscan.local").strip()
    smtp_tls = os.environ.get("SMTP_TLS", "true").strip().lower() in ("true", "1", "yes")
    
    app_url = (custom_app_url or os.environ.get("APP_URL", "http://localhost:3000")).rstrip("/")
    reset_link = f"{app_url}/reset-password?token={reset_token}"

    if not smtp_host:
        env = (os.environ.get("ENVIRONMENT") or "development").strip().lower()
        log_dev_tokens = os.environ.get("LOG_DEV_RESET_TOKENS", "false").strip().lower() in ("true", "1")
        if env == "development" and log_dev_tokens:
            logger.info(
                "DEVELOPMENT ONLY - Password reset token for %s: %s",
                to_email,
                reset_link,
            )
        else:
            logger.info(
                "SMTP_HOST not configured. Password reset link dispatched (token logging disabled) for '%s'.",
                to_email,
            )
        return True

    try:
        msg = EmailMessage()
        msg["Subject"] = "TextScan AI — Password Reset Request"
        msg["From"] = smtp_from
        msg["To"] = to_email

        plain_text = f"""Hello,

A password reset was requested for your TextScan AI account ({to_email}).

To reset your password, please click the link below (valid for 30 minutes):
{reset_link}

If you did not request this change, you can safely ignore this email.

— The TextScan Team
"""
        html_content = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body {{ font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #0f172a; }}
    .container {{ max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }}
    .logo {{ font-size: 20px; font-weight: 700; color: #2563eb; margin-bottom: 24px; }}
    .btn {{ display: inline-block; background-color: #2563eb; color: #ffffff !important; padding: 12px 24px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 24px 0; }}
    .footer {{ font-size: 12px; color: #64748b; margin-top: 32px; border-top: 1px solid #f1f5f9; padding-top: 16px; }}
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">TextScan AI</div>
    <h2>Password Reset Request</h2>
    <p>A request was received to reset the password for your account (<strong>{to_email}</strong>).</p>
    <p>Click the button below to choose a new password. This link is valid for 30 minutes and can only be used once.</p>
    <div style="text-align: center;">
      <a href="{reset_link}" class="btn" target="_blank" rel="noopener noreferrer">Reset Password</a>
    </div>
    <p style="font-size: 13px; color: #64748b;">Or paste this URL into your browser:<br><span style="word-break: break-all; color: #2563eb;">{reset_link}</span></p>
    <div class="footer">
      If you did not request this password reset, please ignore this email or contact support.
    </div>
  </div>
</body>
</html>"""

        msg.set_content(plain_text)
        msg.add_alternative(html_content, subtype="html")

        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            if smtp_tls:
                server.starttls()
            if smtp_user and smtp_password:
                server.login(smtp_user, smtp_password)
            server.send_message(msg)

        logger.info("Password reset email sent successfully to %s", to_email)
        return True
    except Exception as exc:
        logger.error("Failed to send password reset email to %s: %s", to_email, exc)
        return False

def send_existing_account_notification_email(to_email: str) -> bool:
    """
    Notify user that an account registration was attempted with their email address.
    """
    smtp_host = os.environ.get("SMTP_HOST", "").strip()
    if not smtp_host:
        logger.info("SMTP_HOST not configured. Duplicate registration notice dispatched for '%s'.", to_email)
        return True
    try:
        msg = EmailMessage()
        msg["Subject"] = "TextScan AI — Account Registration Attempt"
        msg["From"] = os.environ.get("SMTP_FROM", "noreply@textscan.local").strip()
        msg["To"] = to_email
        msg.set_content(
            f"Hello,\n\nAn account registration was attempted with this email address ({to_email}).\n"
            f"If you already have an account, you can sign in or reset your password.\n\n"
            f"— The TextScan Team"
        )
        with smtplib.SMTP(smtp_host, int(os.environ.get("SMTP_PORT", "587").strip() or "587"), timeout=10) as server:
            if os.environ.get("SMTP_TLS", "true").strip().lower() in ("true", "1", "yes"):
                server.starttls()
            user = os.environ.get("SMTP_USER", "").strip()
            pw = os.environ.get("SMTP_PASSWORD", "").strip()
            if user and pw:
                server.login(user, pw)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.error("Failed to send duplicate registration notice to %s: %s", to_email, exc)
        return False

