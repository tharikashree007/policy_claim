"""
GET /api/config — returns the current AI model configuration (read-only).
"""
from fastapi import APIRouter, Depends

from app.core.dependencies import get_current_user
from app.core.startup import get_ai_config
from app.models.user import User
from app.schemas.chat import ConfigResponse

router = APIRouter(prefix="/api", tags=["Config"])


@router.get(
    "/config",
    response_model=ConfigResponse,
    summary="AI model configuration",
    description="Returns current LLM model, embedding model, and retrieval settings.",
)
def get_config(current_user: User = Depends(get_current_user)):
    cfg = get_ai_config()
    return ConfigResponse(
        model=cfg["llm_model"],
        embedding_model=cfg["embedding_model"],
        top_k=cfg["top_k"],
        chunk_size=cfg["chunk_size"],
        chunk_overlap=cfg["chunk_overlap"],
        llm_temperature=cfg["llm_temperature"],
        llm_max_tokens=cfg["llm_max_tokens"],
    )
