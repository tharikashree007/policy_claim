"""
Unit and integration tests for PolicyTrackerAgent and PolicyMetadata.
"""
import pytest
from unittest.mock import MagicMock

from agents.policy_tracker import PolicyTrackerAgent
from models.policy_metadata import PolicyMetadata
from state.shared_state import SharedState


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_agent(llm_response: str = "{}") -> PolicyTrackerAgent:
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response
    return PolicyTrackerAgent(llm_client=mock_llm)


def _make_shared_state(meta: PolicyMetadata = None) -> SharedState:
    state = SharedState(session_id="test-session")
    state.extracted_policy_metadata = meta
    return state


# ---------------------------------------------------------------------------
# PolicyMetadata model tests
# ---------------------------------------------------------------------------

class TestPolicyMetadata:

    def test_is_empty_when_no_fields(self):
        assert PolicyMetadata().is_empty()

    def test_is_not_empty_when_field_set(self):
        meta = PolicyMetadata(policy_number="POL-001")
        assert not meta.is_empty()

    def test_to_dict_returns_all_keys(self):
        meta = PolicyMetadata(policy_number="POL-001", premium="5000")
        d = meta.to_dict()
        assert "policy_number" in d
        assert "premium" in d
        assert d["policy_number"] == "POL-001"

    def test_from_dict_roundtrip(self):
        meta = PolicyMetadata(policy_number="POL-123", expiry_date="2025-12-31")
        restored = PolicyMetadata.from_dict(meta.to_dict())
        assert restored.policy_number == "POL-123"
        assert restored.expiry_date == "2025-12-31"


# ---------------------------------------------------------------------------
# Regex extraction tests
# ---------------------------------------------------------------------------

class TestPolicyTrackerExtraction:

    def test_extracts_policy_number_via_regex(self):
        agent = _make_agent()
        text = "Policy No: POL-2024-001\nInsured: John Doe"
        meta = agent.extract_metadata(text)
        assert meta.policy_number is not None

    def test_extracts_premium_via_regex(self):
        agent = _make_agent()
        text = "Annual Premium: Rs. 12500\nSum Insured: 500000"
        meta = agent.extract_metadata(text)
        assert meta.premium is not None

    def test_extracts_expiry_date_via_regex(self):
        agent = _make_agent()
        text = "Policy Expiry: 31/12/2025\nPolicy Start: 01/01/2024"
        meta = agent.extract_metadata(text)
        assert meta.expiry_date is not None

    def test_llm_called_for_missing_fields(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = '{"policy_number": "LLM-999"}'
        agent = PolicyTrackerAgent(llm_client=mock_llm)
        # Text with no regex-matchable fields
        agent.extract_metadata("This is a generic insurance document.")
        assert mock_llm.invoke.called


# ---------------------------------------------------------------------------
# Cache-based answering tests
# ---------------------------------------------------------------------------

class TestPolicyTrackerCacheAnswering:

    def _meta(self) -> PolicyMetadata:
        return PolicyMetadata(
            policy_number="POL-001",
            expiry_date="2025-12-31",
            premium="12500",
            coverage_amount="500000",
            insurance_company="Star Health",
            policy_holder_name="John Doe",
            start_date="2024-01-01",
            nominee="Jane Doe",
            policy_type="Comprehensive",
        )

    @pytest.mark.parametrize("query,expected_fragment", [
        ("What is my policy number?", "POL-001"),
        ("When does my policy expire?", "2025-12-31"),
        ("How much is my premium?", "12500"),
        ("What is my sum insured?", "500000"),
        ("Which insurance company issued my policy?", "Star Health"),
        ("What is my policy type?", "Comprehensive"),
    ])
    def test_answers_from_cache(self, query, expected_fragment):
        agent = _make_agent()
        state = _make_shared_state(self._meta())
        response = agent.run(query=query, context_chunks=[], shared_state=state)
        assert expected_fragment in response

    def test_missing_field_returns_not_found_message(self):
        agent = _make_agent()
        meta = PolicyMetadata()  # all None
        state = _make_shared_state(meta)
        response = agent.run(query="What is my policy number?", context_chunks=[], shared_state=state)
        assert "not found" in response.lower() or "not available" in response.lower() or "information" in response.lower()

    def test_llm_fallback_when_no_metadata(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "Your policy number is POL-999."
        agent = PolicyTrackerAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")  # no metadata
        response = agent.run(query="What is my policy number?", context_chunks=["some chunk"], shared_state=state)
        assert mock_llm.invoke.called
        assert isinstance(response, str)

    def test_tamil_response_for_policy_number(self):
        agent = _make_agent()
        state = _make_shared_state(self._meta())
        response = agent.run(query="What is my policy number?", context_chunks=[], shared_state=state, language="ta")
        assert "POL-001" in response

    def test_updates_shared_state_agent_outputs(self):
        agent = _make_agent()
        state = _make_shared_state(self._meta())
        agent.run(query="What is my policy number?", context_chunks=[], shared_state=state)
        assert "policy_tracker" in state.agent_outputs
