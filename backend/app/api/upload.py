"""
PDF upload and ingestion endpoint.

POST /api/upload — accept a PDF, save it, run the ingestion pipeline,
                   extract metadata via LLM, and persist a Policy row.
"""
import json
import logging
import os
import re

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user, get_db, get_orchestrator
from app.core.startup import get_ai_config, get_rag_pipeline
from app.models.policy import Policy
from app.models.user import User
from app.schemas.chat import PolicyMetadata, UploadResponse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["Upload"])
settings = get_settings()

_ALLOWED_CONTENT_TYPES = {"application/pdf"}
_MAX_BYTES = settings.max_upload_size_mb * 1024 * 1024


@router.post(
    "/upload",
    response_model=UploadResponse,
    summary="Upload and ingest a policy PDF",
)
async def upload_pdf(
    file: UploadFile = File(..., description="Insurance policy PDF (max 50 MB)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _orchestrator=Depends(get_orchestrator),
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

    # ── Run ingestion pipeline ────────────────────────────────────────────────
    try:
        from ingestion.pdf_processor import PDFProcessor  # noqa: PLC0415
        from ingestion.text_splitter import TextSplitter   # noqa: PLC0415

        ai_config = get_ai_config()
        rag = get_rag_pipeline()

        pages = PDFProcessor().process(save_path)
        logger.info("Extracted %d pages.", len(pages))

        chunks = TextSplitter(
            chunk_size=ai_config["chunk_size"],
            chunk_overlap=ai_config["chunk_overlap"],
        ).split(pages)
        logger.info("Split into %d chunks.", len(chunks))

        rag.ingest(chunks)
        logger.info("Ingestion complete — %d chunks stored.", len(chunks))

        # ── Extract metadata via LLM ──────────────────────────────────────────
        metadata = PolicyMetadata()
        try:
            sample_text = " ".join(
                p.get("text", "") if isinstance(p, dict) else str(p)
                for p in pages[:5]
            )[:3000]

            from llm.llm_client import LLMClient  # noqa: PLC0415
            llm = LLMClient()
            prompt = (
                "Extract the following fields from this insurance policy text. "
                "Reply ONLY with a JSON object with keys: "
                "policy_name, insurer, policy_type, policy_number. "
                "For policy_type use one of: health, auto, home, life, commercial, liability, travel, other. "
                "Use null for any field not found.\n\nText:\n" + sample_text
            )
            raw = llm.invoke([{"role": "user", "content": prompt}])
            match = re.search(r"\{.*?\}", raw, re.DOTALL)
            if match:
                extracted = json.loads(match.group())
                metadata = PolicyMetadata(
                    policy_name=extracted.get("policy_name"),
                    insurer=extracted.get("insurer"),
                    policy_type=extracted.get("policy_type"),
                    policy_number=extracted.get("policy_number"),
                )
        except Exception as meta_exc:
            logger.warning("Metadata extraction failed (non-fatal): %s", meta_exc)

        # ── Persist Policy row to DB ──────────────────────────────────────────
        policy_name = metadata.policy_name or safe_name.replace(".pdf", "").replace("_", " ").title()
        policy_row = Policy(
            user_id=current_user.id,
            name=policy_name,
            insurer=metadata.insurer or "Unknown",
            policy_number=metadata.policy_number,
            policy_type=metadata.policy_type or "other",
            filename=safe_name,
            chunks_stored=len(chunks),
            status="active",
            risk_level="low",
            coverage_amount=0,
            premium_amount=0,
            premium_frequency="annual",
        )
        db.add(policy_row)
        db.commit()
        db.refresh(policy_row)
        logger.info("Policy row saved: %s (id=%s)", policy_row.name, policy_row.id)

        return UploadResponse(
            success=True,
            message="Policy ingested successfully.",
            filename=safe_name,
            chunks_stored=len(chunks),
            metadata=metadata,
        )

    except HTTPException:
        raise
    except Exception as exc:
        logger.error("Ingestion failed for %s: %s", save_path, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Ingestion failed: {exc}",
        )
