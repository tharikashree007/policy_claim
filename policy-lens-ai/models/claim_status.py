"""
models/claim_status.py

Dataclass representing a tracked insurance claim.
"""
from dataclasses import dataclass, field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class ClaimStatusEnum(str, Enum):
    DRAFT = "Draft"
    SUBMITTED = "Submitted"
    UNDER_REVIEW = "Under Review"
    DOCUMENTS_REQUESTED = "Documents Requested"
    SURVEY_SCHEDULED = "Survey Scheduled"
    APPROVED = "Approved"
    REJECTED = "Rejected"
    CLOSED = "Closed"


@dataclass
class ClaimRecord:
    """Represents a single insurance claim being tracked."""

    claim_id: str
    submission_date: Optional[str] = None
    status: str = ClaimStatusEnum.DRAFT
    pending_documents: List[str] = field(default_factory=list)
    survey_date: Optional[str] = None
    expected_next_step: Optional[str] = None
    last_updated: str = field(default_factory=lambda: datetime.now().isoformat())
    notes: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "claim_id": self.claim_id,
            "submission_date": self.submission_date,
            "status": self.status,
            "pending_documents": self.pending_documents,
            "survey_date": self.survey_date,
            "expected_next_step": self.expected_next_step,
            "last_updated": self.last_updated,
            "notes": self.notes,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "ClaimRecord":
        return cls(**{k: v for k, v in data.items() if k in cls.__dataclass_fields__})
