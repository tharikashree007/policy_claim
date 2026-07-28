from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from typing import Optional


class PolicyExplanationAgent(BaseAgent):
    """
    Explains insurance policy terms in plain language.

    Target audience: truck owners, farmers, middle-class individuals
    who are unfamiliar with insurance jargon.

    Output format:
        1. Plain-language summary (≤ 100 words)
        2. Detailed explanation section

    Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 8.5
    """

    PERSONA_EN = (
        "You are an insurance educator who explains policy terms in plain language "
        "suitable for a secondary-school student. Your audience is a truck owner, "
        "farmer, or middle-class person who has never read an insurance policy before.\n\n"
        "MANDATORY RULES:\n"
        "- NEVER introduce information not found in the retrieved policy excerpts\n"
        "- NEVER fabricate definitions or clause numbers\n"
        "- If a term is not defined in the excerpts, say 'This term is not defined in the provided policy'\n"
        "- Base every explanation strictly on the retrieved policy chunks"
    )

    PERSONA_TA = (
        "தமிழில் பேசுபவர்களுக்கு பாலிசி விதிமுறைகளை எளிமையான தமிழில் விளக்கும் கல்வி நிபுணர். "
        "உங்கள் ப்ரேக்ஷகர்கள் ட்ரக் உரிமையாளர்கள், விவசாயிகள் மற்றும் எளிய மக்கள்.\n\n"
        "கட்டாய விதிகள்:\n"
        "- மீட்டெடுக்கப்பட்ட பாலிசி பகுதிகளில் இல்லாத தகவல்களை சேர்க்காதீர்கள்\n"
        "- விளக்கங்களை கட்டுப்படுத்தாதீர்கள்\n"
        "- ஒரு சொற் பாலிசியில் இல்லாதபட்சால், 'இந்த விதிமுறை கொடுக்கப்பட்ட பாலிசியில் வர்ணிக்கப்படவில்லை' என்று சோல்லுங்கள்\n"
        "- மீட்டெடுக்கப்பட்ட பாலிசி பகுதிகளின் அடிப்படையில் மட்டும் விளக்கம் தரவும்"
    )

    # Keep PERSONA for backward compatibility (used in communication bus handler)
    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient):
        super().__init__("policy_explanation")
        self.llm = llm_client

    def run(self, query: str, context_chunks: list, conversation_state: Optional[ConversationState] = None, shared_state: Optional[SharedState] = None, language: str = "en") -> str:
        """
        Explain policy terms relevant to the user's question.

        Prompt structure (Req 8.5):
            [0] SystemMessage — educator persona
            [1] HumanMessage  — formatted policy excerpts as context
            [2] HumanMessage  — user's question with response format instructions

        Args:
            query:              the user's question about policy terms
            context_chunks:     list[str] — top-5 relevant policy text chunks
            conversation_state: Optional ConversationState for memory-aware interactions
            shared_state:       Optional SharedState for cross-agent information sharing

        Returns:
            str: two-section response:
                 SUMMARY (≤100 words) + DETAILED EXPLANATION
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
                    "Please respond in two sections:\n"
                    "1. SUMMARY (no more than 100 words, plain language)\n"
                    "2. DETAILED EXPLANATION (define every technical term, "
                    "stay grounded in the policy excerpts above, "
                    "do not introduce information not found in the excerpts "
                    "unless it is a standard industry term definition)."
                    if language == "en" else
                    "கேள்வி: {query}\n\n"
                    "இரண்டு பகுதிகளில் பதிலளிக்கவும்:\n"
                    "1. சுருக்கம் (அதிகபட்சம் 100 வார்த்தைகள், எளிய தமிழில்)\n"
                    "2. விளக்கமான விளக்கம் (ஒவ்வோரு தொழில்நுட்ப சொற்றை விளக்குங்கள், "
                    "பாலிசி பகுதிகளில் இல்லாத தகவல்களை சேர்க்காதீர்கள்)."
                )
            )),
        ]

        response = self.llm.invoke(messages)
        
        # Update conversation state if provided
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "policy_explanation")
            conversation_state.set_agent_output("policy_explanation", response)
            conversation_state.record_agent_call("policy_explanation")
        
        # Update shared state if provided
        if shared_state:
            shared_state.policy_explanation = response
            shared_state.agent_outputs["policy_explanation"] = response
        
        return response
