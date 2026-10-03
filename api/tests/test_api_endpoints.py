import datetime
import pytest
from fastapi.testclient import TestClient
from main import app

def test_root_endpoint(client):
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "engine" in data

def test_detect_single_model(client):
    payload = {
        "text": "Machine learning is an integral subfield of computer science focusing on data-driven statistical algorithms.",
        "models": ["v2"],
        "threshold": 0.5
    }
    response = client.post("/api/detect", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "single"
    assert len(data["results"]) == 1
    res = data["results"][0]
    assert res["model_key"] == "v2"
    assert "prob_ai" in res
    assert "prob_human" in res
    assert "all_segments" in res
    assert "linguistics" in data
    assert data["linguistics"] is not None
    assert "wps" in data["linguistics"]

def test_detect_multi_model_comparison(client):
    payload = {
        "text": "The rapid expansion of artificial intelligence prompts extensive academic inquiry into algorithmic safety and explainability.",
        "models": ["v2", "v1", "rf"],
        "threshold": 0.6
    }
    response = client.post("/api/detect", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "compare"
    assert len(data["results"]) == 3
    model_keys = [r["model_key"] for r in data["results"]]
    assert "v2" in model_keys
    assert "v1" in model_keys
    assert "rf" in model_keys

def test_detect_empty_text_error(client):
    payload = {
        "text": "   ",
        "models": ["v2"],
        "threshold": 0.5
    }
    response = client.post("/api/detect", json=payload)
    assert response.status_code == 400

def test_detect_payload_too_large_error(client):
    payload = {
        "text": "A" * 150_001,
        "models": ["v2"],
        "threshold": 0.5
    }
    response = client.post("/api/detect", json=payload)
    # Pydantic schema rejection is 422, custom check is 413
    assert response.status_code in [413, 422]

def test_generate_pdf_report(client):
    payload = {
        "result": {
            "model_key": "v2",
            "model": "RoBERTa v2 - 5 AI models",
            "label": "AI-Generated",
            "prob_ai": 96.5,
            "prob_human": 3.5,
            "num_chunks": 2,
            "ai_percentage": 50.0,
            "high_ai_segments": [
                {"text": "Sample AI fragment.", "ai_prob": 96.5, "is_data": False}
            ],
            "all_segments": [
                {"text": "Sample AI fragment.", "ai_prob": 96.5, "is_data": False},
                {"text": "Sample Human fragment.", "ai_prob": 12.0, "is_data": False}
            ]
        },
        "filename": "TestReport"
    }
    response = client.post("/api/generate-pdf", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert len(response.content) > 100

def test_generate_pdf_report_unicode_diacritics(client):
    payload = {
        "result": {
            "model_key": "v2",
            "model": "RoBERTa v2 — 5 AI models",
            "label": "AI-Generated",
            "prob_ai": 94.2,
            "prob_human": 5.8,
            "num_chunks": 2,
            "ai_percentage": 50.0,
            "all_segments": [
                {"text": "Text cu diacritice românești: ș, ț, ă, î, â și simboluri ≥ 90% ± 5% ≠ 0.", "ai_prob": 94.2, "is_data": False},
                {"text": "Texte français avec des accents: été, café, leçon, naïve.", "ai_prob": 15.0, "is_data": False}
            ]
        },
        "filename": "Raport_Diacritice_șț"
    }
    response = client.post("/api/generate-pdf", json=payload)
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert len(response.content) > 100

def test_parse_files_txt(client):
    file_content = b"This is an empirical evaluation of document classification algorithms in academic research."
    files = {"files": ("sample_test.txt", file_content, "text/plain")}
    response = client.post("/api/parse-files", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "files" in data
    assert len(data["files"]) == 1
    assert data["files"][0]["filename"] == "sample_test.txt"
    assert data["files"][0]["char_count"] > 0

def test_parse_files_size_limit(client, monkeypatch):
    import routers.files
    # Test file size limit enforcement without allocating 26 MB in test memory
    monkeypatch.setattr(routers.files, "MAX_FILE_SIZE_BYTES", 50)
    files = {"files": ("large_file.txt", b"X" * 100, "text/plain")}
    response = client.post("/api/parse-files", files=files)
    assert response.status_code == 200
    data = response.json()
    assert len(data["files"]) == 1
    assert "exceeds maximum allowed limit" in data["files"][0]["error"]

def test_batch_detect_endpoint(client):
    payload = {
        "items": [
            {"filename": "doc1.txt", "text": "This is an authentic human document crafted with unique phrasing."},
            {"filename": "doc2.txt", "text": "Moreover, artificial intelligence facilitates comprehensive data synthesis."}
        ],
        "models": ["v2"],
        "threshold": 0.5
    }
    response = client.post("/api/batch-detect", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "results" in data
    assert len(data["results"]) == 2
    assert "doc1.txt" in data["results"][0]["source_filename"]
    assert "doc2.txt" in data["results"][1]["source_filename"]

def test_rate_limiter_mechanism(client):
    from main import InMemoryRateLimiter
    custom_limiter = InMemoryRateLimiter(requests_per_minute=3)
    ip = "192.168.1.100"
    assert custom_limiter.check(ip) is True
    assert custom_limiter.check(ip) is True
    assert custom_limiter.check(ip) is True
    assert custom_limiter.check(ip) is False  # 4th request in same minute rejected

def test_parse_files_markdown(client):
    md_content = b"# Document Title\n\nThis is markdown prose with synthetic tokens."
    files = {"files": ("sample_report.md", md_content, "text/markdown")}
    response = client.post("/api/parse-files", files=files)
    assert response.status_code == 200
    data = response.json()
    assert len(data["files"]) == 1
    assert data["files"][0]["filename"] == "sample_report.md"
    assert data["files"][0]["char_count"] > 0
    assert "Document Title" in data["files"][0]["text"]

def test_get_client_ip_headers(client):
    payload = {
        "text": "Valid research text sample.",
        "models": ["v2"],
        "threshold": 0.5
    }
    # Test X-Forwarded-For header extraction
    response = client.post("/api/detect", json=payload, headers={"X-Forwarded-For": "203.0.113.195, 70.41.3.18"})
    assert response.status_code == 200

def test_saas_usage_endpoint(client):
    response = client.get("/api/saas/usage")
    assert response.status_code == 200
    data = response.json()
    assert "plan" in data
    assert "words_used" in data
    assert "words_limit" in data
    assert data["words_limit"] >= data["words_used"]

def test_saas_keys_lifecycle(client):
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    # List keys
    list_res = client.get("/api/saas/keys", headers=auth_headers)
    assert list_res.status_code == 200
    assert "keys" in list_res.json()
    init_count = len(list_res.json()["keys"])

    # Create new key
    create_res = client.post("/api/saas/keys", json={"name": "Test Integration Key"}, headers=auth_headers)
    assert create_res.status_code == 200
    new_key = create_res.json()
    assert new_key["name"] == "Test Integration Key"
    assert new_key["key"].startswith("sk_live_")

    # Confirm key exists in list and is masked
    after_res = client.get("/api/saas/keys", headers=auth_headers)
    assert len(after_res.json()["keys"]) == init_count + 1
    created_in_list = [k for k in after_res.json()["keys"] if k["id"] == new_key["id"]][0]
    assert "••••••••••••••••" in created_in_list["key"]
    assert created_in_list["key"] != new_key["key"]

def test_saas_verify_hash(client):
    dummy_hash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    response = client.get(f"/api/saas/verify/{dummy_hash}")
    assert response.status_code == 200
    data = response.json()
    assert data["verified"] is False
    assert data["checked"] is True
    assert data["found_in_database"] is False
    assert data["sha256"] == dummy_hash
    assert data["zero_retention_guarantee"] is True

def test_saas_history_and_real_hash_lookup(client):
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    # 1. Trigger detection to create a persistent ScanRecord in SQL database
    unique_text = f"Empirical astrophysical evaluation of stellar kinematics {datetime.datetime.now().isoformat()}."
    detect_res = client.post("/api/detect", json={"text": unique_text, "models": ["v2"]}, headers=auth_headers)
    assert detect_res.status_code == 200
    doc_hash = detect_res.json()["sha256_hash"]

    # 2. Query history to verify record was written to SQL
    hist_res = client.get("/api/saas/history", headers=auth_headers)
    assert hist_res.status_code == 200
    history = hist_res.json()["history"]
    assert len(history) > 0
    assert any(h["sha256_hash"] == doc_hash for h in history)

    # 3. Verify real record lookup
    verify_res = client.get(f"/api/saas/verify/{doc_hash}")
    assert verify_res.status_code == 200
    v_data = verify_res.json()
    assert v_data["verified"] is True
    assert v_data["found_in_database"] is True
    assert v_data["sha256"] == doc_hash
    assert "verdict" in v_data

    # 4. Verify 95% Confidence Interval and latency telemetry
    res_entry = detect_res.json()["results"][0]
    assert "confidence_interval" in res_entry
    assert "lower" in res_entry["confidence_interval"]
    assert "upper" in res_entry["confidence_interval"]
    assert "margin_of_error" in res_entry["confidence_interval"]
    assert "inference_time_ms" in res_entry

def test_saas_single_history_delete(client):
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    unique_text = f"Ephemeral quantum state verification for single item deletion {datetime.datetime.now().isoformat()}."
    detect_res = client.post("/api/detect", json={"text": unique_text, "models": ["v2"]}, headers=auth_headers)
    assert detect_res.status_code == 200
    doc_hash = detect_res.json()["sha256_hash"]

    hist_res = client.get("/api/saas/history", headers=auth_headers)
    assert hist_res.status_code == 200
    records = hist_res.json()["history"]
    target_scan = next(r for r in records if r["sha256_hash"] == doc_hash)
    scan_id = target_scan["id"]

    del_res = client.delete(f"/api/saas/history/{scan_id}", headers=auth_headers)
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True

    hist_res_after = client.get("/api/saas/history", headers=auth_headers)
    assert all(r["id"] != scan_id for r in hist_res_after.json()["history"])

def test_saas_update_plan(client):
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    # Update to Pro Researcher
    res = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["plan"] == "Pro Researcher"
    assert data["words_limit"] == 150000

    # Verify usage endpoint reflects new plan and limit
    usage_res = client.get("/api/saas/usage", headers=auth_headers)
    assert usage_res.status_code == 200
    assert usage_res.json()["plan"] == "Pro Researcher"
    assert usage_res.json()["words_limit"] == 150000

    # Invalid plan returns 400
    bad_res = client.post("/api/saas/update-plan", json={"plan": "SuperUltraEnterprise"}, headers=auth_headers)
    assert bad_res.status_code == 400

def test_quota_enforcement_402(client, db_session):
    import models_db
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    # Set user words_used to equal words_limit
    user = db_session.query(models_db.User).first()
    assert user is not None
    user.words_limit = 100
    user.words_used = 100
    db_session.commit()

    # Attempt detect: should return 402 Payment Required for exceeding quota
    res = client.post("/api/detect", json={"text": "This request should exceed the quota limit.", "models": ["v2"]}, headers=auth_headers)
    assert res.status_code == 402
    assert "Word quota limit reached" in res.json()["detail"]

    # Attempt batch-detect: should return 402
    batch_res = client.post("/api/batch-detect", json={
        "items": [{"filename": "doc.txt", "text": "Some text to detect."}],
        "models": ["v2"]
    }, headers=auth_headers)
    assert batch_res.status_code == 402
    assert "Batch word quota exceeded" in batch_res.json()["detail"]

def test_guest_quota_enforcement_402(client):
    # Guest quota is 1500 words per IP
    heavy_guest_text = "word " * 1501
    res = client.post("/api/detect", json={"text": heavy_guest_text, "models": ["v2"]})
    assert res.status_code == 402
    assert "Guest word allowance exceeded" in res.json()["detail"]

def test_detect_with_mock_inference(client, mock_neural_inference):
    res = client.post("/api/detect", json={"text": "Synthetic test sentence.", "models": ["v2"]})
    assert res.status_code == 200
    data = res.json()
    assert len(data["results"]) == 1
    assert data["results"][0]["prob_ai"] == 85.0
    assert data["results"][0]["label"] == "AI-Generated"

def test_parse_files_file_count_limit_400(client):
    # Maximum is 20 files. Uploading 22 files should be rejected with 400
    files = [
        ("files", (f"file_{i}.txt", b"Test content sample", "text/plain"))
        for i in range(22)
    ]
    response = client.post("/api/parse-files", files=files)
    assert response.status_code == 400
    assert "Too many files in upload batch" in response.json()["detail"]

def test_production_update_plan_requires_payment_token_402(client, monkeypatch):
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.delenv("STRIPE_SECRET_KEY", raising=False)
    monkeypatch.delenv("ALLOW_TEST_PAYMENT_TOKENS", raising=False)

    # 1. Unverified paid plan upgrade without token is rejected with 402
    res_no_token = client.post("/api/saas/update-plan", json={"plan": "Pro Researcher"}, headers=auth_headers)
    assert res_no_token.status_code == 402
    assert "Payment required" in res_no_token.json()["detail"]

    # 2. In production without gateway secret or test mock, reject with 503
    res_unconfigured = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "tok_visa_valid_test_token"},
        headers=auth_headers
    )
    assert res_unconfigured.status_code == 503
    assert "Payment gateway is unconfigured" in res_unconfigured.json()["detail"]

    # 3. Downgrading to Free Starter never requires payment
    res_free = client.post("/api/saas/update-plan", json={"plan": "Free Starter"}, headers=auth_headers)
    assert res_free.status_code == 200

    # 4. In mock test mode, invalid token rejected with 402, valid test token succeeds
    monkeypatch.setenv("ALLOW_TEST_PAYMENT_TOKENS", "true")
    res_bad_token = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "tok_evil_forged"},
        headers=auth_headers
    )
    assert res_bad_token.status_code == 402

    res_with_token = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "tok_visa_valid_test_token"},
        headers=auth_headers
    )
    assert res_with_token.status_code == 200
    assert res_with_token.json()["plan"] == "Pro Researcher"

def test_gdpr_zero_retention_full_text_not_stored(client, db_session):
    import models_db
    # 1. Anonymous guest scan
    guest_text = "Highly confidential medical record and personal clinical history."
    res_guest = client.post("/api/detect", json={"text": guest_text, "models": ["v2"]})
    assert res_guest.status_code == 200
    guest_hash = res_guest.json()["sha256_hash"]

    guest_record = db_session.query(models_db.ScanRecord).filter(models_db.ScanRecord.sha256_hash == guest_hash).first()
    assert guest_record is not None
    assert guest_record.user_id is None
    assert guest_record.full_text is None
    assert "[Anonymous Evaluation" in guest_record.text_snippet

    # 2. Authenticated user scan
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    user_text = "Proprietary internal financial disclosures and strategic balance sheet projections."
    res_user = client.post("/api/detect", json={"text": user_text, "models": ["v2"]}, headers=auth_headers)
    assert res_user.status_code == 200
    user_hash = res_user.json()["sha256_hash"]

    user_record = db_session.query(models_db.ScanRecord).filter(models_db.ScanRecord.sha256_hash == user_hash).first()
    assert user_record is not None
    assert user_record.full_text is None

def test_untrusted_direct_client_spoofed_forwarded_for_rejected():
    from dependencies import is_trusted_proxy, get_client_ip
    from unittest.mock import MagicMock

    # Verify proxy classifier
    assert is_trusted_proxy("127.0.0.1") is True
    assert is_trusted_proxy("::1") is True
    assert is_trusted_proxy("testserver") is True
    assert is_trusted_proxy("172.18.0.4") is True
    assert is_trusted_proxy("10.1.2.3") is True
    assert is_trusted_proxy("192.168.1.50") is True
    assert is_trusted_proxy("198.51.100.77") is False

    # Untrusted external client sending fake X-Forwarded-For should have it ignored
    req = MagicMock()
    req.client.host = "198.51.100.77"
    req.headers = {"X-Forwarded-For": "1.2.3.4, 5.6.7.8"}
    assert get_client_ip(req) == "198.51.100.77"

    # Trusted proxy sending X-Forwarded-For should have the outermost untrusted client IP extracted (right-to-left traversal)
    trusted_req = MagicMock()
    trusted_req.client.host = "172.18.0.2"
    # Attacker prepended "1.2.3.4", real client is "203.0.113.88", internal proxy appended "172.18.0.3"
    trusted_req.headers = {"X-Forwarded-For": "1.2.3.4, 203.0.113.88, 172.18.0.3"}
    assert get_client_ip(trusted_req) == "203.0.113.88"

    # X-Real-IP takes precedence when sent by trusted proxy
    real_ip_req = MagicMock()
    real_ip_req.client.host = "127.0.0.1"
    real_ip_req.headers = {"X-Real-IP": "198.51.100.99", "X-Forwarded-For": "1.2.3.4"}
    assert get_client_ip(real_ip_req) == "198.51.100.99"

def test_invalid_model_returns_400(client):
    res = client.post("/api/detect", json={"text": "A valid test text.", "models": ["nonexistent_model"]})
    assert res.status_code == 400
    assert "Invalid model" in res.json()["detail"]

def test_invalid_threshold_returns_422(client):
    res_high = client.post("/api/detect", json={"text": "A valid test text.", "threshold": 1.5})
    assert res_high.status_code == 422

    res_low = client.post("/api/detect", json={"text": "A valid test text.", "threshold": -0.1})
    assert res_low.status_code == 422

def test_batch_detect_stores_model_key(client, db_session):
    import models_db
    payload = {
        "items": [{"filename": "doc1.txt", "text": "This is a batch detection document."}],
        "models": ["v2"],
        "threshold": 0.5
    }
    res = client.post("/api/batch-detect", json=payload)
    assert res.status_code == 200
    data = res.json()["results"]
    assert len(data) == 1
    assert data[0]["model_key"] == "v2"

    rec = db_session.query(models_db.ScanRecord).filter(models_db.ScanRecord.source_filename == "doc1.txt").first()
    assert rec is not None
    assert rec.model_key == "v2"

def test_guest_task_snooping_forbidden_for_other_callers(client):
    from main import task_store
    task_id = "test-guest-task-id-12345"
    task_store[task_id] = {
        "task_id": task_id,
        "user_id": None,
        "client_ip": "198.51.100.99",  # Remote guest IP
        "status": "completed",
        "created_at": "2026-09-10T20:00:00Z",
        "result": {"text": "secret"},
    }

    # Caller from a different IP (e.g. testserver, loopback, or authenticated user) cannot view it
    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    res = client.get(f"/api/tasks/{task_id}", headers=auth_headers)
    assert res.status_code == 403
    assert "Access denied" in res.json()["detail"]


def test_parse_files_invalid_magic_bytes(client):
    # 1. Invalid PDF without %PDF header
    bad_pdf = ("fake.pdf", b"This is not a real PDF document", "application/pdf")
    res_pdf = client.post("/api/parse-files", files={"files": bad_pdf})
    assert res_pdf.status_code == 200
    pdf_info = res_pdf.json()["files"][0]
    assert "Missing standard %PDF file signature" in pdf_info["error"]

    # 2. Invalid DOCX without PK\x03\x04 zip header
    bad_docx = ("fake.docx", b"This is not a real Word document", "application/vnd.openxmlformats-officedocument.wordprocessingml.document")
    res_docx = client.post("/api/parse-files", files={"files": bad_docx})
    assert res_docx.status_code == 200
    docx_info = res_docx.json()["files"][0]
    assert "Missing standard Office Open XML file signature" in docx_info["error"]


def test_batch_detect_gdpr_zero_retention(client, db_session):
    import models_db
    payload = {
        "items": [{"filename": "gdpr_test.txt", "text": "Confidential patient record text sample."}],
        "models": ["v2"],
        "threshold": 0.5
    }
    res = client.post("/api/batch-detect", json=payload)
    assert res.status_code == 200

    rec = db_session.query(models_db.ScanRecord).filter(models_db.ScanRecord.source_filename == "gdpr_test.txt").first()
    assert rec is not None
    assert "[Anonymous Evaluation" in rec.text_snippet
    assert rec.full_text is None


def test_generate_pdf_segment_limit_413(client):
    too_many_segments = [
        {"text": f"Segment {i}", "prob_ai": 0.1, "is_ai": False}
        for i in range(2005)
    ]
    payload = {
        "result": {
            "text": "Overall document text.",
            "prob_ai": 0.2,
            "prob_human": 0.8,
            "label": "Human-Written",
            "model_key": "v2",
            "all_segments": too_many_segments,
        },
        "filename": "test_doc"
    }
    res = client.post("/api/generate-pdf", json=payload)
    assert res.status_code == 413
    assert "limited to 2,000 segments" in res.json()["detail"]


def test_parse_files_guest_quota_exhausted_402(client):
    from main import guest_quota_limiter
    # Consume entire guest quota for test IP
    success = guest_quota_limiter.check_and_increment("testclient", guest_quota_limiter.daily_limit)
    assert success is True
    assert guest_quota_limiter.get_remaining("testclient") == 0
    
    files = [("files", ("test.txt", b"Sample text that should be rejected due to quota", "text/plain"))]
    res = client.post("/api/parse-files", files=files)
    assert res.status_code == 402
    assert "Guest daily word quota" in res.json()["detail"]


def test_parse_files_user_quota_exhausted_402(client, db_session):
    import models_db
    # Set user's quota as exhausted
    user = db_session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    user.words_used = 10000
    user.words_limit = 10000
    db_session.commit()

    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    files = [("files", ("test.txt", b"Sample text that should be rejected due to quota", "text/plain"))]
    res = client.post("/api/parse-files", files=files, headers=auth_headers)
    assert res.status_code == 402
    assert "Word quota limit reached" in res.json()["detail"]


def test_stripe_checkout_session_subscription(client, monkeypatch):
    import sys
    from unittest.mock import MagicMock

    mock_stripe = MagicMock()
    mock_session = MagicMock()
    mock_session.url = "https://checkout.stripe.com/c/pay/cs_test_123"
    mock_session.id = "cs_test_123"
    mock_stripe.checkout.Session.create.return_value = mock_session

    monkeypatch.setitem(sys.modules, "stripe", mock_stripe)
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_mock_secret_key_2026")

    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}
    res = client.post(
        "/api/saas/create-checkout-session",
        json={"plan": "Pro Researcher", "success_url": "http://localhost:3000/success", "cancel_url": "http://localhost:3000/cancel"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["checkout_url"] == "https://checkout.stripe.com/c/pay/cs_test_123"
    assert data["session_id"] == "cs_test_123"

    call_kwargs = mock_stripe.checkout.Session.create.call_args[1]
    assert call_kwargs["mode"] == "subscription"
    line_item = call_kwargs["line_items"][0]
    assert line_item["price_data"]["recurring"]["interval"] == "month"


def test_stripe_webhook_lifecycle(client, db_session, monkeypatch):
    import sys
    import json
    import models_db
    from unittest.mock import MagicMock

    mock_stripe = MagicMock()
    mock_stripe.Webhook.construct_event.side_effect = lambda payload, sig, secret: json.loads(payload.decode("utf-8"))
    monkeypatch.setitem(sys.modules, "stripe", mock_stripe)

    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_mock_secret_key_2026")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test_mock_secret")

    user = db_session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    assert user is not None

    def simulate_webhook(event_payload):
        return client.post(
            "/api/saas/stripe-webhook",
            data=json.dumps(event_payload),
            headers={"stripe-signature": "t=123,v1=mock_signature", "Content-Type": "application/json"},
        )

    # 1. checkout.session.completed -> Upgrade to Pro Researcher
    res_completed = simulate_webhook({
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "client_reference_id": str(user.id),
                "metadata": {"plan_name": "Pro Researcher", "user_id": str(user.id)},
                "customer_email": user.email,
            }
        },
    })
    assert res_completed.status_code == 200
    db_session.refresh(user)
    assert user.plan == "Pro Researcher"
    assert user.words_limit == 150000

    # 2. invoice.payment_succeeded -> Reset words_used on monthly billing cycle renewal
    user.words_used = 12500
    db_session.commit()

    res_invoice = simulate_webhook({
        "type": "invoice.payment_succeeded",
        "data": {
            "object": {
                "customer_email": user.email,
            }
        },
    })
    assert res_invoice.status_code == 200
    db_session.refresh(user)
    assert user.words_used == 0

    # 3. customer.subscription.deleted -> Downgrade back to Free Starter
    res_deleted = simulate_webhook({
        "type": "customer.subscription.deleted",
        "data": {
            "object": {
                "customer_email": user.email,
                "metadata": {"user_id": str(user.id)},
            }
        },
    })
    assert res_deleted.status_code == 200
    db_session.refresh(user)
    assert user.plan == "Free Starter"
    assert user.words_limit == 5000


def test_update_plan_rejects_payment_intent_of_other_user(client, db_session, monkeypatch):
    import sys
    import models_db
    from unittest.mock import MagicMock

    user = db_session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    assert user is not None

    mock_stripe = MagicMock()
    mock_intent = MagicMock()
    mock_intent.status = "succeeded"
    mock_intent.amount = 1900
    # PaymentIntent created by another user (user_id="99999")
    mock_intent.metadata = {"user_id": "99999", "plan_name": "Pro Researcher"}

    mock_stripe.PaymentIntent.retrieve.return_value = mock_intent
    monkeypatch.setitem(sys.modules, "stripe", mock_stripe)
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_mock_secret_key_2026")
    monkeypatch.setenv("ENVIRONMENT", "production")

    auth_headers = {"X-API-Key": "test_sk_4f8a29b19e2c401ab683b5"}

    # 1. Attempt to upgrade using token owned by another user -> Expect 403
    res_other = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "pi_other_user_123"},
        headers=auth_headers,
    )
    assert res_other.status_code == 403
    assert "belongs to another user" in res_other.json()["detail"].lower()

    # 2. Attempt to upgrade with mismatched plan -> Expect 400
    mock_intent.metadata = {"user_id": str(user.id), "plan_name": "Institutional & Lab"}
    res_plan_mismatch = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "pi_user_mismatched_plan"},
        headers=auth_headers,
    )
    assert res_plan_mismatch.status_code == 400
    assert "different subscription tier" in res_plan_mismatch.json()["detail"].lower()

    # 3. Successful upgrade when user_id and plan_name match
    mock_intent.metadata = {"user_id": str(user.id), "plan_name": "Pro Researcher"}
    res_success = client.post(
        "/api/saas/update-plan",
        json={"plan": "Pro Researcher", "payment_token": "pi_valid_user_match"},
        headers=auth_headers,
    )
    assert res_success.status_code == 200
    db_session.refresh(user)
    assert user.plan == "Pro Researcher"


def test_get_rate_limit_key_masks_api_key():
    from unittest.mock import MagicMock
    import hashlib
    from dependencies import get_rate_limit_key

    raw_key = "test_sk_9a8b7c6d5e4f3a2b1c0d_secret_token"
    mock_request = MagicMock()
    mock_request.headers = {"X-API-Key": raw_key}

    rate_key = get_rate_limit_key(mock_request, user=None)

    # C2 verification: assert Redis key does not contain raw key prefix or raw key
    assert "test_sk_" not in rate_key
    assert raw_key not in rate_key
    expected_digest = hashlib.sha256(raw_key.encode("utf-8")).hexdigest()[:16]
    assert rate_key == f"key_{expected_digest}"


def test_update_plan_to_free_cancels_stripe_subscription(client, db_session, monkeypatch):
    import auth
    import models_db
    from unittest.mock import MagicMock
    import sys

    user = db_session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    user.plan = "Pro Researcher"
    user.stripe_subscription_id = "sub_active_12345"
    db_session.commit()

    token = auth.create_access_token({"sub": user.email, "id": user.id})
    auth_headers = {"Authorization": f"Bearer {token}"}

    cancelled_subs = []
    mock_stripe = MagicMock()
    def fake_cancel(sub_id, prorate=True):
        cancelled_subs.append((sub_id, prorate))
        return {"id": sub_id, "status": "canceled"}
    mock_stripe.Subscription.cancel = fake_cancel

    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_fake_secret_key")
    monkeypatch.setitem(sys.modules, "stripe", mock_stripe)

    res = client.post(
        "/api/saas/update-plan",
        json={"plan": "Free Starter"},
        headers=auth_headers,
    )
    assert res.status_code == 200
    data = res.json()
    assert data["plan"] == "Free Starter"
    assert data["words_limit"] == 5000

    db_session.refresh(user)
    assert user.plan == "Free Starter"
    assert user.stripe_subscription_id is None
    assert len(cancelled_subs) == 1
    assert cancelled_subs[0] == ("sub_active_12345", True)


def test_stripe_webhook_rejects_missing_signature(client, monkeypatch):
    import json
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_secret_key_mock")
    monkeypatch.setenv("STRIPE_WEBHOOK_SECRET", "whsec_test_secret")
    res = client.post(
        "/api/saas/stripe-webhook",
        data=json.dumps({"type": "checkout.session.completed"}),
        headers={"Content-Type": "application/json"},
    )
    assert res.status_code == 400
    assert "Missing stripe-signature header" in res.json()["detail"]


def test_stripe_webhook_rejects_unconfigured_secret(client, monkeypatch):
    import json
    monkeypatch.setenv("STRIPE_SECRET_KEY", "sk_test_secret_key_mock")
    monkeypatch.delenv("STRIPE_WEBHOOK_SECRET", raising=False)
    res = client.post(
        "/api/saas/stripe-webhook",
        data=json.dumps({"type": "checkout.session.completed"}),
        headers={"stripe-signature": "t=1,v1=test", "Content-Type": "application/json"},
    )
    assert res.status_code == 503
    assert "unconfigured" in res.json()["detail"].lower()


def test_health_endpoint_components(client):
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] in ("healthy", "degraded")
    assert data["database"] in ("up", "down")
    assert data["redis"] in ("up", "down", "disabled")
    assert data["models"] in ("ready", "uninitialized", "error")





