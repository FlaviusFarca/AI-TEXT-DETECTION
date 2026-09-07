import os
import sqlite3
import logging
from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

logger = logging.getLogger("textscan.database")

# Configurable DATABASE_URL supporting both PostgreSQL (production) and SQLite (development/testing)
DEFAULT_SQLITE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textscan.db")
DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{DEFAULT_SQLITE_PATH}")

is_sqlite = DATABASE_URL.startswith("sqlite")

if is_sqlite:
    engine = create_engine(
        DATABASE_URL,
        connect_args={"check_same_thread": False},
    )
else:
    # Production PostgreSQL pool configuration
    engine = create_engine(
        DATABASE_URL,
        pool_size=10,
        max_overflow=20,
        pool_pre_ping=True,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def _migrate_columns():
    """Ensure any newly added columns exist in older SQLite databases without data loss."""
    with engine.connect() as conn:
        if is_sqlite:
            # Check users table columns
            try:
                res = conn.execute(text("PRAGMA table_info(users)"))
                existing_cols = {row[1] for row in res.fetchall()}
                if "password_hash" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)"))
                if "role" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(50) DEFAULT 'user'"))
                if "is_active" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT 1"))
                conn.commit()
            except Exception as e:
                logger.info("[DB Migration Note]: %s", e)

def init_db():
    import models_db  # Ensure models are loaded into Base metadata
    Base.metadata.create_all(bind=engine)
    _migrate_columns()
    
    # Seed default user and demo API key if not present
    db = SessionLocal()
    try:
        user = db.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        if not user:
            from auth import hash_password
            user = models_db.User(
                email="developer@textscan.ai",
                full_name="Flavius Farca",
                password_hash=hash_password("TextScanDev2026!"),
                plan="Free Starter",
                words_used=0,
                words_limit=5000,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        elif not user.password_hash:
            from auth import hash_password
            user.password_hash = hash_password("TextScanDev2026!")
            db.commit()

        # In production, do not seed any default API key. In dev/test, generate a cryptographically random key
        environment = os.environ.get("ENVIRONMENT", "development").lower()
        if environment != "production":
            key = db.query(models_db.ApiKey).filter(models_db.ApiKey.user_id == user.id).first()
            if not key:
                import secrets
                random_dev_key = f"sk_live_{secrets.token_hex(20)}"
                dev_key = models_db.ApiKey(
                    id="key_dev_default",
                    user_id=user.id,
                    name="Development Integration Key",
                    key=random_dev_key,
                    created_at=user.created_at,
                    last_used="Never",
                )
                db.add(dev_key)
                db.commit()
    finally:
        db.close()
