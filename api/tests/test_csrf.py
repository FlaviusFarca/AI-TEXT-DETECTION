import pytest
from fastapi.testclient import TestClient

def test_csrf_cookie_post_missing_token_and_unauthorized_origin_rejected_403(client: TestClient):
    """
    Mutating request (POST) with access_token cookie from an unauthorized origin
    and without X-CSRF-Token must be rejected with 403 Forbidden.
    """
    # 1. Login to obtain session cookie
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200
    assert "access_token" in login_res.cookies

    # 2. Attempt state-changing POST from malicious origin without CSRF token
    headers = {
        "Origin": "https://evil-attacker.com",
        "Referer": "https://evil-attacker.com/exploit.html"
    }
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=headers)
    assert res.status_code == 403
    data = res.json()
    assert "CSRF validation failed" in data["detail"]

def test_csrf_cookie_post_valid_origin_accepted_200(client: TestClient):
    """
    Mutating request with access_token cookie and authorized Origin (e.g. localhost:3000)
    should pass CSRF origin validation.
    """
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200

    headers = {
        "Origin": "http://localhost:3000"
    }
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["plan"] == "Pro Researcher"

def test_csrf_cookie_post_with_matching_csrf_token_accepted_200(client: TestClient):
    """
    Mutating request from external/untrusted Origin that supplies a valid matching
    X-CSRF-Token header (matching csrf_token cookie) should be accepted.
    """
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200
    csrf_token = login_res.cookies.get("csrf_token")
    assert csrf_token is not None

    headers = {
        "Origin": "https://cross-site-partner.com",
        "X-CSRF-Token": csrf_token
    }
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["plan"] == "Pro Researcher"

def test_csrf_cookie_post_with_mismatched_csrf_token_rejected_403(client: TestClient):
    """
    Mutating request with invalid/mismatched X-CSRF-Token header from unauthorized origin must be rejected.
    """
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200

    headers = {
        "Origin": "https://evil-attacker.com",
        "X-CSRF-Token": "invalid_fake_csrf_token_value_12345"
    }
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=headers)
    assert res.status_code == 403
    assert "CSRF validation failed" in res.json()["detail"]

def test_csrf_bearer_token_bypasses_csrf_check(client: TestClient):
    """
    Requests authenticated via Authorization: Bearer <token> or X-API-Key are not vulnerable
    to browser ambient credential CSRF, and must not be blocked even with external Origin.
    """
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    token = login_res.json()["access_token"]

    headers = {
        "Authorization": f"Bearer {token}",
        "Origin": "https://external-api-client.com"
    }
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=headers)
    assert res.status_code == 200
    assert res.json()["plan"] == "Pro Researcher"

def test_csrf_safe_http_methods_exempt(client: TestClient):
    """
    Safe HTTP methods (GET, HEAD, OPTIONS) do not modify server state and are exempt from CSRF rejection.
    """
    login_res = client.post("/api/auth/login", json={
        "email": "developer@textscan.ai",
        "password": "TextScanDev2026!"
    })
    assert login_res.status_code == 200

    headers = {
        "Origin": "https://external-site.com"
    }
    res = client.get("/api/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "developer@textscan.ai"
