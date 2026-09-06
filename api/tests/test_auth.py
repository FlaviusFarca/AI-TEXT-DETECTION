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
