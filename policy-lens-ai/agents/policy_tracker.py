"""
agents/policy_tracker.py

PolicyTrackerAgent — extracts policy metadata from ingested PDF text
and answers metadata questions without calling the LLM when possible.
"""
import logging
import re
from typing import Optional

from langchain_core.messages import SystemMessage, HumanMessage

from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from models.policy_metadata import PolicyMetadata

logger = logging.getLogger(__name__)

# Simple regex patterns for fast extraction (LLM fallback used when these fail)
_PATTERNS = {
    "policy_number":      r"(?:policy\s*(?:no|number|#)[:\s.]*)([\w\-/]+)",
    "policy_holder_name": r"(?:insured|policy\s*holder|name)[:\s]+([\w\s]+?)(?:\n|,|\.)",
    "insurance_company":  r"(?:insurer|insurance\s*company|issued\s*by)[:\s]+([\w\s&.]+?)(?:\n|,|\.)",
    "premium":            r"(?:premium|annual\s*premium)[:\s₹Rs.]*([0-9,]+(?:\.\d{1,2})?)",
    "coverage_amount":    r"(?:sum\s*insured|coverage\s*amount|idv)[:\s₹Rs.]*([0-9,]+(?:\.\d{1,2})?)",
    "start_date":         r"(?:policy\s*start|commencement|from)[:\s]*([\d]{1,2}[\/\-][\d]{1,2}[\/\-][\d]{2,4})",
    "expiry_date":        r"(?:policy\s*expiry|expiry\s*date|valid\s*till|to)[:\s]*([\d]{1,2}[\/\-][\d]{1,2}[\/\-][\d]{2,4})",
    "nominee":            r"(?:nominee)[:\s]+([\w\s]+?)(?:\n|,|\.)",
}


class PolicyTrackerAgent(BaseAgent):
    """
    Extracts and serves insurance policy metadata.

    Two modes of operation:
    1. extract_metadata(text) — called during PDF ingestion to populate SharedState.
    2. run(query, ...) — answers user questions about policy metadata,
       using cached SharedState values before falling back to the LLM.
    """

    PERSONA_EN = (
        "You are an insurance policy metadata specialist. "
        "Extract structured information from policy documents accurately. "
        "Only report values that are explicitly present in the text. "
        "Never fabricate policy numbers, dates, or amounts."
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு பாலிசி தகவல் நிபுணர். "
        "பாலிசி ஆவணத்திலிருந்து தகவல்களை துல்லியமாக பிரித்தெடுக்கவும். "
        "ஆவணத்தில் இல்லாத எந்த தகவலையும் கூறாதீர்கள்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient) -> None:
        super().__init__("policy_tracker")
        self.llm = llm_client

    # ── Ingestion-time extraction ─────────────────────────────────────────────

    def extract_metadata(self, full_text: str) -> PolicyMetadata:
        """
        Extract policy metadata from raw PDF text.

        First attempts fast regex extraction; uses LLM for any fields
        that regex could not find.

        Args:
            full_text: Combined text of all PDF pages.

        Returns:
            Populated PolicyMetadata instance.
        """
        meta = PolicyMetadata()
        text_lower = full_text.lower()

        # --- Regex pass ---
        for field_name, pattern in _PATTERNS.items():
            match = re.search(pattern, text_lower, re.IGNORECASE)
            if match:
                value = match.group(1).strip().title()
                setattr(meta, field_name, value)

        # --- LLM pass for any missing fields ---
        missing = [f for f, v in meta.to_dict().items() if v is None]
        if missing:
            meta = self._llm_extract(full_text, meta, missing)

        logger.info("PolicyTrackerAgent: extracted metadata fields: %s",
                    [f for f, v in meta.to_dict().items() if v])
        return meta

    def _llm_extract(
        self, text: str, meta: PolicyMetadata, missing_fields: list
    ) -> PolicyMetadata:
        """Use LLM to fill in fields that regex could not find."""
        fields_str = ", ".join(missing_fields)
        prompt = [
            SystemMessage(content=self.PERSONA_EN),
            HumanMessage(content=(
                f"Extract the following fields from this insurance policy text: {fields_str}\n\n"
                "Return ONLY a JSON object with these exact keys. "
                "Use null for any field not found.\n\n"
                f"Policy text (first 3000 chars):\n{text[:3000]}"
            )),
        ]
        try:
            response = self.llm.invoke(prompt)
            import json
            # Extract JSON from response
            json_match = re.search(r"\{.*\}", response, re.DOTALL)
            if json_match:
                data = json.loads(json_match.group())
                for field_name, value in data.items():
                    if value and hasattr(meta, field_name):
                        setattr(meta, field_name, str(value))
        except Exception as e:
            logger.warning("PolicyTrackerAgent LLM extraction failed: %s", e)
        return meta

    # ── Query-time answering ──────────────────────────────────────────────────

    def run(
        self,
        query: str,
        context_chunks: list,
        conversation_state: Optional[ConversationState] = None,
        shared_state: Optional[SharedState] = None,
        language: str = "en",
    ) -> str:
        """
        Answer policy metadata questions.

        Checks SharedState first (no LLM call needed for simple lookups).
        Falls back to LLM with RAG context for complex questions.
        """
        # Try to answer from cached metadata first
        if shared_state and shared_state.extracted_policy_metadata:
            cached = self._answer_from_cache(
                query, shared_state.extracted_policy_metadata, language
            )
            if cached:
                self._update_states(query, cached, conversation_state, shared_state)
                return cached

        # LLM fallback with RAG context
        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=(
                f"Question: {query}\n\n"
                "Answer using only the policy information above. "
                "If the information is not available, say so clearly."
                if language == "en" else
                f"கேள்வி: {query}\n\n"
                "மேலே உள்ள பாலிசி தகவல்களை மட்டும் பயன்படுத்தி பதில் அளிக்கவும்."
            )),
        ]
        response = self.llm.invoke(messages)
        self._update_states(query, response, conversation_state, shared_state)
        return response

    def _answer_from_cache(
        self, query: str, meta: PolicyMetadata, language: str
    ) -> Optional[str]:
        """Return a direct answer from cached metadata if the query matches."""
        q = query.lower()
        field_map = {
            ("policy number", "policy no"): (
                meta.policy_number,
                f"Your policy number is: **{meta.policy_number}**",
                f"உங்கள் பாலிசி எண்: **{meta.policy_number}**",
            ),
            ("expir", "valid till", "expire"): (
                meta.expiry_date,
                f"Your policy expires on: **{meta.expiry_date}**",
                f"உங்கள் பாலிசி காலாவதி தேதி: **{meta.expiry_date}**",
            ),
            ("premium",): (
                meta.premium,
                f"Your policy premium is: **₹{meta.premium}**",
                f"உங்கள் காப்பீட்டு கட்டணம்: **₹{meta.premium}**",
            ),
            ("sum insured", "coverage amount", "idv", "insured amount"): (
                meta.coverage_amount,
                f"Your sum insured / coverage amount is: **₹{meta.coverage_amount}**",
                f"உங்கள் காப்பீட்டு தொகை: **₹{meta.coverage_amount}**",
            ),
            ("insurance company", "insurer", "issued by"): (
                meta.insurance_company,
                f"Your policy is issued by: **{meta.insurance_company}**",
                f"உங்கள் பாலிசி வழங்கியவர்: **{meta.insurance_company}**",
            ),
            ("policy holder", "insured name", "my name"): (
                meta.policy_holder_name,
                f"Policy holder name: **{meta.policy_holder_name}**",
                f"பாலிசி வைத்திருப்பவர் பெயர்: **{meta.policy_holder_name}**",
            ),
            ("start date", "commencement", "policy start"): (
                meta.start_date,
                f"Your policy started on: **{meta.start_date}**",
                f"உங்கள் பாலிசி தொடங்கிய தேதி: **{meta.start_date}**",
            ),
            ("nominee",): (
                meta.nominee,
                f"Your nominee is: **{meta.nominee}**",
                f"உங்கள் நாமினி: **{meta.nominee}**",
            ),
            ("policy type", "what policy", "type of policy"): (
                meta.policy_type,
                f"Your policy type is: **{meta.policy_type}**",
                f"உங்கள் பாலிசி வகை: **{meta.policy_type}**",
            ),
        }

        for keywords, (value, en_answer, ta_answer) in field_map.items():
            if any(kw in q for kw in keywords):
                if value:
                    return en_answer if language == "en" else ta_answer
                else:
                    return (
                        "This information was not found in your policy document."
                        if language == "en"
                        else "இந்த தகவல் உங்கள் பாலிசி ஆவணத்தில் கிடைக்கவில்லை."
                    )
        return None

    def _update_states(
        self,
        query: str,
        response: str,
        conversation_state: Optional[ConversationState],
        shared_state: Optional[SharedState],
    ) -> None:
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "policy_tracker")
            conversation_state.record_agent_call("policy_tracker")
        if shared_state:
            shared_state.agent_outputs["policy_tracker"] = response
