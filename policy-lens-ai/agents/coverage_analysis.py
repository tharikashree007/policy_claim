from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from typing import Optional


class CoverageAnalysisAgent(BaseAgent):
    """
    Analyses what a policy covers and what it excludes.

    Every response must contain two clearly labelled sections:
    - "What Is Covered" — items labelled COVERED
    - "What Is Not Covered" — items labelled NOT COVERED

    Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 8.5
    """

    PERSONA_EN = (
        "You are an insurance coverage analyst. "
        "Your job is to clearly identify what is covered and what is excluded "
        "under the policy. Be precise. Label every item as COVERED or NOT COVERED. "
        "Always include conditions and sub-limits if they appear in the policy excerpts.\n\n"
        "MANDATORY RULES:\n"
        "- NEVER fabricate policy clauses not present in the retrieved excerpts\n"
        "- NEVER assume facts about the user's incident beyond what they stated\n"
        "- If a coverage item is not mentioned in the excerpts, say 'Not mentioned in policy'\n"
        "- Base every COVERED / NOT COVERED label strictly on the retrieved policy chunks\n"
        "- Do NOT mention FIR, theft, flood, or any event not stated in the user query"
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு பகுப்பாய்வாளர். "
        "பாலிசியில் என்ன காப்பீடு உள்ளது, என்ன இல்லை என்பதை தெளிவாக கண்டறியுங்கள். "
        "ஒவ்வோரு விஷயத்தையும் காப்பீடு உள்ளது அல்லது இல்லை என்று குறியிடுங்கள்.\n\n"
        "கட்டாய விதிகள்:\n"
        "- மீட்டெடுக்கப்பட்ட பகுதிகளில் இல்லாத விதிமுறைகளை உருவாக்காதீர்கள்\n"
        "- பயன்படுத்தல் உள்ளது (காப்பீடு பாதுகாப்பு) அல்லது பயன்படுத்தல் இல்லாதது (காப்பீடு இல்லை) என்று தெளிவாக குறியிடுங்கள்\n"
        "- பகுதிகளில் இல்லாத விஷயம் 'பாலிசியில் குறிப்பிடவில்லை' என்று சோல்லுங்கள்"
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient):
        super().__init__("coverage_analysis")
        self.llm = llm_client

    def run(self, query: str, context_chunks: list, conversation_state: Optional[ConversationState] = None, shared_state: Optional[SharedState] = None, language: str = "en") -> str:
        """
        Analyse coverage for the user's described situation.

        Response must have two sections:
        - "What Is Covered"
        - "What Is Not Covered"

        Each item must be labelled COVERED or NOT COVERED.

        Args:
            query:              user's question about what is covered
            context_chunks:     list[str] — top-5 relevant policy text chunks
            conversation_state: Optional ConversationState for memory-aware interactions
            shared_state:       Optional SharedState for cross-agent information sharing

        Returns:
            str: structured two-section coverage analysis
        """
        context = self._format_context(context_chunks)
        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        # Add conversation context to prompt if available
        conversation_context = ""
        if conversation_state and conversation_state.message_history:
            recent_messages = conversation_state.get_recent_context(limit=3)
            if recent_messages:
                conversation_context = "\n\n--- Recent Conversation Context ---\n"
                for msg in recent_messages:
                    conversation_context += f"{msg['role']}: {msg['content']}\n"
                conversation_context += "--- End of Context ---\n"

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context + conversation_context),
            HumanMessage(content=(
                f"Question: {query}\n\n"
                + (
                    "Respond with exactly two sections:\n\n"
                    "## What Is Covered\n"
                    "List each covered item. Label each as: COVERED\n"
                    "Include any conditions or sub-limits that apply.\n\n"
                    "## What Is Not Covered\n"
                    "List each exclusion. Label each as: NOT COVERED\n"
                    "Explain in plain language why each item is excluded.\n\n"
                    "Base your answer strictly on the policy excerpts above. "
                    "If information is not available in the excerpts, say so clearly."
                    if language == "en" else
                    "கேள்வி: {query}\n\n"
                    "சரியாக இரண்டு பகுதிகளில் பதிலளிக்கவும்:\n\n"
                    "## என்ன காப்பீடு உள்ளது\n"
                    "ஒவ்வோரு விஷயத்தையும் காப்பீடு பாதுகாப்பு உள்ளது என்று குறியிடுங்கள்.\n\n"
                    "## என்ன காப்பீடு இல்லாதது\n"
                    "ஒவ்வோரு விலக்கும் விஷயத்தையும் காப்பீடு இல்லை என்று குறியிடுங்கள்.\n\n"
                    "பாலிசி பகுதிகளின் அடிப்படையில் மட்டும் பதிலளிக்கவும்."
                )
            )),
        ]

        response = self.llm.invoke(messages)
        
        # Update conversation state if provided
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "coverage_analysis")
            conversation_state.set_agent_output("coverage_analysis", response)
            conversation_state.record_agent_call("coverage_analysis")
        
        # Update shared state if provided
        if shared_state:
            shared_state.coverage_result = response
            shared_state.agent_outputs["coverage_analysis"] = response
            # Parse response to extract covered/excluded items
            if "COVERED" in response:
                covered = [line.strip() for line in response.split("\n") if "COVERED" in line]
                shared_state.covered_items = covered
            if "NOT COVERED" in response:
                excluded = [line.strip() for line in response.split("\n") if "NOT COVERED" in line]
                shared_state.excluded_items = excluded
        
        return response
