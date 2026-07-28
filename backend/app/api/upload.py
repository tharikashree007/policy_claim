"""
PDF upload and ingestion endpoint.

POST /api/upload — accept a PDF, save it, then run the ingestion pipeline
                   using the existing PDFProcessor / TextSplitter / RAGPipeline
                   from the policy-lens-ai codebase.

No AI logic is duplicated — we call the same classes that main.py calls.
"""
import logging
import os
import sys

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status

from app.core.config import get_settings
from app.core.dependencies import get_current_user, get_orchestrator
from app.core.startup import get_rag_pipeline, get_ai_config
from app.models.user import User
from app.schemas.chat import UploadResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Upload"])
settings = get_settings()

_ALLOWED_CONTENT_TYPES = {"application/pdf"}
_MAX_BYTES = settings.max_upload_size_mb * 1024 * 1024


@router.post(
    "/upload",
    response_model=UploadResponse,
    summary="Upload and ingest a policy PDF",
    description=(
        "Upload an insurance policy PDF. The file is saved to disk then "
        "processed by the existing ingestion pipeline: "
        "PDFProcessor → TextSplitter → Embedder → ChromaDB. "
        "Returns the number of chunks stored."
    ),
    responses={
        400: {"description": "Not a PDF or file too large"},
        503: {"description": "AI system not ready"},
    },
)
async def upload_pdf(
    file: UploadFile = File(..., description="Insurance policy PDF (max 50 MB)"),
    current_user: User = Depends(get_current_user),
    _orchestrator=Depends(get_orchestrator),   # ensures system is ready
):
    # ── Validate content-type ─────────────────────────────────────────────────
    if file.content_type not in _ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Only PDF files are accepted. Received: {file.content_type}",
        )

    # ── Read and size-check ───────────────────────────────────────────────────
    data = await file.read()
    if len(data) > _MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds the maximum allowed size of {settings.max_upload_size_mb} MB.",
        )

    # ── Save to uploads/ ──────────────────────────────────────────────────────
    os.makedirs(settings.upload_dir, exist_ok=True)
    safe_name = os.path.basename(file.filename or "policy.pdf")
    save_path = os.path.join(settings.upload_dir, safe_name)
    with open(save_path, "wb") as fh:
        fh.write(data)
    logger.info("PDF saved: %s (%d bytes) by user %s", save_path, len(data), current_user.id)

    # ── Run ingestion pipeline (existing code — not duplicated) ───────────────
    try:
        # These imports resolve via the sys.path set in startup.py
        from ingestion.pdf_processor import PDFProcessor   # noqa: PLC0415
        from ingestion.text_splitter import TextSplitter    # noqa: PLC0415
        from ingestion.errors import PDFProcessingError     # noqa: PLC0415

        ai_config = get_ai_config()
        rag = get_rag_pipeline()

        logger.info("Ingesting PDF: %s", save_path)
        pages = PDFProcessor().process(save_path)
        logger.info("Extracted %d pages.", len(pages))

        chunks = TextSplitter(
            chunk_size=ai_config["chunk_size"],
            chunk_overlap=ai_config["chunk_overlap"],
        ).split(pages)
        logger.info("Split into %d chunks.", len(chunks))

        rag.ingest(chunks)
        logger.info("Ingestion complete — %d chunks stored.", len(chunks))

        return UploadResponse(
            success=True,
            message="Policy ingested successfully.",
            filename=safe_name,
            chunks_stored=len(chunks),
        )

    except Exception as exc:         # PDFProcessingError or any other
        logger.error("Ingestion failed for %s: %s", save_path, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Ingestion failed: {exc}",
        )
