"""
Session management endpoints.

POST   /api/new-session       — create a new chat session
GET    /api/session/{id}      — fetch full message history
DELETE /api/session/{id}      — delete a session and all its messages
"""
import uuid
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.models.chat import ChatSession, ChatMessage
from app.models.user import User
from app.schemas.chat import (
    DeleteSessionResponse,
    MessageRecord,
    NewSessionResponse,
    SessionHistoryResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Sessions"])


@router.post(
    "/new-session",
    response_model=NewSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new chat session",
    description="Generates a new UUID session and persists it for the authenticated user.",
)
def new_session(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = ChatSession(id=str(uuid.uuid4()), user_id=current_user.id)
    db.add(session)
    db.commit()
    db.refresh(session)
    logger.info("New session created: %s for user %s", session.id, current_user.id)
    return NewSessionResponse(session_id=session.id)


@router.get(
    "/session/{session_id}",
    response_model=SessionHistoryResponse,
    summary="Get session history",
    description="Returns all messages for the given session. Only the owning user can access it.",
)
def get_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session: ChatSession | None = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    messages = [
        MessageRecord(
            id=m.id,
            role=m.role,
            content=m.content,
            retrieved_chunks=m.retrieved_chunks,
            created_at=m.created_at.isoformat(),
        )
        for m in session.messages
    ]

    return SessionHistoryResponse(
        session_id=session.id,
        messages=messages,
        created_at=session.created_at.isoformat(),
        updated_at=session.updated_at.isoformat(),
    )


@router.delete(
    "/session/{session_id}",
    response_model=DeleteSessionResponse,
    summary="Delete a session",
    description="Permanently deletes a session and all its chat messages.",
)
def delete_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session: ChatSession | None = (
        db.query(ChatSession)
        .filter(ChatSession.id == session_id, ChatSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found.")

    db.delete(session)
    db.commit()
    logger.info("Session deleted: %s", session_id)
    return DeleteSessionResponse(success=True, message="Session deleted successfully.")
