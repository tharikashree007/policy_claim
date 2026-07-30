"""
tracking/reminders.py

Service layer for managing deadline reminders.
All data lives in SharedState — no external persistence needed.
"""
import uuid
import logging
from typing import List, Optional, Dict
from datetime import datetime

from models.reminder import Reminder, ReminderState, ReminderType

logger = logging.getLogger(__name__)


class ReminderService:
    """Manages a collection of deadline reminders for a session."""

    def __init__(self) -> None:
        self._reminders: Dict[str, Reminder] = {}

    # ── Public API ────────────────────────────────────────────────────────────

    def add_reminder(
        self,
        title: str,
        due_date: str,
        reminder_type: str = ReminderType.OTHER,
        description: Optional[str] = None,
        claim_id: Optional[str] = None,
    ) -> Reminder:
        """Add a new reminder. due_date must be YYYY-MM-DD."""
        rid = f"REM-{uuid.uuid4().hex[:8].upper()}"
        reminder = Reminder(
            reminder_id=rid,
            reminder_type=reminder_type,
            title=title,
            due_date=due_date,
            description=description,
            claim_id=claim_id,
        )
        reminder.state = reminder.compute_state()
        self._reminders[rid] = reminder
        logger.info("Added reminder %s: %s on %s", rid, title, due_date)
        return reminder

    def update_reminder(
        self,
        reminder_id: str,
        title: Optional[str] = None,
        due_date: Optional[str] = None,
        description: Optional[str] = None,
    ) -> Optional[Reminder]:
        """Update an existing reminder."""
        r = self._reminders.get(reminder_id)
        if not r:
            logger.warning("update_reminder: %s not found", reminder_id)
            return None
        if title:
            r.title = title
        if due_date:
            r.due_date = due_date
        if description:
            r.description = description
        r.state = r.compute_state()
        return r

    def mark_completed(self, reminder_id: str) -> bool:
        """Mark a reminder as completed."""
        r = self._reminders.get(reminder_id)
        if not r:
            return False
        r.state = ReminderState.COMPLETED
        logger.info("Reminder %s marked completed", reminder_id)
        return True

    def get_upcoming(self) -> List[Reminder]:
        """Return all non-completed reminders sorted by due date."""
        self._refresh_states()
        active = [
            r for r in self._reminders.values()
            if r.state != ReminderState.COMPLETED
        ]
        return sorted(active, key=lambda r: r.due_date)

    def get_overdue(self) -> List[Reminder]:
        self._refresh_states()
        return [r for r in self._reminders.values() if r.state == ReminderState.OVERDUE]

    def get_all(self) -> List[Reminder]:
        self._refresh_states()
        return sorted(self._reminders.values(), key=lambda r: r.due_date)

    def summary_text(self, language: str = "en") -> str:
        """Return a formatted summary of all reminders."""
        self._refresh_states()
        reminders = self.get_all()
        if not reminders:
            return (
                "No reminders set." if language == "en"
                else "எந்த நினைவூட்டல்களும் அமைக்கப்படவில்லை."
            )
        lines = []
        for r in reminders:
            icon = {"Upcoming": "🔔", "Today": "⚠️", "Overdue": "🚨", "Completed": "✅"}.get(r.state, "📌")
            lines.append(f"{icon} [{r.state}] {r.title} — {r.due_date}")
            if r.description:
                lines.append(f"   {r.description}")
        return "\n".join(lines)

    # ── Internal ──────────────────────────────────────────────────────────────

    def _refresh_states(self) -> None:
        for r in self._reminders.values():
            if r.state != ReminderState.COMPLETED:
                r.state = r.compute_state()

    def to_dict(self) -> dict:
        return {rid: r.to_dict() for rid, r in self._reminders.items()}

    def load_from_dict(self, data: dict) -> None:
        self._reminders = {rid: Reminder.from_dict(v) for rid, v in data.items()}
