"""
Unit and integration tests for LegalNoticeAgent and NoticeParser.
"""
import pytest
from unittest.mock import MagicMock, patch

from agents.legal_notice import LegalNoticeAgent
from state.shared_state import SharedState


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_SAMPLE_NOTICE = (
    "IN THE COURT OF CIVIL JUDGE, CHENNAI. "
    "Case No: CS/2024/1234. "
    "Plaintiff: ABC Insurance Co. vs Defendant: John Doe. "
    "You are hereby summoned to appear before this court on 15/03/2025. "
    "Failure to appear will result in ex-parte proceedings. "
    "Under Section 80 of CPC."
)

_STRUCTURED_RESPONSE = (
    "## Simple Summary\nYou have been summoned to court by ABC Insurance.\n\n"
    "## Important Dates & Deadlines\n15/03/2025 — Court appearance required.\n\n"
    "## Key Parties\nABC Insurance Co. (Plaintiff), John Doe (Defendant)\n\n"
    "## Required Actions\nAppear in court on 15/03/2025.\n\n"
    "## Legal References\nSection 80 of CPC\n\n"
    "## Risk Level\nHigh — failure to appear results in ex-parte proceedings.\n\n"
    "## Recommended Next Steps\nConsult a lawyer immediately."
)


def _make_agent(llm_response: str = _STRUCTURED_RESPONSE) -> LegalNoticeAgent:
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response
    return LegalNoticeAgent(llm_client=mock_llm)


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

class TestLegalNoticeAgent:

    def test_returns_non_empty_response(self):
        agent = _make_agent()
        response = agent.run(query=_SAMPLE_NOTICE, context_chunks=[])
        assert isinstance(response, str)
        assert len(response) > 0

    def test_response_always_contains_disclaimer(self):
        agent = _make_agent()
        response = agent.run(query=_SAMPLE_NOTICE, context_chunks=[])
        assert "AI-generated" in response or "legal advice" in response.lower()

    def test_tamil_response_contains_tamil_disclaimer(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "சட்ட அறிவிப்பு சுருக்கம்."
        agent = LegalNoticeAgent(llm_client=mock_llm)
        response = agent.run(query=_SAMPLE_NOTICE, context_chunks=[], language="ta")
        assert "AI" in response or "சட்ட ஆலோசனை" in response

    def test_uses_notice_text_from_shared_state(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = LegalNoticeAgent(llm_client=mock_llm)
        state = SharedState(session_id="s1")
        state.legal_notice_text = _SAMPLE_NOTICE
        agent.run(query="Summarise this notice", context_chunks=[], shared_state=state)
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        assert "summoned" in combined.lower() or "court" in combined.lower()

    def test_stores_summary_in_shared_state(self):
        agent = _make_agent()
        state = SharedState(session_id="s1")
        agent.run(query=_SAMPLE_NOTICE, context_chunks=[], shared_state=state)
        assert state.legal_notice_summary is not None
        assert "legal_notice" in state.agent_outputs

    def test_updates_conversation_state(self):
        from memory.conversation_state import ConversationState
        agent = _make_agent()
        conv = ConversationState(session_id="s1")
        agent.run(query=_SAMPLE_NOTICE, context_chunks=[], conversation_state=conv)
        assert conv.agent_calls.get("legal_notice", 0) >= 1

    def test_tamil_prompt_uses_tamil_sections(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = "சுருக்கம்: நீதிமன்ற அழைப்பு."
        agent = LegalNoticeAgent(llm_client=mock_llm)
        agent.run(query=_SAMPLE_NOTICE, context_chunks=[], language="ta")
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        assert "எளிய சுருக்கம்" in combined or "சட்ட" in combined

    def test_context_chunks_included_in_prompt(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = LegalNoticeAgent(llm_client=mock_llm)
        agent.run(query="notice", context_chunks=["relevant policy clause"])
        call_args = mock_llm.invoke.call_args[0][0]
        combined = " ".join(m.content for m in call_args)
        assert "relevant policy clause" in combined

    def test_long_query_used_as_notice_text(self):
        mock_llm = MagicMock()
        mock_llm.invoke.return_value = _STRUCTURED_RESPONSE
        agent = LegalNoticeAgent(llm_client=mock_llm)
        agent.run(query=_SAMPLE_NOTICE, context_chunks=[])
        assert mock_llm.invoke.called


class TestNoticeParser:

    def test_extract_combined_calls_processor(self):
        from legal.notice_parser import NoticeParser
        parser = NoticeParser()
        with patch.object(parser._processor, "process", return_value=["Page 1 text", "Page 2 text"]):
            result = parser.extract_combined("fake.pdf")
            assert "Page 1 text" in result
            assert "Page 2 text" in result

    def test_extract_text_returns_list(self):
        from legal.notice_parser import NoticeParser
        parser = NoticeParser()
        with patch.object(parser._processor, "process", return_value=["Page 1", "Page 2"]):
            pages = parser.extract_text("fake.pdf")
            assert isinstance(pages, list)
            assert len(pages) == 2
