import os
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
        pool_recycle=3600,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

import sqlalchemy.exc

def run_alembic_migrations():
    """Run Alembic database migrations programmatically up to head."""
    environment = os.environ.get("ENVIRONMENT", "development").strip().lower()
    try:
        from alembic.config import Config
        from alembic import command
        alembic_ini = os.path.join(os.path.dirname(__file__), "alembic.ini")
        if os.path.exists(alembic_ini):
            alembic_cfg = Config(alembic_ini)
            script_dir = os.path.join(os.path.dirname(__file__), "migrations")
            alembic_cfg.set_main_option("script_location", script_dir)
            alembic_cfg.set_main_option("sqlalchemy.url", str(engine.url))
            command.upgrade(alembic_cfg, "head")
            logger.info("Alembic database migrations applied successfully to head.")
            return True
    except Exception as e:
        if environment == "production":
            logger.critical("Alembic database migration failed in production: %s", e)
            raise RuntimeError(f"Alembic database migration failed in production: {e}") from e
        logger.info("[Alembic Migration Note]: %s", e)
        return False

def init_db():
    import models_db  # Ensure models are loaded into Base metadata
    global engine, SessionLocal, is_sqlite
    environment = os.environ.get("ENVIRONMENT", "development").strip().lower()

    if environment == "production" and is_sqlite:
        allow_sqlite = os.environ.get("ALLOW_SQLITE_IN_PRODUCTION", "false").strip().lower() in ("true", "1")
        if not allow_sqlite:
            logger.critical("FATAL CONFIGURATION: SQLite is not permitted in production. Configure DATABASE_URL for PostgreSQL.")
            raise RuntimeError(
                "FATAL CONFIGURATION: SQLite is not permitted in production environment. "
                "Please configure DATABASE_URL for PostgreSQL (postgresql://...) or set ALLOW_SQLITE_IN_PRODUCTION=true."
            )

    if environment == "production" and not is_sqlite:
        db_url_str = (os.environ.get("DATABASE_URL") or "").lower()
        db_pw_str = (os.environ.get("POSTGRES_PASSWORD") or "").lower()
        if "replace-with-secure-database-password-2026" in db_url_str or "replace-with-secure-database-password-2026" in db_pw_str:
            logger.critical("FATAL CONFIGURATION: Database password placeholder detected in production environment.")
            raise RuntimeError(
                "FATAL CONFIGURATION: Database password is configured with a default insecure placeholder value in production. "
                "Please generate a strong, unique PostgreSQL password in .env."
            )

    try:
        if environment == "production":
            # In production, schema changes are applied strictly through versioned Alembic migrations
            run_alembic_migrations()
        else:
            Base.metadata.create_all(bind=engine)
            run_alembic_migrations()
    except (sqlalchemy.exc.OperationalError, sqlalchemy.exc.DatabaseError) as e:
        if not is_sqlite:
            if environment == "production":
                logger.critical("Database connection failed in production (%s). Aborting without SQLite fallback.", e)
                raise RuntimeError(f"Database connection failed in production: {e}") from e
            logger.warning("PostgreSQL unreachable (%s). Falling back to local SQLite database: %s", e, DEFAULT_SQLITE_PATH)
            sqlite_url = f"sqlite:///{DEFAULT_SQLITE_PATH}"
            engine = create_engine(sqlite_url, connect_args={"check_same_thread": False})
            SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
            is_sqlite = True
            Base.metadata.create_all(bind=engine)
            run_alembic_migrations()
        else:
            raise

    if environment == "production":
        logger.info("Production environment active: skipping automatic developer account and API key seeding.")
        return

    # Automatic developer account seeding is strictly disabled by default in all environments.
    # It requires explicit opt-in via ENABLE_DEV_AUTO_SEED=true in non-production environments.
    auto_seed_enabled = os.environ.get("ENABLE_DEV_AUTO_SEED", "false").strip().lower() in ("true", "1")
    if not auto_seed_enabled:
        logger.info("Automatic developer account seeding disabled. Set ENABLE_DEV_AUTO_SEED=true to seed dev user.")
        return

    db = SessionLocal()
    try:
        user = db.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        dev_password = os.environ.get("DEV_SEED_PASSWORD")
        if not dev_password:
            import secrets
            dev_password = f"DevPass_{secrets.token_urlsafe(16)}"
            logger.info("No DEV_SEED_PASSWORD configured; auto-generated ephemeral development password.")

        if not user:
            from auth import hash_password
            user = models_db.User(
                email="developer@textscan.ai",
                full_name="Flavius Farca",
                password_hash=hash_password(dev_password),
                plan="Free Starter",
                words_used=0,
                words_limit=5000,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
        elif not user.password_hash:
            from auth import hash_password
            user.password_hash = hash_password(dev_password)
            db.commit()

        key = db.query(models_db.ApiKey).filter(models_db.ApiKey.user_id == user.id).first()
        if not key:
            import hashlib
            import secrets
            random_dev_key = f"sk_live_{secrets.token_hex(20)}"
            k_hash = hashlib.sha256(random_dev_key.encode("utf-8")).hexdigest()
            k_prefix = random_dev_key[:12]
            dev_key = models_db.ApiKey(
                id="key_dev_default",
                user_id=user.id,
                name="Development Integration Key",
                key=None,
                key_hash=k_hash,
                key_prefix=k_prefix,
                created_at=user.created_at,
                last_used="Never",
            )
            db.add(dev_key)
            db.commit()
    finally:
        db.close()
