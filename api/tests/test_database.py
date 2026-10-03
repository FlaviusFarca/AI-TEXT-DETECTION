import pytest
import hashlib
from database import SessionLocal, init_db
import models_db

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
        key="mock_live_test1234567890",
        last_used="Never",
    )
    db_session.add(new_key)
    db_session.commit()

    retrieved = db_session.query(models_db.ApiKey).filter(models_db.ApiKey.id == "test_key_xyz123").first()
    assert retrieved is not None
    assert retrieved.name == "Automated Test Key"
    assert retrieved.key == "mock_live_test1234567890"

    # Also test zero-plaintext storage
    hashed_key = models_db.ApiKey(
        id="test_key_hash_only",
        user_id=user.id,
        name="Hash Only Key",
        key=None,
        key_hash="fakehash123",
        key_prefix="mock_live_1234",
        last_used="Never",
    )
    db_session.add(hashed_key)
    db_session.commit()
    retrieved_h = db_session.query(models_db.ApiKey).filter(models_db.ApiKey.id == "test_key_hash_only").first()
    assert retrieved_h is not None
    assert retrieved_h.key is None
    assert retrieved_h.key_hash == "fakehash123"

    # Clean up test keys
    db_session.delete(retrieved)
    db_session.delete(retrieved_h)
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

def test_init_db_in_production_does_not_seed_developer_user(monkeypatch, tmp_path):
    import database
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    
    test_db_file = tmp_path / "prod_test.db"
    prod_db_url = f"sqlite:///{test_db_file}"
    prod_engine = create_engine(prod_db_url, connect_args={"check_same_thread": False})
    ProdSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=prod_engine)
    
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("ALLOW_SQLITE_IN_PRODUCTION", "true")
    monkeypatch.setattr(database, "engine", prod_engine)
    monkeypatch.setattr(database, "SessionLocal", ProdSessionLocal)
    monkeypatch.setattr(database, "DATABASE_URL", prod_db_url)
    monkeypatch.setattr(database, "is_sqlite", True)
    
    database.init_db()
    
    session = ProdSessionLocal()
    try:
        user = session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        assert user is None
        keys = session.query(models_db.ApiKey).all()
        assert len(keys) == 0
    finally:
        session.close()

def test_production_rejects_sqlite_without_override(monkeypatch, tmp_path):
    import database
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    test_db_file = tmp_path / "prod_reject.db"
    prod_db_url = f"sqlite:///{test_db_file}"
    prod_engine = create_engine(prod_db_url, connect_args={"check_same_thread": False})
    ProdSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=prod_engine)

    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.delenv("ALLOW_SQLITE_IN_PRODUCTION", raising=False)
    monkeypatch.setattr(database, "engine", prod_engine)
    monkeypatch.setattr(database, "SessionLocal", ProdSessionLocal)
    monkeypatch.setattr(database, "DATABASE_URL", prod_db_url)
    monkeypatch.setattr(database, "is_sqlite", True)

    with pytest.raises(RuntimeError, match="FATAL CONFIGURATION: SQLite is not permitted in production"):
        database.init_db()

def test_init_db_in_development_does_not_seed_by_default(monkeypatch, tmp_path):
    import database
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    
    test_db_file = tmp_path / "dev_default_test.db"
    dev_db_url = f"sqlite:///{test_db_file}"
    dev_engine = create_engine(dev_db_url, connect_args={"check_same_thread": False})
    DevSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=dev_engine)
    
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.delenv("ENABLE_DEV_AUTO_SEED", raising=False)
    monkeypatch.setattr(database, "engine", dev_engine)
    monkeypatch.setattr(database, "SessionLocal", DevSessionLocal)
    monkeypatch.setattr(database, "DATABASE_URL", dev_db_url)
    monkeypatch.setattr(database, "is_sqlite", True)
    
    database.init_db()
    
    session = DevSessionLocal()
    try:
        user = session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        assert user is None
    finally:
        session.close()

def test_init_db_in_development_seeds_developer_user(monkeypatch, tmp_path):
    import database
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    
    test_db_file = tmp_path / "dev_test.db"
    dev_db_url = f"sqlite:///{test_db_file}"
    dev_engine = create_engine(dev_db_url, connect_args={"check_same_thread": False})
    DevSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=dev_engine)
    
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("ENABLE_DEV_AUTO_SEED", "true")
    monkeypatch.setattr(database, "engine", dev_engine)
    monkeypatch.setattr(database, "SessionLocal", DevSessionLocal)
    monkeypatch.setattr(database, "DATABASE_URL", dev_db_url)
    monkeypatch.setattr(database, "is_sqlite", True)
    
    database.init_db()
    
    session = DevSessionLocal()
    try:
        user = session.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        assert user is not None
        assert user.email == "developer@textscan.ai"
        keys = session.query(models_db.ApiKey).filter(models_db.ApiKey.user_id == user.id).all()
        assert len(keys) == 1
    finally:
        session.close()
