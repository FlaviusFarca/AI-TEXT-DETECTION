import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textscan.db")
SQLALCHEMY_DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def init_db():
    import models_db  # Ensure models are loaded into Base metadata
    Base.metadata.create_all(bind=engine)
    
    # Seed default user and demo API key if not present
    db = SessionLocal()
    try:
        user = db.query(models_db.User).filter(models_db.User.email == "developer@textscan.ai").first()
        if not user:
            user = models_db.User(
                email="developer@textscan.ai",
                full_name="Flavius Farca",
                plan="Free Starter",
                words_used=2160,
                words_limit=5000,
            )
            db.add(user)
            db.commit()
            db.refresh(user)

        key = db.query(models_db.ApiKey).filter(models_db.ApiKey.id == "key_prod_1").first()
        if not key:
            demo_key = models_db.ApiKey(
                id="key_prod_1",
                user_id=user.id,
                name="Production Next.js Integration",
                key="sk_live_4f8a29b19e2c401ab683b5",
                created_at=user.created_at,
                last_used="Just now",
            )
            db.add(demo_key)
            db.commit()
    finally:
        db.close()
