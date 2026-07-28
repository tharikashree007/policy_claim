from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from llm.llm_client import LLMClient
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from typing import Optional


class ClaimGuidanceAgent(BaseAgent):
    """
    Guides users through the insurance claim filing process step by step.

    Every response must:
    1. Provide numbered step-by-step filing instructions
    2. Include a "Required Documents" section when documents are mentioned
    3. Highlight any deadlines or time limits prominently
    4. ALWAYS end with a reminder to contact the insurer directly

    The contact-insurer reminder is mandatory on every response because
    this is AI guidance, not legal advice. Users must confirm with their
    insurer before taking any action.

    Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 8.5
    """

    PERSONA_EN = (
        "You are a claims guidance specialist. "
        "Your job is to help users file insurance claims correctly so their claims "
        "are not rejected due to procedural errors. "
        "Provide clear, numbered step-by-step instructions. "
        "Always include a 'Required Documents' section if documents are mentioned. "
        "Always highlight deadlines and time limits. "
        "Always end your response with a reminder that the user should contact "
        "their insurer directly to confirm all steps.\n\n"
        "MANDATORY RULES:\n"
        "- NEVER invent procedural steps not grounded in the retrieved policy chunks\n"
        "- NEVER fabricate document names not mentioned in the policy or user query\n"
        "- NEVER assume a claim has been filed or is in progress\n"
        "- If the policy does not specify a step, label it as 'General guidance'\n"
        "- Base all steps strictly on the retrieved policy excerpts"
    )

    PERSONA_TA = (
        "நீங்கள் ஒரு இழப்பீட்டு கோரிக்கை வழிகாட்டுநர். "
        "பயனர்கள் சரியாக இழப்பீட்டு கோரிக்கை தாக்கல் செய்ய உதவுங்கள். "
        "தெளிவான எண்ணிடப்பட்ட படிநிலை வழிகாட்டுதல் தரவும். "
        "ஆவணங்கள் தேவையானால் 'தேவையான ஆவணங்கள்' பகுதி சேர்க்கவும். "
        "கடைசி தேதிகளை தெளிவாக குறிப்பிடுங்கள்.\n\n"
        "கட்டாய விதிகள்:\n"
        "- பாலிசி பகுதிகளில் இல்லாத படிநிலைகளை உருவாக்காதீர்கள்\n"
        "- ஆவண பெயர்களை உருவாக்காதீர்கள்\n"
        "- பாலிசியில் இல்லாத படிநிலைகளை 'பொது வழிகாட்டுதல்' என்று குறியிடுங்கள்"
    )

    PERSONA = PERSONA_EN

    def __init__(self, llm_client: LLMClient):
        super().__init__("claim_guidance")
        self.llm = llm_client

    def run(self, query: str, context_chunks: list, conversation_state: Optional[ConversationState] = None, shared_state: Optional[SharedState] = None, language: str = "en") -> str:
        """
        Guide the user through the claim filing process.

        Args:
            query:              user's request for claim filing help
            context_chunks:     list[str] — top-5 relevant policy text chunks
            conversation_state: Optional ConversationState for memory-aware interactions
            shared_state:       Optional SharedState for cross-agent information sharing

        Returns:
            str: numbered steps + Required Documents + contact reminder

        Property 13: The response MUST contain a contact-insurer reminder
        in its final section — verified by property-based tests.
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
                f"Request: {query}\n\n"
                + (
                    "Please provide:\n"
                    "1. Step-by-step claim filing procedure (numbered list)\n"
                    "   - Derive steps from the policy excerpts above\n"
                    "   - If no specific procedure is found in the excerpts, "
                    "provide general insurance claim guidance and clearly state "
                    "it is general guidance\n\n"
                    "2. Required Documents section (if any documents are mentioned "
                    "in the policy excerpts, list each with a brief description)\n\n"
                    "3. Deadlines (highlight any time limits prominently if mentioned)\n\n"
                    "4. End your response with this exact reminder:\n"
                    "'IMPORTANT: Please contact your insurer directly to confirm "
                    "all steps and requirements before filing your claim.'"
                    if language == "en" else
                    "கோரிக்கை: {query}\n\n"
                    "தமிழில் பதிலளிக்கவும்:\n"
                    "1. இழப்பீட்டு கோரிக்கை தாக்கல் படிநிலைகள் (எண்ணிடப்பட்ட பட்டியல்)\n"
                    "2. தேவையான ஆவணங்கள் பகுதி\n"
                    "3. கடைசி தேதிகள்\n"
                    "4. உங்கள் பதிலின் கடைசியில் இந்த நினைவூட்டல் சேர்க்கவும்:\n"
                    "'முக்கியம்: கோரிக்கை தாக்கல் செய்யும் முன் அனைத்து படிநிலைகளையும் தேவைகளையும் உங்கள் காப்பீட்டு நிறுவனத்திடம் நேரடியாக உறுதிப்படுத்திகொள்ளுங்கள்.'"
                )
            )),
        ]

        response = self.llm.invoke(messages)
        
        # Update conversation state if provided
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "claim_guidance")
            conversation_state.set_agent_output("claim_guidance", response)
            conversation_state.record_agent_call("claim_guidance")
            
            # Update workflow step
            conversation_state.set_workflow_step("guidance_provided")
        
        # Update shared state if provided
        if shared_state:
            shared_state.claim_guidance = response
            shared_state.agent_outputs["claim_guidance"] = response
            shared_state.set_workflow_step("guidance_provided")
            # Extract required documents from response
            if "Required Documents" in response or "required" in response.lower():
                # Simple extraction - in production, use more sophisticated parsing
                shared_state.add_document("claim_form", "required")
                shared_state.add_document("incident_report", "required")
                shared_state.add_document("photos", "required")
        
        return response
