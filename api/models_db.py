import datetime
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    password_hash = Column(String(255), nullable=True)
    role = Column(String(50), default="user")
    is_active = Column(Boolean, default=True)
    plan = Column(String(50), default="Free Starter")
    words_used = Column(Integer, default=0)
    words_limit = Column(Integer, default=5000)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    password_changed_at = Column(DateTime, nullable=True)
    reset_token_jti = Column(String(64), nullable=True)
    stripe_subscription_id = Column(String(255), nullable=True)

    api_keys = relationship("ApiKey", back_populates="user", cascade="all, delete-orphan")
    scan_records = relationship("ScanRecord", back_populates="user", cascade="all, delete-orphan")
    reset_jtis = relationship("PasswordResetJti", back_populates="user", cascade="all, delete-orphan")

class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(String(50), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    key = Column(String(255), index=True, nullable=True)
    key_hash = Column(String(64), unique=True, index=True, nullable=True)
    key_prefix = Column(String(20), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    last_used = Column(String(100), default="Never")

    user = relationship("User", back_populates="api_keys")

class ScanRecord(Base):
    __tablename__ = "scan_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    source_filename = Column(String(255), default="Direct Input")
    text_snippet = Column(Text, nullable=False)
    full_text = Column(Text, nullable=True)
    segments_json = Column(Text, nullable=True)
    word_count = Column(Integer, default=0)
    char_count = Column(Integer, default=0)
    prob_ai = Column(Float, nullable=False)
    prob_human = Column(Float, nullable=False)
    verdict = Column(String(50), nullable=False)
    model_key = Column(String(50), nullable=False)
    num_chunks = Column(Integer, default=1)
    sha256_hash = Column(String(64), index=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))

    user = relationship("User", back_populates="scan_records")

class PasswordResetJti(Base):
    __tablename__ = "password_reset_jtis"

    jti = Column(String(64), primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.datetime.now(datetime.timezone.utc))
    used_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="reset_jtis")

