"""
Claim ORM model.
"""
import uuid
from datetime import datetime
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from app.models.database import Base


class Claim(Base):
    __tablename__ = "claims"

    id: str = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: str = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    policy_id: str = Column(String, nullable=True)

    claim_number: str = Column(String, nullable=False)
    title: str = Column(String, nullable=False)
    description: str = Column(Text, nullable=True)
    status: str = Column(String, nullable=False, default="accident_reported")

    claim_amount: float = Column(Float, nullable=True)
    approved_amount: float = Column(Float, nullable=True)

    incident_date: str = Column(String, nullable=True)
    incident_location: str = Column(String, nullable=True)
    reported_date: str = Column(String, nullable=True)

    risk_score: int = Column(Integer, nullable=True)
    estimated_completion: str = Column(String, nullable=True)
    rejection_reason: str = Column(Text, nullable=True)

    # JSON arrays stored as text
    required_documents: str = Column(Text, nullable=True, default="[]")
    timeline: str = Column(Text, nullable=True, default="[]")

    # AI analysis result (JSON)
    ai_analysis: str = Column(Text, nullable=True)

    created_at: datetime = Column(DateTime, default=datetime.utcnow)
    updated_at: datetime = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="claims")
