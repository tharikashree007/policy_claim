"""
Unit and integration tests for ReminderAgent, ReminderService, and Reminder model.
"""
import pytest
from unittest.mock import MagicMock
from datetime import datetime, timedelta

from agents.reminder_agent import ReminderAgent
from tracking.reminders import ReminderService
from models.reminder import Reminder, ReminderType, ReminderState
from models.policy_metadata import PolicyMetadata
from state.shared_state import SharedState


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_agent(llm_response: str = "No reminders.") -> ReminderAgent:
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response
    return ReminderAgent(llm_client=mock_llm)


def _future_date(days: int = 30) -> str:
    return (datetime.now() + timedelta(days=days)).strftime("%Y-%m-%d")


def _past_date(days: int = 5) -> str:
    return (datetime.now() - timedelta(days=days)).strftime("%Y-%m-%d")


def _today() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def _make_state_with_service() -> SharedState:
    state = SharedState(session_id="test-session")
    svc = ReminderService()
    svc.add_reminder("Policy Expiry", _future_date(30), ReminderType.POLICY_EXPIRY)
    svc.add_reminder("Submit Documents", _future_date(5), ReminderType.MISSING_DOCUMENT)
    state.reminder_service = svc
    return state


# ---------------------------------------------------------------------------
# Reminder model tests
# ---------------------------------------------------------------------------

class TestReminderModel:

    def test_compute_state_upcoming(self):
        r = Reminder(reminder_id="R1", reminder_type=ReminderType.OTHER,
                     title="Test", due_date=_future_date(10))
        assert r.compute_state() == ReminderState.UPCOMING

    def test_compute_state_today(self):
        r = Reminder(reminder_id="R1", reminder_type=ReminderType.OTHER,
                     title="Test", due_date=_today())
        assert r.compute_state() == ReminderState.TODAY

    def test_compute_state_overdue(self):
        r = Reminder(reminder_id="R1", reminder_type=ReminderType.OTHER,
                     title="Test", due_date=_past_date(3))
        assert r.compute_state() == ReminderState.OVERDUE

    def test_compute_state_completed_stays_completed(self):
        r = Reminder(reminder_id="R1", reminder_type=ReminderType.OTHER,
                     title="Test", due_date=_past_date(3), state=ReminderState.COMPLETED)
        assert r.compute_state() == ReminderState.COMPLETED

    def test_to_dict_roundtrip(self):
        r = Reminder(reminder_id="R1", reminder_type=ReminderType.POLICY_EXPIRY,
                     title="Expiry", due_date=_future_date(30))
        restored = Reminder.from_dict(r.to_dict())
        assert restored.reminder_id == "R1"
        assert restored.title == "Expiry"


# ---------------------------------------------------------------------------
# ReminderService tests
# ---------------------------------------------------------------------------

class TestReminderService:

    def test_add_reminder_returns_reminder(self):
        svc = ReminderService()
        r = svc.add_reminder("Test", _future_date(10))
        assert r.reminder_id.startswith("REM-")
        assert r.title == "Test"

    def test_add_reminder_sets_correct_state(self):
        svc = ReminderService()
        r = svc.add_reminder("Future", _future_date(10))
        assert r.state == ReminderState.UPCOMING

    def test_add_overdue_reminder_sets_overdue_state(self):
        svc = ReminderService()
        r = svc.add_reminder("Past", _past_date(3))
        assert r.state == ReminderState.OVERDUE

    def test_update_reminder_changes_title(self):
        svc = ReminderService()
        r = svc.add_reminder("Old Title", _future_date(10))
        updated = svc.update_reminder(r.reminder_id, title="New Title")
        assert updated.title == "New Title"

    def test_update_reminder_unknown_id_returns_none(self):
        svc = ReminderService()
        assert svc.update_reminder("UNKNOWN") is None

    def test_mark_completed(self):
        svc = ReminderService()
        r = svc.add_reminder("Test", _future_date(10))
        result = svc.mark_completed(r.reminder_id)
        assert result is True
        assert svc.get_all()[0].state == ReminderState.COMPLETED

    def test_mark_completed_unknown_returns_false(self):
        svc = ReminderService()
        assert svc.mark_completed("UNKNOWN") is False

    def test_get_upcoming_excludes_completed(self):
        svc = ReminderService()
        r1 = svc.add_reminder("Active", _future_date(10))
        r2 = svc.add_reminder("Done", _future_date(5))
        svc.mark_completed(r2.reminder_id)
        upcoming = svc.get_upcoming()
        ids = [r.reminder_id for r in upcoming]
        assert r1.reminder_id in ids
        assert r2.reminder_id not in ids

    def test_get_overdue_returns_only_overdue(self):
        svc = ReminderService()
        svc.add_reminder("Future", _future_date(10))
        svc.add_reminder("Past", _past_date(3))
        overdue = svc.get_overdue()
        assert len(overdue) == 1
        assert overdue[0].state == ReminderState.OVERDUE

    def test_get_all_sorted_by_due_date(self):
        svc = ReminderService()
        svc.add_reminder("Later", _future_date(20))
        svc.add_reminder("Sooner", _future_date(5))
        all_r = svc.get_all()
        assert all_r[0].due_date <= all_r[1].due_date

    def test_summary_text_english(self):
        svc = ReminderService()
        svc.add_reminder("Policy Expiry", _future_date(30), ReminderType.POLICY_EXPIRY)
        summary = svc.summary_text("en")
        assert "Policy Expiry" in summary

    def test_summary_text_empty(self):
        svc = ReminderService()
        summary = svc.summary_text("en")
        assert "No reminders" in summary

    def test_serialization_roundtrip(self):
        svc = ReminderService()
        svc.add_reminder("Test", _future_date(10))
        data = svc.to_dict()
        new_svc = ReminderService()
        new_svc.load_from_dict(data)
        assert len(new_svc.get_all()) == 1


# ---------------------------------------------------------------------------
# ReminderAgent tests
# ---------------------------------------------------------------------------

class TestReminderAgent:

    def test_lists_reminders_from_service(self):
        agent = _make_agent()
        state = _make_state_with_service()
        response = agent.run(query="What reminders do I have?", context_chunks=[], shared_state=state)
        assert isinstance(response, str)
        assert len(response) > 0

    def test_overdue_query_returns_overdue_items(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        svc = ReminderService()
        svc.add_reminder("Overdue Task", _past_date(3))
        state.reminder_service = svc
        response = agent.run(query="What is overdue?", context_chunks=[], shared_state=state)
        assert "Overdue Task" in response or "overdue" in response.lower()

    def test_no_overdue_message(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        svc = ReminderService()
        svc.add_reminder("Future", _future_date(10))
        state.reminder_service = svc
        response = agent.run(query="What is overdue?", context_chunks=[], shared_state=state)
        assert "no overdue" in response.lower() or "on track" in response.lower()

    def test_add_reminder_from_query(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        svc = ReminderService()
        state.reminder_service = svc
        response = agent.run(
            query=f"Add reminder for court hearing on {_future_date(15)}",
            context_chunks=[], shared_state=state
        )
        assert "reminder" in response.lower() or "set" in response.lower()

    def test_auto_populate_from_policy_metadata(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        state.reminder_service = ReminderService()
        state.extracted_policy_metadata = PolicyMetadata(expiry_date=_future_date(60))
        agent.run(query="What reminders do I have?", context_chunks=[], shared_state=state)
        titles = {r.title for r in state.reminder_service.get_all()}
        assert "Policy Expiry" in titles

    def test_llm_fallback_when_no_service(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "You have no reminders set."
        agent = ReminderAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")  # no reminder_service
        response = agent.run(query="What reminders do I have?", context_chunks=["chunk"], shared_state=state)
        assert mock_llm.invoke.called

    def test_tamil_reminder_response(self):
        agent = _make_agent()
        state = _make_state_with_service()
        response = agent.run(query="What reminders do I have?", context_chunks=[], shared_state=state, language="ta")
        assert isinstance(response, str)
        assert len(response) > 0

    def test_updates_shared_state_agent_outputs(self):
        agent = _make_agent()
        state = _make_state_with_service()
        agent.run(query="What reminders do I have?", context_chunks=[], shared_state=state)
        assert "reminder_agent" in state.agent_outputs

    def test_normalise_date_formats(self):
        assert ReminderAgent._normalise_date("31/12/2025") == "2025-12-31"
        assert ReminderAgent._normalise_date("31-12-2025") == "2025-12-31"
        assert ReminderAgent._normalise_date("2025-12-31") == "2025-12-31"
