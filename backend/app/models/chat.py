"""
Chat ORM models — one session owns many messages.
Stored in SQLite so history survives server restarts.
"""
import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, JSON
from sqlalchemy.orm import relationship

from app.models.database import Base


class ChatSession(Base):
    __tablename__ = "chat_sessions"

    id: str = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: str = Column(String, ForeignKey("users.id"), nullable=False)
    created_at: datetime = Column(DateTime, default=datetime.utcnow)
    updated_at: datetime = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="sessions")
    messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan",
                            order_by="ChatMessage.created_at")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: int = Column(Integer, primary_key=True, autoincrement=True)
    session_id: str = Column(String, ForeignKey("chat_sessions.id"), nullable=False)
    role: str = Column(String, nullable=False)          # "user" | "assistant"
    content: str = Column(Text, nullable=False)
    retrieved_chunks: list = Column(JSON, nullable=True)  # serialised chunk list
    created_at: datetime = Column(DateTime, default=datetime.utcnow)

    session = relationship("ChatSession", back_populates="messages")
