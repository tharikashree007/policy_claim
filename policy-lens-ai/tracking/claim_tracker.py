"""
tracking/claim_tracker.py

Service layer for managing claim records.
Stores all claim data inside SharedState — no external DB required.
"""
import uuid
import logging
from typing import Optional, List, Dict
from datetime import datetime

from models.claim_status import ClaimRecord, ClaimStatusEnum

logger = logging.getLogger(__name__)

# Status → expected next step mapping
_NEXT_STEP: Dict[str, str] = {
    ClaimStatusEnum.DRAFT: "Submit the claim with all required documents.",
    ClaimStatusEnum.SUBMITTED: "Wait for the insurer to acknowledge receipt.",
    ClaimStatusEnum.UNDER_REVIEW: "Insurer is reviewing your claim. Await their response.",
    ClaimStatusEnum.DOCUMENTS_REQUESTED: "Upload the requested documents to proceed.",
    ClaimStatusEnum.SURVEY_SCHEDULED: "Attend the vehicle/property survey on the scheduled date.",
    ClaimStatusEnum.APPROVED: "Await settlement payment from the insurer.",
    ClaimStatusEnum.REJECTED: "Review rejection reason. Consider filing an appeal.",
    ClaimStatusEnum.CLOSED: "Claim process is complete.",
}


class ClaimTracker:
    """
    Manages the lifecycle of insurance claims for a session.

    All state is stored in a dict keyed by claim_id so multiple
    claims per session are supported.
    """

    def __init__(self) -> None:
        self._claims: Dict[str, ClaimRecord] = {}

    # ── Public API ────────────────────────────────────────────────────────────

    def create_claim(self, claim_id: Optional[str] = None) -> ClaimRecord:
        """Create a new claim record in DRAFT state."""
        cid = claim_id or f"CLM-{uuid.uuid4().hex[:8].upper()}"
        record = ClaimRecord(
            claim_id=cid,
            submission_date=datetime.now().strftime("%Y-%m-%d"),
            status=ClaimStatusEnum.DRAFT,
            expected_next_step=_NEXT_STEP[ClaimStatusEnum.DRAFT],
        )
        self._claims[cid] = record
        logger.info("Created claim %s", cid)
        return record

    def update_claim(
        self,
        claim_id: str,
        status: Optional[str] = None,
        pending_documents: Optional[List[str]] = None,
        survey_date: Optional[str] = None,
        notes: Optional[str] = None,
    ) -> Optional[ClaimRecord]:
        """Update fields on an existing claim."""
        record = self._claims.get(claim_id)
        if not record:
            logger.warning("update_claim: claim %s not found", claim_id)
            return None
        if status:
            record.status = status
            record.expected_next_step = _NEXT_STEP.get(status, "Contact your insurer.")
        if pending_documents is not None:
            record.pending_documents = pending_documents
        if survey_date:
            record.survey_date = survey_date
        if notes:
            record.notes = notes
        record.last_updated = datetime.now().isoformat()
        logger.info("Updated claim %s → status=%s", claim_id, record.status)
        return record

    def get_claim_status(self, claim_id: str) -> Optional[ClaimRecord]:
        """Retrieve a claim record by ID."""
        return self._claims.get(claim_id)

    def get_latest_claim(self) -> Optional[ClaimRecord]:
        """Return the most recently updated claim."""
        if not self._claims:
            return None
        return max(self._claims.values(), key=lambda r: r.last_updated)

    def track_progress(self, claim_id: str) -> str:
        """Return a human-readable progress summary for a claim."""
        record = self._claims.get(claim_id)
        if not record:
            return f"No claim found with ID: {claim_id}"

        all_statuses = list(ClaimStatusEnum)
        terminal = {ClaimStatusEnum.APPROVED, ClaimStatusEnum.REJECTED, ClaimStatusEnum.CLOSED}
        active = [s for s in all_statuses if s not in terminal]

        try:
            current_idx = active.index(record.status) + 1
            total = len(active)
            progress = f"Step {current_idx} of {total}"
        except ValueError:
            progress = record.status

        lines = [
            f"Claim ID    : {record.claim_id}",
            f"Status      : {record.status}",
            f"Progress    : {progress}",
            f"Next Step   : {record.expected_next_step or 'N/A'}",
            f"Last Updated: {record.last_updated[:10]}",
        ]
        if record.pending_documents:
            lines.append(f"Pending Docs: {', '.join(record.pending_documents)}")
        if record.survey_date:
            lines.append(f"Survey Date : {record.survey_date}")
        return "\n".join(lines)

    def all_claims(self) -> List[ClaimRecord]:
        return list(self._claims.values())

    def to_dict(self) -> dict:
        return {cid: r.to_dict() for cid, r in self._claims.items()}

    def load_from_dict(self, data: dict) -> None:
        self._claims = {cid: ClaimRecord.from_dict(v) for cid, v in data.items()}
