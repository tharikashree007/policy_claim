"""
models/reminder.py

Dataclass representing a deadline reminder.
"""
from dataclasses import dataclass, field
from typing import Optional
from datetime import datetime
from enum import Enum


class ReminderType(str, Enum):
    POLICY_EXPIRY = "Policy Expiry"
    CLAIM_SUBMISSION = "Claim Submission Deadline"
    MISSING_DOCUMENT = "Missing Document Deadline"
    SURVEY_DATE = "Survey Date"
    APPEAL_DEADLINE = "Appeal Deadline"
    COURT_HEARING = "Court Hearing Date"
    OTHER = "Other"


class ReminderState(str, Enum):
    UPCOMING = "Upcoming"
    TODAY = "Today"
    OVERDUE = "Overdue"
    COMPLETED = "Completed"


@dataclass
class Reminder:
    """A single deadline reminder entry."""

    reminder_id: str
    reminder_type: str
    title: str
    due_date: str                          # ISO date string YYYY-MM-DD
    state: str = ReminderState.UPCOMING
    description: Optional[str] = None
    claim_id: Optional[str] = None
    created_at: str = field(default_factory=lambda: datetime.now().isoformat())

    def compute_state(self) -> str:
        """Recompute state based on today's date."""
        try:
            due = datetime.fromisoformat(self.due_date).date()
            today = datetime.now().date()
            if self.state == ReminderState.COMPLETED:
                return ReminderState.COMPLETED
            if due < today:
                return ReminderState.OVERDUE
            if due == today:
                return ReminderState.TODAY
            return ReminderState.UPCOMING
        except Exception:
            return self.state

    def to_dict(self) -> dict:
        return {
            "reminder_id": self.reminder_id,
            "reminder_type": self.reminder_type,
            "title": self.title,
            "due_date": self.due_date,
            "state": self.state,
            "description": self.description,
            "claim_id": self.claim_id,
            "created_at": self.created_at,
        }

    @classmethod
    def from_dict(cls, data: dict) -> "Reminder":
        return cls(**{k: v for k, v in data.items() if k in cls.__dataclass_fields__})
