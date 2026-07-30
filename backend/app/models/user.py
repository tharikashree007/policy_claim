"""
User ORM model — stores registered users in SQLite.
"""
import uuid
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, String
from sqlalchemy.orm import relationship

from app.models.database import Base


class User(Base):
    __tablename__ = "users"

    id: str = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    email: str = Column(String, unique=True, index=True, nullable=False)
    hashed_password: str = Column(String, nullable=False)
    full_name: str = Column(String, nullable=True)
    is_active: bool = Column(Boolean, default=True)
    created_at: datetime = Column(DateTime, default=datetime.utcnow)
    updated_at: datetime = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # One user → many chat sessions
    sessions = relationship("ChatSession", back_populates="user", cascade="all, delete-orphan")

    # One user → many policies
    policies = relationship("Policy", back_populates="user", cascade="all, delete-orphan")

    # One user → many claims
    claims = relationship("Claim", back_populates="user", cascade="all, delete-orphan")
