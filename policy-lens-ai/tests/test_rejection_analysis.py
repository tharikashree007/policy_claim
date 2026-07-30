"""
Unit and integration tests for ClaimRejectionAnalysisAgent.
"""
import pytest
from unittest.mock import MagicMock

from agents.rejection_analysis import ClaimRejectionAnalysisAgent
from state.shared_state import SharedState


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_SAMPLE_REJECTION = (
    "Dear Policyholder, We regret to inform you that your claim CLM-2024-001 "
    "has been rejected. Reason: The damage occurred due to negligence, which is "
    "excluded under Clause 7.3 of your policy. Missing documents: FIR copy, "
    "Repair estimate. Please contact us within 30 days if you wish to appeal."
)

_STRUCTURED_RESPONSE = (
    "## Summary\nClaim rejected due to negligence exclusion.\n\n"
    "## Reason for Rejection\nNegligence — excluded under Clause 7.3.\n\n"
    "## Referenced Policy Clauses\nClause 7.3\n\n"
    "## Missing Documents\nFIR copy, Repair estimate\n\n"
    "## Inconsistencies\nNone detected.\n\n"
    "## Possible Next Steps\nFile an appeal within 30 days.\n\n"
    "## Appeal Recommendation\nAppeal is recommended.\n\n"
    "## Confidence Score\n65%"
)


def _make_agent(llm_response: str = _STRUCTURED_RESPONSE) -> ClaimRejectionAnalysisAgent:
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response
    return ClaimRejectionAnalysisAgent(llm_client=mock_llm)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class TestClaimRejectionAnalysisAgent:

    def test_returns_non_empty_response(self):
        agent = _make_agent()
        response = agent.run(query=_SAMPLE_REJECTION, context_chunks=["policy clause text"])
        assert isinstance(response, str)
        assert len(response) > 0

    def test_uses_rejection_text_from_shared_state(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = ClaimRejectionAnalysisAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")
        state.rejection_letter_text = _SAMPLE_REJECTION
        agent.run(query="Analyse my rejection", context_chunks=[], shared_state=state)
        # Verify LLM was called with the rejection text
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        assert "negligence" in combined.lower() or "rejection" in combined.lower()

    def test_uses_long_query_as_rejection_text(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = ClaimRejectionAnalysisAgent(llm_client=mock_llm)
        # Query longer than 200 chars acts as rejection text
        long_query = _SAMPLE_REJECTION
        agent.run(query=long_query, context_chunks=[])
        assert mock_llm.invoke.called

    def test_stores_result_in_shared_state(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        agent.run(query=_SAMPLE_REJECTION, context_chunks=[], shared_state=state)
        assert state.rejection_analysis_result is not None
        assert "rejection_analysis" in state.agent_outputs

    def test_updates_conversation_state(self):
        from memory.conversation_state import ConversationState
        agent = _make_agent()
        conv = ConversationState(session_id="s1")
        agent.run(query=_SAMPLE_REJECTION, context_chunks=[], conversation_state=conv)
        assert conv.agent_calls.get("rejection_analysis", 0) >= 1

    def test_tamil_response_uses_tamil_prompt(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "நிராகரிப்பு பகுப்பாய்வு முடிந்தது."
        agent = ClaimRejectionAnalysisAgent(llm_client=mock_llm)
        response = agent.run(
            query="Analyse my rejection",
            context_chunks=[],
            language="ta"
        )
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        # Tamil prompt should contain Tamil section headers
        assert "சுருக்கம்" in combined or "நிராகரிப்பு" in combined

    def test_response_contains_structured_sections(self):
        agent = _make_agent(_STRUCTURED_RESPONSE)
        response = agent.run(query=_SAMPLE_REJECTION, context_chunks=["policy text"])
        assert "Summary" in response or "Reason" in response

    def test_context_chunks_included_in_prompt(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = ClaimRejectionAnalysisAgent(llm_client=mock_llm)
        agent.run(query="rejection", context_chunks=["important policy clause"])
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        assert "important policy clause" in combined
