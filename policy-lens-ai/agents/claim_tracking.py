"""
agents/claim_tracking.py

ClaimTrackingAgent — manages and reports on claim progress.
Delegates all state management to the ClaimTracker service.
"""
import logging
from typing import Optional

from langchain_core.messages import SystemMessage, HumanMessage

from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState

logger = logging.getLogger(__name__)


class ClaimTrackingAgent(BaseAgent):
    """
    Answers questions about claim status and progress.

    Uses SharedState.claim_tracker for all data operations.
    Falls back to LLM + RAG context for complex questions.
    """

    PERSONA_EN = (
        "You are an insurance claim tracking specialist. "
        "Provide clear, accurate updates on claim status and next steps. "
        "Be concise and actionable. Never fabricate claim details."
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு கோரிக்கை கண்காணிப்பு நிபுணர். "
        "கோரிக்கையின் நிலை மற்றும் அடுத்த படிகளை தெளிவாக தெரிவிக்கவும். "
        "கோரிக்கை விவரங்களை கட்டுக்கதை சொல்லாதீர்கள்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient) -> None:
        super().__init__("claim_tracking")
        self.llm = llm_client

    def run(
        self,
        query: str,
        context_chunks: list,
        conversation_state: Optional[ConversationState] = None,
        shared_state: Optional[SharedState] = None,
        language: str = "en",
    ) -> str:
        """Answer claim tracking questions using SharedState data."""

        # Try to answer from tracker first
        if shared_state and shared_state.claim_tracker:
            tracker = shared_state.claim_tracker
            q = query.lower()

            latest = tracker.get_latest_claim()
            if latest:
                # Status query
                if any(kw in q for kw in ("status", "approved", "rejected", "progress")):
                    response = tracker.track_progress(latest.claim_id)
                    if language == "ta":
                        response = self._translate_progress(response, latest, language)
                    self._update_states(query, response, conversation_state, shared_state)
                    return response

                # Pending documents
                if any(kw in q for kw in ("pending", "document", "missing")):
                    if latest.pending_documents:
                        docs = ", ".join(latest.pending_documents)
                        response = (
                            f"Pending documents for claim {latest.claim_id}:\n{docs}"
                            if language == "en"
                            else f"கோரிக்கை {latest.claim_id} க்கு நிலுவையில் உள்ள ஆவணங்கள்:\n{docs}"
                        )
                    else:
                        response = (
                            "No pending documents for your current claim."
                            if language == "en"
                            else "தற்போதைய கோரிக்கைக்கு நிலுவையில் உள்ள ஆவணங்கள் இல்லை."
                        )
                    self._update_states(query, response, conversation_state, shared_state)
                    return response

                # Steps remaining
                if any(kw in q for kw in ("steps", "how many", "left", "remaining")):
                    response = tracker.track_progress(latest.claim_id)
                    self._update_states(query, response, conversation_state, shared_state)
                    return response

            else:
                no_claim = (
                    "No active claim found. Please submit a claim first or provide your claim ID."
                    if language == "en"
                    else "செயலில் உள்ள கோரிக்கை எதுவும் இல்லை. முதலில் கோரிக்கை தாக்கல் செய்யவும்."
                )
                self._update_states(query, no_claim, conversation_state, shared_state)
                return no_claim

        # LLM fallback
        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=f"Question: {query}"),
        ]
        response = self.llm.invoke(messages)
        self._update_states(query, response, conversation_state, shared_state)
        return response

    def _translate_progress(self, progress_text: str, record, language: str) -> str:
        """Wrap progress text with Tamil label when Tamil is selected."""
        if language != "ta":
            return progress_text
        return (
            f"கோரிக்கை நிலை:\n{progress_text}\n\n"
            f"அடுத்த படி: {record.expected_next_step or 'N/A'}"
        )

    def _update_states(
        self,
        query: str,
        response: str,
        conversation_state: Optional[ConversationState],
        shared_state: Optional[SharedState],
    ) -> None:
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "claim_tracking")
            conversation_state.record_agent_call("claim_tracking")
        if shared_state:
            shared_state.agent_outputs["claim_tracking"] = response
