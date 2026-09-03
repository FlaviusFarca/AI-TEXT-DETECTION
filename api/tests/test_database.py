import pytest
import hashlib
from database import SessionLocal, init_db
import models_db

@pytest.fixture(scope="module")
def db_session():
    init_db()
    db = SessionLocal()
    yield db
    db.close()

def test_database_user_seeding(db_session):
    user = db_session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
    assert user is not None
    assert user.full_name == "Flavius Farca"
    assert user.plan in ["Free Starter", "Pro Researcher", "Institutional & Lab"]
    assert user.words_limit >= 5000

def test_database_api_key_lifecycle(db_session):
    user = db_session.query(models_db.User).first()
    assert user is not None

    new_key = models_db.ApiKey(
        id="test_key_xyz123",
        user_id=user.id,
        name="Automated Test Key",
        key="sk_live_test1234567890",
        last_used="Never",
    )
    db_session.add(new_key)
    db_session.commit()

    retrieved = db_session.query(models_db.ApiKey).filter(models_db.ApiKey.id == "test_key_xyz123").first()
    assert retrieved is not None
    assert retrieved.name == "Automated Test Key"
    assert retrieved.key == "sk_live_test1234567890"

    # Clean up test key
    db_session.delete(retrieved)
    db_session.commit()

def test_database_scan_record_insertion_and_sha256(db_session):
    sample_text = "Photosynthesis represents a biochemical marvel of solar energy transduction."
    sample_hash = hashlib.sha256(sample_text.encode("utf-8")).hexdigest()
    user = db_session.query(models_db.User).first()

    record = models_db.ScanRecord(
        user_id=user.id,
        source_filename="biology_notes.txt",
        text_snippet=sample_text[:120],
        full_text=sample_text,
        word_count=len(sample_text.split()),
        char_count=len(sample_text),
        prob_ai=12.5,
        prob_human=87.5,
        verdict="Human-Written",
        model_key="v2",
        num_chunks=1,
        sha256_hash=sample_hash,
    )
    db_session.add(record)
    user.words_used += len(sample_text.split())
    db_session.commit()

    # Query by SHA-256
    found = db_session.query(models_db.ScanRecord).filter(models_db.ScanRecord.sha256_hash == sample_hash).first()
    assert found is not None
    assert found.source_filename == "biology_notes.txt"
    assert found.verdict == "Human-Written"
    assert found.prob_human == 87.5

    # Clean up
    db_session.delete(found)
    db_session.commit()
