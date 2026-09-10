import pytest
from fastapi.testclient import TestClient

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
    import secrets
    # 1. Request reset for valid user
    res = client.post("/api/auth/reset-password-request", json={"email": "developer@textscan.ai"})
    assert res.status_code == 200
    assert "instructions have been dispatched" in res.json()["message"]

    # 2. Generate valid reset token with unique JTI
    reset_jti = secrets.token_hex(16)
    valid_token = auth.create_access_token(
        {"sub": "developer@textscan.ai", "id": 1, "type": "password_reset", "jti": reset_jti}
    )

    # 3. Confirm with valid token and new password
    res_confirm = client.post("/api/auth/reset-password-confirm", json={
        "token": valid_token,
        "new_password": "NewSecurePassword2026!"
    })
    assert res_confirm.status_code == 200
    assert "successfully updated" in res_confirm.json()["message"]

    # 4. Verify that re-using the exact same consumed token fails (Single-use token invalidation)
    res_reuse = client.post("/api/auth/reset-password-confirm", json={
        "token": valid_token,
        "new_password": "AnotherNewPassword2026!"
    })
    assert res_reuse.status_code == 400
    assert "used" in res_reuse.json()["detail"].lower() or "invalid" in res_reuse.json()["detail"].lower()

    # 5. Verify login succeeds with new password
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "NewSecurePassword2026!"
    })
    assert login_res.status_code == 200

    # 6. Invalid token returns 400
    res_bad = client.post("/api/auth/reset-password-confirm", json={
        "token": "invalid_or_expired_jwt_token",
        "new_password": "AnotherPassword123!"
    })
    assert res_bad.status_code == 400
