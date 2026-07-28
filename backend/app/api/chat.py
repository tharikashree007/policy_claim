"""
Chat endpoint.

POST /api/chat — send a query to the AI orchestrator.

This is the only place that calls orchestrator.process_query().
No AI logic is duplicated here — we only wrap the call in HTTP.
"""
import logging

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user, get_orchestrator
from app.models.chat import ChatMessage, ChatSession
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse, ChunkDetail

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Chat"])


def _serialise_chunks(raw_chunks: list) -> list[ChunkDetail]:
    """
    Convert the list[dict] returned by RAGPipeline.query() into
    validated ChunkDetail objects.  Unknown keys are silently ignored.
    """
    result = []
    for chunk in raw_chunks:
        if isinstance(chunk, dict):
            result.append(
                ChunkDetail(
                    text=chunk.get("text", ""),
                    page=chunk.get("page"),
                    chunk_index=chunk.get("chunk_index"),
                    similarity=chunk.get("similarity"),
                )
            )
    return result


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Ask a question about the insurance policy",
    description=(
        "Send a natural-language query to the AI orchestrator. "
        "Optionally pass a `session_id` to continue a previous conversation. "
        "Returns the AI response, the policy chunks used, and the session ID."
    ),
    responses={
        503: {"description": "AI system not ready (orchestrator failed to initialise)"},
        422: {"description": "Validation error — query is required"},
    },
)
async def chat(
    body: ChatRequest,
    current_user: User = Depends(get_current_user),
    orchestrator=Depends(get_orchestrator),
    db: Session = Depends(get_db),
):
    # ── Resolve / create DB session ───────────────────────────────────────────
    db_session: ChatSession | None = None
    if body.session_id:
        db_session = (
            db.query(ChatSession)
            .filter(
                ChatSession.id == body.session_id,
                ChatSession.user_id == current_user.id,
            )
            .first()
        )
        if not db_session:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Session not found or does not belong to you.",
            )
    else:
        # Auto-create a session when none is supplied
        import uuid
        db_session = ChatSession(id=str(uuid.uuid4()), user_id=current_user.id)
        db.add(db_session)
        db.flush()

    # ── Call the existing orchestrator — no AI logic here ─────────────────────
    try:
        logger.info(
            "chat: user=%s session=%s query_len=%d",
            current_user.id,
            db_session.id,
            len(body.query),
        )
        response_text, retrieved_chunks, ai_session_id = orchestrator.process_query(
            query=body.query,
            session_id=body.session_id or db_session.id,
            language=body.language,
        )
    except Exception as exc:
        logger.error("Orchestrator error: %s", exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI service encountered an error. Please try again.",
        )

    # ── Persist user message + assistant reply ────────────────────────────────
    serialised_chunks = [c.model_dump() for c in _serialise_chunks(retrieved_chunks)]

    db.add(ChatMessage(
        session_id=db_session.id,
        role="user",
        content=body.query,
        retrieved_chunks=None,
    ))
    db.add(ChatMessage(
        session_id=db_session.id,
        role="assistant",
        content=response_text,
        retrieved_chunks=serialised_chunks,
    ))
    db.commit()

    return ChatResponse(
        success=True,
        response=response_text,
        retrieved_chunks=_serialise_chunks(retrieved_chunks),
        session_id=db_session.id,
    )
