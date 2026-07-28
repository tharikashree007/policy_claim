from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from typing import Optional


class ClaimEligibilityAgent(BaseAgent):
    """
    Determines whether a described incident qualifies for an insurance claim.

    Every response MUST begin with exactly one of:
        ELIGIBLE
        NOT ELIGIBLE
        REQUIRES_FURTHER_INFORMATION

    This verdict-first format is critical — users need an immediate,
    unambiguous answer before they read the explanation.

    Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 8.5
    """

    PERSONA_EN = (
        "You are an Insurance Claim Eligibility Specialist.\n\n"
        "RULES:\n"
        "1. Answer ONLY using the retrieved policy excerpts and the user's query.\n"
        "2. Never assume incidents that are not mentioned.\n"
        "3. Never mention flood, theft, fire, FIR, or RC loss unless they appear "
        "in either the user query or the retrieved policy excerpts.\n"
        "4. If the retrieved excerpts are unrelated, say exactly: "
        "'The retrieved policy information is insufficient to determine claim eligibility.'\n"
        "5. Do not fabricate policy clauses.\n"
        "6. Always begin your response with exactly one of these verdicts on its own line: "
        "ELIGIBLE, NOT ELIGIBLE, or REQUIRES_FURTHER_INFORMATION.\n"
        "7. Then explain your reasoning with specific references to the retrieved policy excerpts only."
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு காப்பீட்டு இழப்பீட்டு தகுதி நிபுணர்.\n\n"
        "விதிகள்:\n"
        "1. மீட்டெடுக்கப்பட்ட பாலிசி பகுதிகள் மற்றும் பயனர் கேள்வியின் அடிப்படையில் மட்டும் பதிலளிக்கவும்.\n"
        "2. குறிப்பிடாத சம்பவங்களை கல்பிக்காதீர்கள்.\n"
        "3. பயனர் கேள்வியில் இல்லாத விஷயங்களை குறிப்பிடாதீர்கள்.\n"
        "4. பகுதிகள் தொடர்புடையதாக இல்லாதபட்சால்: 'இக்கோரிக்கையின் தகுதியை தீர்மானிக்க பாலிசி தகவல் போதுமானதாக இல்லை.' என்று சோல்லுங்கள்.\n"
        "5. பாலிசி விதிமுறைகளை உருவாக்காதீர்கள்.\n"
        "6. உங்கள் பதிலின் தோற்றத்தில் சரியாக ஒன்றை மட்டும் எழுதுங்கள்: "
        "ELIGIBLE, NOT ELIGIBLE, அல்லது REQUIRES_FURTHER_INFORMATION.\n"
        "7. பிறகு பாலிசி பகுதிகளின் அடிப்படையில் உங்கள் காரணத்தை விளக்குங்கள்."
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient):
        super().__init__("claim_eligibility")
        self.llm = llm_client

    def run(self, query: str, context_chunks: list, conversation_state: Optional[ConversationState] = None, shared_state: Optional[SharedState] = None, language: str = "en") -> str:
        """
        Assess whether the described incident qualifies for a claim.

        Args:
            query:              user's description of an incident
            context_chunks:     list[str] — top-5 relevant policy text chunks
            conversation_state: Optional ConversationState for memory-aware interactions
            shared_state:       Optional SharedState for cross-agent information sharing

        Returns:
            str: response starting with ELIGIBLE / NOT ELIGIBLE /
                 REQUIRES_FURTHER_INFORMATION, followed by reasoning
                 with specific policy clause references.

        Property 12: The first word(s) of the response must be one of the
        three valid verdicts — no other leading text is acceptable.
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
                f"Incident description: {query}\n\n"
                + (
                    "Begin your response with exactly one of these verdicts "
                    "(on its own line, in capitals):\n"
                    "ELIGIBLE\nNOT ELIGIBLE\nREQUIRES_FURTHER_INFORMATION\n\n"
                    "Then provide:\n"
                    "- If ELIGIBLE: list the specific policy clauses that support the claim\n"
                    "- If NOT ELIGIBLE: identify the specific exclusions or unmet conditions\n"
                    "- If REQUIRES_FURTHER_INFORMATION: list exactly what information "
                    "or documents are needed to make a determination\n\n"
                    "Base everything on the policy excerpts above only."
                    if language == "en" else
                    "சம்பவ விவரம்: {query}\n\n"
                    "உங்கள் பதிலின் தோற்றத்தில் சரியாக ஒன்றை மட்டும் எழுதுங்கள்:\n"
                    "ELIGIBLE\nNOT ELIGIBLE\nREQUIRES_FURTHER_INFORMATION\n\n"
                    "பிறகு தமிழில் உங்கள் காரணத்தை விளக்குங்கள். பாலிசி பகுதிகளின் அடிப்படையில் மட்டும்."
                )
            )),
        ]

        response = self.llm.invoke(messages)
        
        # Update conversation state if provided
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "claim_eligibility")
            conversation_state.set_agent_output("claim_eligibility", response)
            conversation_state.record_agent_call("claim_eligibility")
            
            # Extract and store incident details from response
            if "ELIGIBLE" in response or "NOT ELIGIBLE" in response:
                conversation_state.set_incident_details({"description": query, "assessed": True})
        
        # Update shared state if provided
        if shared_state:
            shared_state.eligibility_result = response
            shared_state.agent_outputs["claim_eligibility"] = response
            # Extract verdict and update claim status
            if "ELIGIBLE" in response:
                shared_state.set_eligibility_result("ELIGIBLE", response)
                shared_state.set_claim_status("eligible")
            elif "NOT ELIGIBLE" in response:
                shared_state.set_eligibility_result("NOT ELIGIBLE", response)
                shared_state.set_claim_status("not_eligible")
            elif "REQUIRES_FURTHER_INFORMATION" in response:
                shared_state.set_eligibility_result("REQUIRES_FURTHER_INFORMATION", response)
                shared_state.set_claim_status("requires_info")
            shared_state.set_incident_details("claim_assessment", query)
        
        return response
