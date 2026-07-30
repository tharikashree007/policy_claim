"""
Policy ORM model — stores uploaded insurance policies per user.
"""
import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.models.database import Base


class Policy(Base):
    __tablename__ = "policies"

    id: str = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: str = Column(String, ForeignKey("users.id"), nullable=False, index=True)

    # Core metadata (AI-extracted or user-provided)
    name: str = Column(String, nullable=False)
    insurer: str = Column(String, nullable=False, default="Unknown")
    policy_number: str = Column(String, nullable=True)
    policy_type: str = Column(String, nullable=False, default="other")

    # Financial
    coverage_amount: float = Column(Float, nullable=True, default=0)
    premium_amount: float = Column(Float, nullable=True, default=0)
    premium_frequency: str = Column(String, nullable=True, default="annual")

    # Dates
    start_date: str = Column(String, nullable=True)
    expiry_date: str = Column(String, nullable=True)

    # Status / risk
    status: str = Column(String, nullable=False, default="active")
    risk_level: str = Column(String, nullable=False, default="low")

    # AI-extracted analysis (stored as JSON strings)
    summary: str = Column(Text, nullable=True)
    key_benefits: str = Column(Text, nullable=True)       # JSON array
    exclusions: str = Column(Text, nullable=True)          # JSON array
    important_clauses: str = Column(Text, nullable=True)   # JSON array

    # Misc
    nominee: str = Column(String, nullable=True)
    filename: str = Column(String, nullable=True)
    chunks_stored: int = Column(Integer, nullable=True)

    created_at: datetime = Column(DateTime, default=datetime.utcnow)
    updated_at: datetime = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="policies")
