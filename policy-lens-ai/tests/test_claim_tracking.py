"""
Unit and integration tests for ClaimTrackingAgent and ClaimTracker.
"""
import pytest
from unittest.mock import MagicMock

from agents.claim_tracking import ClaimTrackingAgent
from tracking.claim_tracker import ClaimTracker
from models.claim_status import ClaimRecord, ClaimStatusEnum
from state.shared_state import SharedState


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_agent(llm_response: str = "Claim is under review.") -> ClaimTrackingAgent:
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response
    return ClaimTrackingAgent(llm_client=mock_llm)


def _make_state_with_tracker() -> SharedState:
    state = SharedState(session_id="test-session")
    tracker = ClaimTracker()
    claim = tracker.create_claim("CLM-TEST-001")
    tracker.update_claim("CLM-TEST-001", status=ClaimStatusEnum.UNDER_REVIEW,
                         pending_documents=["Police Report", "Repair Estimate"])
    state.claim_tracker = tracker
    return state


# ---------------------------------------------------------------------------
# ClaimRecord model tests
# ---------------------------------------------------------------------------

class TestClaimRecord:

    def test_default_status_is_draft(self):
        record = ClaimRecord(claim_id="CLM-001")
        assert record.status == ClaimStatusEnum.DRAFT

    def test_to_dict_roundtrip(self):
        record = ClaimRecord(claim_id="CLM-001", status=ClaimStatusEnum.SUBMITTED,
                             pending_documents=["FIR"])
        restored = ClaimRecord.from_dict(record.to_dict())
        assert restored.claim_id == "CLM-001"
        assert restored.status == ClaimStatusEnum.SUBMITTED
        assert "FIR" in restored.pending_documents


# ---------------------------------------------------------------------------
# ClaimTracker service tests
# ---------------------------------------------------------------------------

class TestClaimTracker:

    def test_create_claim_returns_record(self):
        tracker = ClaimTracker()
        record = tracker.create_claim()
        assert record.claim_id.startswith("CLM-")
        assert record.status == ClaimStatusEnum.DRAFT

    def test_update_claim_changes_status(self):
        tracker = ClaimTracker()
        record = tracker.create_claim("CLM-001")
        updated = tracker.update_claim("CLM-001", status=ClaimStatusEnum.SUBMITTED)
        assert updated.status == ClaimStatusEnum.SUBMITTED

    def test_update_claim_sets_next_step(self):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        updated = tracker.update_claim("CLM-001", status=ClaimStatusEnum.DOCUMENTS_REQUESTED)
        assert updated.expected_next_step is not None
        assert len(updated.expected_next_step) > 0

    def test_get_claim_status_returns_record(self):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        record = tracker.get_claim_status("CLM-001")
        assert record is not None
        assert record.claim_id == "CLM-001"

    def test_get_claim_status_returns_none_for_unknown(self):
        tracker = ClaimTracker()
        assert tracker.get_claim_status("UNKNOWN") is None

    def test_get_latest_claim_returns_most_recent(self):
        import time
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        time.sleep(0.01)  # ensure different timestamps
        tracker.create_claim("CLM-002")
        tracker.update_claim("CLM-002", status=ClaimStatusEnum.SUBMITTED)
        latest = tracker.get_latest_claim()
        assert latest.claim_id == "CLM-002"

    def test_get_latest_claim_returns_none_when_empty(self):
        tracker = ClaimTracker()
        assert tracker.get_latest_claim() is None

    def test_track_progress_returns_formatted_string(self):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        tracker.update_claim("CLM-001", status=ClaimStatusEnum.UNDER_REVIEW)
        progress = tracker.track_progress("CLM-001")
        assert "CLM-001" in progress
        assert "Under Review" in progress

    def test_track_progress_unknown_claim(self):
        tracker = ClaimTracker()
        result = tracker.track_progress("UNKNOWN")
        assert "No claim found" in result

    def test_update_pending_documents(self):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        tracker.update_claim("CLM-001", pending_documents=["FIR", "Repair Bill"])
        record = tracker.get_claim_status("CLM-001")
        assert "FIR" in record.pending_documents

    def test_serialization_roundtrip(self):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        tracker.update_claim("CLM-001", status=ClaimStatusEnum.APPROVED)
        data = tracker.to_dict()
        new_tracker = ClaimTracker()
        new_tracker.load_from_dict(data)
        assert new_tracker.get_claim_status("CLM-001").status == ClaimStatusEnum.APPROVED

    @pytest.mark.parametrize("status", list(ClaimStatusEnum))
    def test_all_statuses_have_next_step(self, status):
        tracker = ClaimTracker()
        tracker.create_claim("CLM-001")
        updated = tracker.update_claim("CLM-001", status=status)
        assert updated.expected_next_step is not None


# ---------------------------------------------------------------------------
# ClaimTrackingAgent tests
# ---------------------------------------------------------------------------

class TestClaimTrackingAgent:

    def test_returns_status_from_tracker(self):
        agent = _make_agent()
        state = _make_state_with_tracker()
        response = agent.run(query="What is my claim status?", context_chunks=[], shared_state=state)
        assert isinstance(response, str)
        assert len(response) > 0

    def test_returns_pending_documents(self):
        agent = _make_agent()
        state = _make_state_with_tracker()
        response = agent.run(query="Which documents are still pending?", context_chunks=[], shared_state=state)
        assert "Police Report" in response or "Repair Estimate" in response

    def test_no_active_claim_message(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        state.claim_tracker = ClaimTracker()  # empty tracker
        response = agent.run(query="What is my claim status?", context_chunks=[], shared_state=state)
        assert "no active claim" in response.lower() or "no claim" in response.lower()

    def test_llm_fallback_when_no_tracker(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "Your claim is under review."
        agent = ClaimTrackingAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")  # no tracker
        response = agent.run(query="What is my claim status?", context_chunks=["chunk"], shared_state=state)
        assert mock_llm.invoke.called

    def test_tamil_no_claim_message(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        state.claim_tracker = ClaimTracker()
        response = agent.run(query="What is my claim status?", context_chunks=[], shared_state=state, language="ta")
        assert isinstance(response, str)
        assert len(response) > 0

    def test_updates_shared_state_agent_outputs(self):
        agent = _make_agent()
        state = _make_state_with_tracker()
        agent.run(query="What is my claim status?", context_chunks=[], shared_state=state)
        assert "claim_tracking" in state.agent_outputs
