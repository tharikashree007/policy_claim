"""
GET /health — liveness probe.
"""
from fastapi import APIRouter

from app.core.startup import is_ready
from app.schemas.chat import HealthResponse
from app.core.config import get_settings

router = APIRouter(tags=["Health"])
settings = get_settings()


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Health check",
    description="Returns the service status and whether the AI orchestrator is ready.",
)
async def health():
    return HealthResponse(
        status="healthy" if is_ready() else "degraded",
        version=settings.app_version,
        orchestrator_ready=is_ready(),
    )
