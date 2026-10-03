import os
os.environ["ENVIRONMENT"] = "testing"
os.environ.setdefault("JWT_SECRET", "textscan-test-jwt-secret-key-32chars-min-2026!")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

import database
import models_db
import auth
from main import app

# In-memory test SQLite database isolated from production/dev database
TEST_SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    TEST_SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

# Redirect global database engine & sessionmaker so lifespan and init_db never touch disk
database.engine = test_engine
database.SessionLocal = TestingSessionLocal
database.is_sqlite = True

@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    """Create fresh schema once per test session."""
    models_db.Base.metadata.create_all(bind=test_engine)
    yield
    models_db.Base.metadata.drop_all(bind=test_engine)

@pytest.fixture(autouse=True)
def isolate_guest_quota_and_rate_limits():
    """Ensure in-memory rate limiters, guest quota maps, and task stores are cleanly reset before and after every test."""
    from main import guest_quota_limiter, rate_limiter, task_store
    if hasattr(guest_quota_limiter, "in_memory") and hasattr(guest_quota_limiter.in_memory, "usage"):
        guest_quota_limiter.in_memory.usage.clear()
    if hasattr(rate_limiter, "in_memory") and hasattr(rate_limiter.in_memory, "requests"):
        rate_limiter.in_memory.requests.clear()
    if hasattr(task_store, "in_memory") and hasattr(task_store.in_memory, "clear"):
        task_store.in_memory.clear()
    yield
    if hasattr(guest_quota_limiter, "in_memory") and hasattr(guest_quota_limiter.in_memory, "usage"):
        guest_quota_limiter.in_memory.usage.clear()
    if hasattr(rate_limiter, "in_memory") and hasattr(rate_limiter.in_memory, "requests"):
        rate_limiter.in_memory.requests.clear()
    if hasattr(task_store, "in_memory") and hasattr(task_store.in_memory, "clear"):
        task_store.in_memory.clear()

@pytest.fixture
def db_session():
    """Provides an isolated database session per test function with automatic rollback/reset."""
    # Ensure fresh tables
    models_db.Base.metadata.drop_all(bind=test_engine)
    models_db.Base.metadata.create_all(bind=test_engine)
    
    session = TestingSessionLocal()
    
    # Seed standard test user
    test_user = models_db.User(
        email="developer@textscan.ai",
        full_name="Flavius Farca",
        password_hash=auth.hash_password("TextScanDev2026!"),
        plan="Free Starter",
        words_used=100,
        words_limit=5000,
    )
    session.add(test_user)
    session.commit()
    session.refresh(test_user)

    import hashlib
    raw_k = "test_sk_4f8a29b19e2c401ab683b5"
    test_key = models_db.ApiKey(
        id="key_prod_1",
        user_id=test_user.id,
        name="Production Next.js Integration",
        key=raw_k,
        key_hash=hashlib.sha256(raw_k.encode("utf-8")).hexdigest(),
        key_prefix=raw_k[:12],
        last_used="Never",
    )
    session.add(test_key)
    session.commit()

    try:
        yield session
    finally:
        session.close()

@pytest.fixture
def client(db_session):
    """TestClient wired to isolated in-memory test database."""
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[database.get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()

@pytest.fixture(autouse=True)
def mock_neural_inference(monkeypatch):
    """
    Fast mock for RoBERTa neural models to accelerate test suites and CI runs.
    Automatically active for all tests to prevent slow transformer downloads or GPU inference.
    """
    from model_engine import engine
    
    def fake_predict(model_key: str, text: str, threshold: float = 0.5):
        clean_text = text.strip()
        tokens = clean_text.split()
        if not clean_text:
            return {
                "prob_human": 0.0,
                "prob_ai": 0.0,
                "num_chunks": 0,
                "high_ai_segments": [],
                "all_segments": [],
                "ai_percentage": 0.0,
                "label": "Human-Written",
                "model_key": model_key,
                "confidence_interval": {
                    "lower": 0.0,
                    "upper": 0.0,
                    "margin_of_error": 0.0
                },
                "inference_time_ms": 0.0,
            }
        prob_ai = 85.0
        prob_human = 15.0
        label = "AI-Generated" if prob_ai >= (threshold * 100) else "Human-Written"
        return {
            "prob_human": prob_human,
            "prob_ai": prob_ai,
            "num_chunks": 1,
            "high_ai_segments": [
                {
                    "text": clean_text,
                    "num_tokens": len(tokens),
                    "human_prob": prob_human,
                    "ai_prob": prob_ai,
                    "is_data": False,
                }
            ],
            "all_segments": [
                {
                    "text": clean_text,
                    "num_tokens": len(tokens),
                    "human_prob": prob_human,
                    "ai_prob": prob_ai,
                    "is_data": False,
                }
            ],
            "ai_percentage": prob_ai,
            "label": label,
            "model_key": model_key,
            "confidence_interval": {
                "lower": 80.0,
                "upper": 90.0,
                "margin_of_error": 5.0
            },
            "inference_time_ms": 12.5,
        }
    
    monkeypatch.setattr(engine, "predict", fake_predict)
    return fake_predict

