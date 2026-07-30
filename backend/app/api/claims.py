"""
Claims API endpoints.
GET    /api/claims                      - list claims for current user
POST   /api/claims                      - create a new claim
GET    /api/claims/{id}                 - get single claim
PATCH  /api/claims/{id}/status          - update claim status
POST   /api/claims/{id}/documents       - upload a document for a claim
POST   /api/claims/analyze-accident     - AI analysis of accident report
POST   /api/claims/analyze-rejection    - AI analysis of rejection letter
"""
import json
import logging
import uuid
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db, get_orchestrator
from app.models.claim import Claim
from app.models.user import User

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/claims", tags=["Claims"])


# ── Pydantic schemas ──────────────────────────────────────────────────────────

class ClaimDocumentOut(BaseModel):
    id: str
    name: str
    type: str
    status: str
    required: bool
    uploaded_at: Optional[str] = None


class ClaimTimelineOut(BaseModel):
    id: str
    stage: str
    title: str
    description: str
    timestamp: str
    actor: Optional[str] = None


class ClaimOut(BaseModel):
    id: str
    policy_id: Optional[str] = None
    claim_number: str
    title: str
    description: Optional[str] = None
    status: str
    claim_amount: Optional[float] = None
    approved_amount: Optional[float] = None
    incident_date: Optional[str] = None
    incident_location: Optional[str] = None
    reported_date: Optional[str] = None
    risk_score: Optional[int] = None
    estimated_completion: Optional[str] = None
    rejection_reason: Optional[str] = None
    required_documents: list[ClaimDocumentOut] = []
    timeline: list[ClaimTimelineOut] = []
    created_at: str
    updated_at: str


class CreateClaimBody(BaseModel):
    policy_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    claim_amount: Optional[float] = None
    incident_date: Optional[str] = None
    incident_location: Optional[str] = None


class UpdateStatusBody(BaseModel):
    status: str


# ── Helpers ───────────────────────────────────────────────────────────────────

def _parse(value: Optional[str], default):
    if not value:
        return default
    try:
        return json.loads(value)
    except Exception:
        return default


def _serialize(c: Claim) -> dict:
    return {
        "id": c.id,
        "policy_id": c.policy_id,
        "claim_number": c.claim_number,
        "title": c.title,
        "description": c.description,
        "status": c.status,
        "claim_amount": c.claim_amount,
        "approved_amount": c.approved_amount,
        "incident_date": c.incident_date,
        "incident_location": c.incident_location,
        "reported_date": c.reported_date,
        "risk_score": c.risk_score,
        "estimated_completion": c.estimated_completion,
        "rejection_reason": c.rejection_reason,
        "required_documents": _parse(c.required_documents, []),
        "timeline": _parse(c.timeline, []),
        "created_at": c.created_at.isoformat() if c.created_at else "",
        "updated_at": c.updated_at.isoformat() if c.updated_at else "",
    }


def _make_claim_number() -> str:
    now = datetime.utcnow()
    return f"CL-{now.year}-{str(uuid.uuid4())[:4].upper()}"


def _add_timeline_event(claim: Claim, stage: str, title: str, description: str):
    events = _parse(claim.timeline, [])
    events.append({
        "id": str(uuid.uuid4()),
        "stage": stage,
        "title": title,
        "description": description,
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "actor": "system",
    })
    claim.timeline = json.dumps(events)


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("", response_model=list[ClaimOut])
def list_claims(
    policy_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Claim).filter(Claim.user_id == current_user.id)
    if policy_id:
        q = q.filter(Claim.policy_id == policy_id)
    claims = q.order_by(Claim.created_at.desc()).all()
    return [_serialize(c) for c in claims]


@router.post("", response_model=ClaimOut, status_code=status.HTTP_201_CREATED)
def create_claim(
    body: CreateClaimBody,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = Claim(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        policy_id=body.policy_id,
        claim_number=_make_claim_number(),
        title=body.title,
        description=body.description,
        claim_amount=body.claim_amount,
        incident_date=body.incident_date,
        incident_location=body.incident_location,
        reported_date=datetime.utcnow().strftime("%Y-%m-%d"),
        status="accident_reported",
        required_documents=json.dumps([
            {"id": str(uuid.uuid4()), "name": "FIR Document",      "type": "legal",   "status": "pending", "required": True},
            {"id": str(uuid.uuid4()), "name": "Driving License",   "type": "id",      "status": "pending", "required": True},
            {"id": str(uuid.uuid4()), "name": "RC Book",           "type": "id",      "status": "pending", "required": True},
            {"id": str(uuid.uuid4()), "name": "Insurance Copy",    "type": "policy",  "status": "pending", "required": True},
            {"id": str(uuid.uuid4()), "name": "Repair Estimate",   "type": "estimate","status": "pending", "required": False},
        ]),
        timeline=json.dumps([]),
    )
    _add_timeline_event(claim, "accident_reported", "Accident Reported", f"Claim {claim.claim_number} opened.")
    db.add(claim)
    db.commit()
    db.refresh(claim)
    logger.info("Claim created: %s by user %s", claim.claim_number, current_user.id)
    return _serialize(claim)


@router.get("/{claim_id}", response_model=ClaimOut)
def get_claim(
    claim_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id, Claim.user_id == current_user.id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")
    return _serialize(claim)


@router.patch("/{claim_id}/status", response_model=ClaimOut)
def update_status(
    claim_id: str,
    body: UpdateStatusBody,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id, Claim.user_id == current_user.id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")

    valid = ["draft","accident_reported","documents_uploaded","survey_scheduled","under_review","approved","rejected","appeal_submitted","closed"]
    if body.status not in valid:
        raise HTTPException(status_code=400, detail=f"Invalid status: {body.status}")

    claim.status = body.status
    _add_timeline_event(claim, body.status, f"Status: {body.status.replace('_',' ').title()}", f"Claim status updated to {body.status}.")
    db.commit()
    db.refresh(claim)
    return _serialize(claim)


@router.post("/{claim_id}/documents", response_model=ClaimOut)
async def upload_document(
    claim_id: str,
    doc_type: str = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id, Claim.user_id == current_user.id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")

    # Read file (validate size ≤ 20MB)
    data = await file.read()
    if len(data) > 20 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max 20MB.")

    # Mark matching document as uploaded
    docs = _parse(claim.required_documents, [])
    matched = False
    for doc in docs:
        if doc.get("type") == doc_type or doc.get("name", "").lower().replace(" ", "_") == doc_type.lower():
            doc["status"] = "uploaded"
            doc["uploaded_at"] = datetime.utcnow().isoformat() + "Z"
            matched = True
            break

    # If no match, add a new document entry
    if not matched:
        docs.append({
            "id": str(uuid.uuid4()),
            "name": file.filename or doc_type,
            "type": doc_type,
            "status": "uploaded",
            "required": False,
            "uploaded_at": datetime.utcnow().isoformat() + "Z",
        })

    claim.required_documents = json.dumps(docs)

    # If all required docs uploaded → advance status
    required_docs = [d for d in docs if d.get("required")]
    all_uploaded = all(d.get("status") == "uploaded" for d in required_docs)
    if all_uploaded and claim.status == "accident_reported":
        claim.status = "documents_uploaded"
        _add_timeline_event(claim, "documents_uploaded", "Documents Uploaded", "All required documents have been uploaded.")

    _add_timeline_event(claim, claim.status, "Document Uploaded", f"{file.filename} uploaded successfully.")
    db.commit()
    db.refresh(claim)
    return _serialize(claim)


@router.post("/analyze-accident", response_model=dict)
async def analyze_accident(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator=Depends(get_orchestrator),
):
    """Run AI analysis on an accident report and return structured analysis."""
    description = body.get("what_happened", "") or body.get("description", "")
    location = body.get("where", "") or body.get("location", "")
    session_id = body.get("session_id") or body.get("claim_id")

    query = f"Analyze this accident claim: {description}. Location: {location}. Assess coverage, eligibility, required documents, risk, and provide step-by-step guidance."

    try:
        response_text, _, _ = orchestrator.process_query(
            query=query,
            session_id=session_id,
            language=body.get("language", "en"),
        )
        return {
            "success": True,
            "coverage_analysis": response_text,
            "claim_eligibility": "review_needed",
            "eligibility_reason": "Please review the AI analysis above.",
            "required_documents": ["FIR", "Driving License", "RC Book", "Insurance Copy", "Repair Estimate"],
            "risk_assessment": {"overall_risk": "medium", "risk_score": 50, "risk_factors": []},
            "claim_guidance": [response_text],
        }
    except Exception as exc:
        logger.error("Accident analysis failed: %s", exc)
        raise HTTPException(status_code=502, detail="AI analysis failed. Please try again.")


@router.post("/analyze-rejection", response_model=dict)
async def analyze_rejection(
    body: dict,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    orchestrator=Depends(get_orchestrator),
):
    """Run AI analysis on a claim rejection."""
    claim_id = body.get("claim_id")
    session_id = body.get("session_id")

    claim = None
    if claim_id:
        claim = db.query(Claim).filter(Claim.id == claim_id, Claim.user_id == current_user.id).first()

    query = "Analyze this claim rejection. Explain the reasons, reference relevant policy clauses, identify missing documents, assess appeal chances, and provide recommended next steps."
    if claim:
        query += f" Claim: {claim.title}. Description: {claim.description}."

    try:
        response_text, _, _ = orchestrator.process_query(
            query=query,
            session_id=session_id,
            language=body.get("language", "en"),
        )
        return {
            "success": True,
            "summary": response_text,
            "rejection_reasons": ["See AI analysis above"],
            "referenced_clauses": [],
            "missing_documents": [],
            "risk_analysis": response_text,
            "appeal_suggestions": ["Review the AI analysis for appeal guidance"],
            "recommended_next_steps": ["Consult with your insurer", "Gather missing documents", "File an appeal if eligible"],
        }
    except Exception as exc:
        logger.error("Rejection analysis failed: %s", exc)
        raise HTTPException(status_code=502, detail="AI analysis failed. Please try again.")
