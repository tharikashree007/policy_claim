"""
agents/rejection_analysis.py

ClaimRejectionAnalysisAgent — analyses claim rejection letters,
compares them against the uploaded policy via RAG, and suggests next steps.
"""
import logging
from typing import Optional

from langchain_core.messages import SystemMessage, HumanMessage

from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState

logger = logging.getLogger(__name__)


class ClaimRejectionAnalysisAgent(BaseAgent):
    """
    Analyses claim rejection letters and compares them against policy clauses.

    Workflow:
    1. Receive rejection letter text (from SharedState or query).
    2. Retrieve relevant policy clauses via RAG (already done by Orchestrator).
    3. Identify rejection reasons, referenced clauses, inconsistencies.
    4. Suggest next steps and appeal possibility.
    5. Return structured analysis report.
    """

    PERSONA_EN = (
        "You are an insurance claim rejection analyst. "
        "Your job is to analyse rejection letters, identify the exact reasons for rejection, "
        "compare them against the policy clauses, detect any inconsistencies, "
        "and suggest actionable next steps including whether an appeal is viable.\n\n"
        "MANDATORY RULES:\n"
        "- Base your analysis strictly on the rejection text and policy excerpts provided.\n"
        "- Never fabricate policy clauses or rejection reasons.\n"
        "- Always include a confidence score (0-100%) for the appeal recommendation.\n"
        "- Structure your response with clear sections."
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு கோரிக்கை நிராகரிப்பு பகுப்பாய்வாளர். "
        "நிராகரிப்பு கடிதங்களை பகுப்பாய்வு செய்து, நிராகரிப்பு காரணங்களை கண்டறிந்து, "
        "பாலிசி விதிமுறைகளுடன் ஒப்பிட்டு, முரண்பாடுகளை கண்டறிந்து, "
        "மேல்முறையீடு சாத்தியமா என்று பரிந்துரைக்கவும்.\n\n"
        "கட்டாய விதிகள்:\n"
        "- வழங்கப்பட்ட நிராகரிப்பு உரை மற்றும் பாலிசி பகுதிகளை மட்டும் பயன்படுத்தவும்.\n"
        "- பாலிசி விதிமுறைகளை கட்டுக்கதை சொல்லாதீர்கள்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient) -> None:
        super().__init__("rejection_analysis")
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
        Analyse a claim rejection.

        The rejection letter text comes from:
        1. SharedState.rejection_letter_text (if pre-loaded)
        2. The user's query itself (if they pasted the rejection text)
        3. RAG context chunks (if the rejection was ingested as a PDF)
        """
        rejection_text = ""
        if shared_state and shared_state.rejection_letter_text:
            rejection_text = shared_state.rejection_letter_text
        elif len(query) > 200:
            # User pasted the rejection letter directly
            rejection_text = query
        else:
            rejection_text = query

        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)

        if language == "en":
            user_prompt = (
                f"Rejection Letter / Description:\n{rejection_text}\n\n"
                "Analyse this rejection and provide a structured report with these sections:\n\n"
                "## Summary\n"
                "Brief overview of the rejection.\n\n"
                "## Reason for Rejection\n"
                "List each specific reason stated.\n\n"
                "## Referenced Policy Clauses\n"
                "List any policy clauses cited in the rejection.\n\n"
                "## Missing Documents\n"
                "List any documents mentioned as missing.\n\n"
                "## Inconsistencies\n"
                "Compare rejection reasons against the policy excerpts above. "
                "Highlight any inconsistencies or incorrect clause references.\n\n"
                "## Possible Next Steps\n"
                "Actionable steps the policyholder can take.\n\n"
                "## Appeal Recommendation\n"
                "State whether an appeal is recommended and why.\n\n"
                "## Confidence Score\n"
                "Provide a confidence score (0-100%) for a successful appeal."
            )
        else:
            user_prompt = (
                f"நிராகரிப்பு கடிதம்:\n{rejection_text}\n\n"
                "இந்த நிராகரிப்பை பகுப்பாய்வு செய்து தமிழில் அறிக்கை தயாரிக்கவும்:\n\n"
                "## சுருக்கம்\n"
                "## நிராகரிப்பு காரணம்\n"
                "## குறிப்பிடப்பட்ட பாலிசி விதிமுறைகள்\n"
                "## காணாமல் போன ஆவணங்கள்\n"
                "## முரண்பாடுகள்\n"
                "## அடுத்த படிகள்\n"
                "## மேல்முறையீடு பரிந்துரை\n"
                "## நம்பிக்கை மதிப்பெண்"
            )

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=user_prompt),
        ]

        response = self.llm.invoke(messages)

        # Store in shared state
        if shared_state:
            shared_state.rejection_analysis_result = response
            shared_state.agent_outputs["rejection_analysis"] = response

        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "rejection_analysis")
            conversation_state.record_agent_call("rejection_analysis")

        return response
