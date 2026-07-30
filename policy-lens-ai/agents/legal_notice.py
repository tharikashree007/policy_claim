"""
agents/legal_notice.py

LegalNoticeAgent — analyses court notices, arbitration notices,
and legal communications related to insurance.
"""
import logging
from typing import Optional

from langchain_core.messages import SystemMessage, HumanMessage

from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState

logger = logging.getLogger(__name__)

_DISCLAIMER_EN = (
    "\n\n---\n"
    "⚠️ IMPORTANT: This summary is AI-generated and should not be considered legal advice. "
    "Please consult a qualified lawyer before taking any action."
)

_DISCLAIMER_TA = (
    "\n\n---\n"
    "⚠️ முக்கியம்: இந்த சுருக்கம் AI-ஆல் உருவாக்கப்பட்டது மற்றும் சட்ட ஆலோசனையாக கருதப்படக்கூடாது. "
    "எந்த நடவடிக்கையும் எடுப்பதற்கு முன் தகுதிவாய்ந்த வழக்கறிஞரை அணுகவும்."
)


class LegalNoticeAgent(BaseAgent):
    """
    Analyses legal notices and court communications.

    Reuses the existing PDF ingestion pipeline for text extraction.
    Generates structured summaries with key dates, parties, and actions.
    Always appends a legal disclaimer.
    """

    PERSONA_EN = (
        "You are a legal document analyst specialising in insurance-related legal notices. "
        "Your job is to summarise legal notices in plain language, extract key dates and deadlines, "
        "identify parties involved, and recommend next steps.\n\n"
        "MANDATORY RULES:\n"
        "- Always use plain, non-technical language in your summary.\n"
        "- Never provide legal advice — only factual summaries.\n"
        "- Always highlight deadlines prominently.\n"
        "- Assess risk level as Low, Medium, or High.\n"
        "- Base your analysis only on the provided notice text."
    )

    PERSONA_TA = (
        "நீங்கள் காப்பீட்டு சட்ட அறிவிப்புகளில் நிபுணத்துவம் பெற்ற சட்ட ஆவண பகுப்பாய்வாளர். "
        "சட்ட அறிவிப்புகளை எளிய தமிழில் சுருக்கமாக விளக்கவும், முக்கிய தேதிகள் மற்றும் "
        "காலக்கெடுவை கண்டறியவும், சம்பந்தப்பட்ட தரப்பினரை அடையாளம் காணவும்.\n\n"
        "கட்டாய விதிகள்:\n"
        "- எளிய தமிழில் சுருக்கம் தரவும்.\n"
        "- சட்ட ஆலோசனை வழங்காதீர்கள் — உண்மை சுருக்கம் மட்டும்.\n"
        "- காலக்கெடுவை தெளிவாக குறிப்பிடவும்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient) -> None:
        super().__init__("legal_notice")
        self.llm = llm_client

    def run(
        self,
        query: str,
        context_chunks: list,
        conversation_state: Optional[ConversationState] = None,
        shared_state: Optional[SharedState] = None,
        language: str = "en",
    ) -> str:
        """
        Analyse a legal notice.

        Notice text comes from:
        1. SharedState.legal_notice_text (pre-loaded from PDF)
        2. The user's query (if they pasted the notice)
        3. RAG context chunks
        """
        notice_text = ""
        if shared_state and shared_state.legal_notice_text:
            notice_text = shared_state.legal_notice_text
        elif len(query) > 200:
            notice_text = query
        else:
            notice_text = query

        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        disclaimer = _DISCLAIMER_EN if language == "en" else _DISCLAIMER_TA

        if language == "en":
            user_prompt = (
                f"Legal Notice Text:\n{notice_text}\n\n"
                "Analyse this legal notice and provide:\n\n"
                "## Simple Summary\n"
                "Plain-language explanation of what this notice means.\n\n"
                "## Important Dates & Deadlines\n"
                "List all dates and deadlines mentioned.\n\n"
                "## Key Parties\n"
                "List all parties named in the notice.\n\n"
                "## Required Actions\n"
                "What the recipient must do and by when.\n\n"
                "## Legal References\n"
                "Any laws, sections, or regulations cited.\n\n"
                "## Risk Level\n"
                "Assess as Low / Medium / High with brief explanation.\n\n"
                "## Recommended Next Steps\n"
                "Practical steps the recipient should take immediately."
            )
        else:
            user_prompt = (
                f"சட்ட அறிவிப்பு உரை:\n{notice_text}\n\n"
                "இந்த சட்ட அறிவிப்பை பகுப்பாய்வு செய்து தமிழில் வழங்கவும்:\n\n"
                "## எளிய சுருக்கம்\n"
                "## முக்கிய தேதிகள் மற்றும் காலக்கெடு\n"
                "## முக்கிய தரப்பினர்\n"
                "## தேவையான நடவடிக்கைகள்\n"
                "## சட்ட குறிப்புகள்\n"
                "## அபாய நிலை (குறைவு / நடுத்தரம் / அதிகம்)\n"
                "## பரிந்துரைக்கப்பட்ட அடுத்த படிகள்"
            )

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=user_prompt),
        ]

        response = self.llm.invoke(messages)
        response_with_disclaimer = response + disclaimer

        if shared_state:
            shared_state.legal_notice_summary = response_with_disclaimer
            shared_state.agent_outputs["legal_notice"] = response_with_disclaimer

        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response_with_disclaimer, "legal_notice")
            conversation_state.record_agent_call("legal_notice")

        return response_with_disclaimer
