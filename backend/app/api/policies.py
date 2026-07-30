"""
Policies CRUD + AI analysis endpoints.
GET  /api/policies          — list all policies for the current user
GET  /api/policies/{id}     — get a single policy
POST /api/policies/{id}/analyze — run AI analysis and persist results
"""
import json
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.policy import Policy

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/policies", tags=["Policies"])


class PolicyClauseOut(BaseModel):
    clause_number: str
    title: str
    description: str
    is_important: Optional[bool] = False


class PolicyOut(BaseModel):
    id: str
    name: str
    insurer: str
    policy_number: Optional[str] = None
    policy_type: str
    status: str
    risk_level: str
    coverage_amount: float
    premium_amount: float
    premium_frequency: Optional[str] = None
    start_date: Optional[str] = None
    expiry_date: Optional[str] = None
    nominee: Optional[str] = None
    filename: Optional[str] = None
    chunks_stored: Optional[int] = None
    summary: Optional[str] = None
    key_benefits: Optional[list[str]] = None
    exclusions: Optional[list[str]] = None
    important_clauses: Optional[list[PolicyClauseOut]] = None
    session_id: Optional[str] = None
    created_at: str
    updated_at: str

    model_config = {"from_attributes": True}


def _parse_json_field(value: Optional[str], default):
    if not value:
        return default
    try:
        return json.loads(value)
    except Exception:
        return default


def _serialize(p: Policy) -> dict:
    return {
        "id": p.id,
        "session_id": p.id,  # use policy id as session_id for chat context
        "name": p.name,
        "insurer": p.insurer,
        "policy_number": p.policy_number,
        "policy_type": p.policy_type,
        "status": p.status,
        "risk_level": p.risk_level,
        "coverage_amount": p.coverage_amount or 0,
        "premium_amount": p.premium_amount or 0,
        "premium_frequency": p.premium_frequency or "annual",
        "start_date": p.start_date,
        "expiry_date": p.expiry_date,
        "nominee": p.nominee,
        "filename": p.filename,
        "chunks_stored": p.chunks_stored,
        "summary": p.summary,
        "key_benefits": _parse_json_field(p.key_benefits, None),
        "exclusions": _parse_json_field(p.exclusions, None),
        "important_clauses": _parse_json_field(p.important_clauses, None),
        "created_at": p.created_at.isoformat() if p.created_at else "",
        "updated_at": p.updated_at.isoformat() if p.updated_at else "",
    }


@router.get("", response_model=list[PolicyOut])
def list_policies(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    policies = db.query(Policy).filter(Policy.user_id == current_user.id).order_by(Policy.created_at.desc()).all()
    return [_serialize(p) for p in policies]


@router.get("/{policy_id}", response_model=PolicyOut)
def get_policy(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy not found.")
    return _serialize(policy)


@router.post("/{policy_id}/analyze", response_model=PolicyOut)
def analyze_policy(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Run AI analysis on the stored policy chunks and persist:
    summary, key_benefits, exclusions, important_clauses, coverage_amount,
    premium_amount, start_date, expiry_date, risk_level.
    """
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Policy not found.")

    # If already analyzed, return cached result
    if policy.summary:
        return _serialize(policy)

    try:
        from app.core.startup import get_rag_pipeline  # noqa: PLC0415
        from llm.llm_client import LLMClient           # noqa: PLC0415

        rag = get_rag_pipeline()
        llm = LLMClient()

        # Retrieve broad context chunks
        chunks = rag.query("policy summary coverage benefits exclusions clauses premium dates", top_k=10)
        context = "\n\n".join(c["text"] for c in chunks)[:6000]

        prompt = f"""You are an insurance policy analyst. Analyze the following policy text and extract structured information.

Policy text:
{context}

Return ONLY a valid JSON object with these exact keys:
{{
  "summary": "2-3 sentence plain-English summary of what this policy covers",
  "key_benefits": ["benefit 1", "benefit 2", "benefit 3", ...],
  "exclusions": ["exclusion 1", "exclusion 2", ...],
  "important_clauses": [
    {{"clause_number": "X.X", "title": "Clause Title", "description": "Brief description", "is_important": true}},
    ...
  ],
  "coverage_amount": <number or 0>,
  "premium_amount": <number or 0>,
  "start_date": "<YYYY-MM-DD or null>",
  "expiry_date": "<YYYY-MM-DD or null>",
  "risk_level": "<low|medium|high>"
}}

Rules:
- key_benefits: list 5-8 main benefits as plain strings
- exclusions: list 4-6 main exclusions as plain strings
- important_clauses: list 3-5 key clauses
- coverage_amount and premium_amount: extract numbers only (no currency symbols)
- If a field cannot be determined, use null or empty list
- Return ONLY the JSON, no other text"""

        raw = llm.invoke([{"role": "user", "content": prompt}])

        import re
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if not match:
            raise ValueError("LLM did not return valid JSON")

        data = json.loads(match.group())

        # Persist extracted fields
        policy.summary = data.get("summary") or None
        policy.key_benefits = json.dumps(data.get("key_benefits") or [])
        policy.exclusions = json.dumps(data.get("exclusions") or [])
        policy.important_clauses = json.dumps(data.get("important_clauses") or [])

        if data.get("coverage_amount"):
            try:
                policy.coverage_amount = float(data["coverage_amount"])
            except (ValueError, TypeError):
                pass

        if data.get("premium_amount"):
            try:
                policy.premium_amount = float(data["premium_amount"])
            except (ValueError, TypeError):
                pass

        if data.get("start_date"):
            policy.start_date = data["start_date"]
        if data.get("expiry_date"):
            policy.expiry_date = data["expiry_date"]
        if data.get("risk_level") in ("low", "medium", "high", "critical"):
            policy.risk_level = data["risk_level"]

        db.commit()
        db.refresh(policy)
        logger.info("Policy %s analyzed and saved.", policy_id)

    except Exception as exc:
        logger.error("Policy analysis failed for %s: %s", policy_id, exc, exc_info=True)
        # Return whatever we have — don't fail the whole request
        db.rollback()

    return _serialize(policy)


# ── Stub endpoints for workspace tabs ────────────────────────────────────────
# These return empty lists until a full implementation is added.
# The frontend handles empty gracefully and shows real data when available.

@router.get("/{policy_id}/documents")
def list_policy_documents(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the uploaded PDF as a document entry."""
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found.")
    if policy.filename:
        import os
        from app.core.config import get_settings
        settings = get_settings()
        path = os.path.join(settings.upload_dir, policy.filename)
        size = os.path.getsize(path) if os.path.exists(path) else 0
        return [{"id": policy.id + "_doc", "filename": policy.filename, "file_size": size,
                 "status": "ready", "uploaded_at": policy.created_at.isoformat(), "mime_type": "application/pdf"}]
    return []


@router.get("/{policy_id}/timeline")
def list_policy_timeline(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return policy timeline events."""
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found.")
    events = [
        {"id": "evt_upload", "event_type": "policy_uploaded",
         "title": "Policy Uploaded",
         "description": f"{policy.filename or 'Document'} uploaded and AI analysis started.",
         "timestamp": policy.created_at.isoformat(), "icon_color": "bg-brand-500"},
    ]
    if policy.summary:
        events.append({"id": "evt_analysis", "event_type": "ai_analysis",
                       "title": "AI Analysis Complete",
                       "description": "Policy analyzed. Benefits, exclusions, and clauses extracted.",
                       "timestamp": policy.updated_at.isoformat(), "icon_color": "bg-violet-500"})
    return events


@router.get("/{policy_id}/reminders")
def list_policy_reminders(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return auto-generated reminders from policy data."""
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found.")
    reminders = []
    if policy.expiry_date:
        from datetime import datetime as dt
        try:
            expiry = dt.strptime(policy.expiry_date, "%Y-%m-%d")
            days_left = (expiry - dt.now()).days
            urgency = "red" if days_left <= 30 else "yellow" if days_left <= 90 else "green"
            reminders.append({
                "id": policy.id + "_expiry",
                "policy_id": policy.id,
                "title": "Policy Expiry",
                "description": f"{policy.name} expires on {expiry.strftime('%d %b %Y')}.",
                "reminder_type": "policy_expiry",
                "due_date": policy.expiry_date,
                "urgency": urgency,
                "is_read": False,
                "is_dismissed": False,
                "created_at": policy.created_at.isoformat(),
            })
        except Exception:
            pass
    return reminders


@router.get("/{policy_id}/legal-notices")
def list_legal_notices(
    policy_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return legal notices for a policy (empty until uploaded)."""
    policy = db.query(Policy).filter(Policy.id == policy_id, Policy.user_id == current_user.id).first()
    if not policy:
        raise HTTPException(status_code=404, detail="Policy not found.")
    return []



