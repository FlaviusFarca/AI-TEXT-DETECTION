import pytest
from fastapi.testclient import TestClient
import database
import models_db

def test_auth_register_success(client: TestClient):
    payload = {
        "email": "newuser@textscan.ai",
        "password": "SecurePassword123!",
        "full_name": "New User"
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"
    assert data["user"]["email"] == "newuser@textscan.ai"

def test_auth_register_duplicate_email(client: TestClient):
    payload = {
        "email": "developer@textscan.ai",
        "password": "AnotherPassword123!",
        "full_name": "Duplicate Dev"
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 400
    assert "already exists" in res.json()["detail"].lower()

def test_auth_register_short_password(client: TestClient):
    payload = {
        "email": "weak@textscan.ai",
        "password": "short",
        "full_name": "Weak User"
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 400
    assert "at least 8 characters" in res.json()["detail"].lower()

def test_auth_login_success(client: TestClient):
    payload = {
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    }
    res = client.post("/api/auth/login", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["user"]["email"] == "developer@textscan.ai"

def test_auth_login_invalid_password(client: TestClient):
    payload = {
        "email": "developer@textscan.ai",
        "password": "WrongPassword!"
    }
    res = client.post("/api/auth/login", json=payload)
    assert res.status_code == 401

def test_auth_me_with_bearer_token(client: TestClient):
    # First login
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    token = login_res.json()["access_token"]

    # Call /api/auth/me with Bearer token
    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.json()
    assert data["email"] == "developer@textscan.ai"
    assert data["plan"] == "Free Starter"

def test_auth_me_unauthorized(client: TestClient):
    res = client.get("/api/auth/me")
    assert res.status_code == 401

def test_auth_cookie_login_and_logout(client: TestClient):
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200
    assert "access_token" in login_res.cookies

    # Access /api/auth/me without Authorization header (using cookie)
    res = client.get("/api/auth/me")
    assert res.status_code == 200
    assert res.json()["email"] == "developer@textscan.ai"

    # Logout
    logout_res = client.post("/api/auth/logout")
    assert logout_res.status_code == 200
    assert logout_res.json()["status"] == "logged_out"

def test_optional_user_invalid_or_expired_token_rejected_401(client: TestClient):
    # Invalid bearer token on optional auth endpoint (/api/detect)
    res = client.post("/api/detect", json={"text": "Hello world text sample."}, headers={"Authorization": "Bearer invalid.expired.token"})
    assert res.status_code == 401
    assert "expired or invalid" in res.json()["detail"].lower()

    # Invalid API key rejected 401
    res_key = client.post("/api/detect", json={"text": "Hello world text sample."}, headers={"X-API-Key": "sk_invalid_bogus_key"})
    assert res_key.status_code == 401
    assert "invalid api key" in res_key.json()["detail"].lower()

    # Invalid session cookie rejected 401
    client.cookies.set("access_token", "invalid.cookie.jwt")
    res_cookie = client.post("/api/detect", json={"text": "Hello world text sample."})
    assert res_cookie.status_code == 401
    assert "expired" in res_cookie.json()["detail"].lower()
    client.cookies.clear()


def test_reset_password_flow(client: TestClient):
    import auth
    # 1. Request reset for valid user
    res = client.post("/api/auth/reset-password-request", json={"email": "developer@textscan.ai"})
    assert res.status_code == 200
    assert "instructions have been dispatched" in res.json()["message"]

    # 2. Retrieve user and verify reset_token_jti was stored in database
    db = database.SessionLocal()
    user = db.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    assert user is not None
    assert user.reset_token_jti is not None
    reset_jti = user.reset_token_jti
    user_id = user.id
    db.close()

    # 3. Generate valid reset token with the database-issued JTI
    valid_token = auth.create_access_token(
        {"sub": "developer@textscan.ai", "id": user_id, "type": "password_reset", "jti": reset_jti}
    )

    # 4. Confirm with valid token and new password
    res_confirm = client.post("/api/auth/reset-password-confirm", json={
        "token": valid_token,
        "new_password": "NewSecurePassword2026!"
    })
    assert res_confirm.status_code == 200
    assert "successfully updated" in res_confirm.json()["message"]

    # Verify that reset_token_jti was cleared in DB upon consumption
    db = database.SessionLocal()
    user = db.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    assert user.reset_token_jti is None
    db.close()

    # 5. Verify that re-using the exact same consumed token fails (Single-use token invalidation)
    res_reuse = client.post("/api/auth/reset-password-confirm", json={
        "token": valid_token,
        "new_password": "AnotherNewPassword2026!"
    })
    assert res_reuse.status_code == 400
    assert "used" in res_reuse.json()["detail"].lower() or "invalid" in res_reuse.json()["detail"].lower()

    # 6. Verify login succeeds with new password
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "NewSecurePassword2026!"
    })
    assert login_res.status_code == 200

    # 7. Invalid token returns 400
    res_bad = client.post("/api/auth/reset-password-confirm", json={
        "token": "invalid_or_expired_jwt_token",
        "new_password": "AnotherPassword123!"
    })
    assert res_bad.status_code == 400

def test_auth_register_invalid_email_format(client: TestClient):
    payload = {
        "email": "not-an-email",
        "password": "ValidPassword123!",
        "full_name": "Bad Email User"
    }
    res = client.post("/api/auth/register", json=payload)
    assert res.status_code == 422

def test_production_rejects_allow_test_payment_tokens(monkeypatch):
    import auth
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("ALLOW_TEST_PAYMENT_TOKENS", "true")
    monkeypatch.setenv("JWT_SECRET", "very-strong-production-jwt-secret-with-plenty-of-entropy-2026!")
    with pytest.raises(RuntimeError, match="FATAL SECURITY CONFIGURATION: ALLOW_TEST_PAYMENT_TOKENS"):
        auth.validate_auth_config()

def test_production_rejects_default_db_password(monkeypatch):
    import database
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:replace-with-secure-database-password-2026@db:5432/app")
    monkeypatch.setattr(database, "is_sqlite", False)
    with pytest.raises(RuntimeError, match="FATAL CONFIGURATION: Database password"):
        database.init_db()

def test_change_password_invalidates_past_tokens(client: TestClient):
    import time
    # 1. Register a dedicated test user
    email = "pwchange_test@textscan.ai"
    client.post("/api/auth/register", json={
        "email": email,
        "password": "OldPassword123!",
        "full_name": "Password Change Tester"
    })

    # 2. Login to get initial bearer token
    login_res = client.post("/api/auth/login", json={
        "email": email,
        "password": "OldPassword123!"
    })
    old_token = login_res.json()["access_token"]

    # Verify old token works
    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {old_token}"})
    assert me_res.status_code == 200

    # Ensure token iat + 1 < password_changed_at timestamp by sleeping briefly
    time.sleep(1.2)

    # 3. Change password
    change_res = client.post(
        "/api/auth/change-password",
        json={"current_password": "OldPassword123!", "new_password": "NewSuperPassword2026!"},
        headers={"Authorization": f"Bearer {old_token}"}
    )
    assert change_res.status_code == 200

    # 4. Verify old token is now rejected with 401
    me_rejected = client.get("/api/auth/me", headers={"Authorization": f"Bearer {old_token}"})
    assert me_rejected.status_code == 401
    assert "recently updated" in me_rejected.json()["detail"].lower()

    # 5. Verify login with new password works and generates valid token
    new_login_res = client.post("/api/auth/login", json={
        "email": email,
        "password": "NewSuperPassword2026!"
    })
    assert new_login_res.status_code == 200
    new_token = new_login_res.json()["access_token"]

    me_success = client.get("/api/auth/me", headers={"Authorization": f"Bearer {new_token}"})
    assert me_success.status_code == 200

def test_dev_reset_tokens_logging_guarded(client: TestClient, db_session, monkeypatch, caplog):
    import logging
    import models_db
    import auth

    caplog.set_level(logging.INFO)
    email = "devreset_user@textscan.ai"

    user = models_db.User(
        email=email,
        full_name="Dev Reset User",
        password_hash=auth.hash_password("Password123!"),
        plan="Free Starter",
    )
    db_session.add(user)
    db_session.commit()

    client.cookies.clear()

    # When LOG_DEV_RESET_TOKENS is unset or false
    monkeypatch.delenv("LOG_DEV_RESET_TOKENS", raising=False)
    monkeypatch.setenv("ENVIRONMENT", "development")
    caplog.clear()
    res1 = client.post("/api/auth/reset-password-request", json={"email": email})
    assert res1.status_code == 200
    assert "DEVELOPMENT ONLY - Password reset token for" not in caplog.text

    # When LOG_DEV_RESET_TOKENS is explicitly true in development
    monkeypatch.setenv("LOG_DEV_RESET_TOKENS", "true")
    monkeypatch.setenv("ENVIRONMENT", "development")
    caplog.clear()
    res2 = client.post("/api/auth/reset-password-request", json={"email": email})
    assert res2.status_code == 200
    assert f"DEVELOPMENT ONLY - Password reset token for {email}" in caplog.text

