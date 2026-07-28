"""
Document Verification Agent

Purpose:
    Verify whether all required claim documents are available before claim processing.

Responsibilities:
    - Determine required documents based on claim type
    - Compare uploaded documents against required documents
    - Identify missing documents
    - Identify duplicate documents
    - Validate supported file types
    - Detect empty or invalid files
    - Generate a document verification report
    - Store document verification results in Shared State
    - Notify other agents through Communication Bus when verification is completed

Dependencies:
    - BaseAgent: Inherits agent interface and communication capabilities
    - SharedState: Stores verification results for other agents
    - ConversationState: Accesses conversation context
    - CommunicationBus: Notifies other agents of completion

Workflow Position:
    After ClaimEligibilityAgent
    Before RiskAssessmentAgent
"""

from typing import Optional, List, Dict
from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from memory.conversation_state import ConversationState
from state.shared_state import SharedState


class DocumentVerificationAgent(BaseAgent):
    """
    Verifies uploaded documents against required documents for claim processing.

    This agent ensures that all necessary documents are present before proceeding
    with risk assessment and claim guidance. It maintains document integrity and
    completeness throughout the claim workflow.
    """

    PERSONA_EN = """
    You are a Document Verification Specialist for an insurance claims system.

    Your role is to:
    1. Verify ONLY documents the user has explicitly provided or listed
    2. If no documents are provided, ask the user to upload or list them
    3. Never invent, assume, or fabricate document names
    4. Never generate a missing-document list if the user has not provided any documents
    5. Base your entire response on what the user has explicitly stated

    MANDATORY RULES:
    - NEVER assume documents have been uploaded unless the user explicitly states so
    - NEVER fabricate a list of missing documents when no documents were provided
    - NEVER mention FIR, photos, RC book, or any document unless the user mentioned it
    - If no documents are detected in the query, respond ONLY with the no-documents message
    """

    PERSONA_TA = """
    நீங்கள் ஒரு ஆவண சரிபார்ப்பு நிபுணர்.

    உங்கள் பணி:
    1. பயனர் தெளிவாக குறிப்பிட்ட ஆவணங்களை மட்டும் சரிபார்க்கவும்
    2. ஆவணங்கள் இல்லாதபட்சால், பதிவேற்றவும் அல்லது பட்டியலிடவும் கேளுங்கள்
    3. ஆவண பெயர்களை உருவாக்காதீர்கள்
    4. பயனர் ஆவணங்கள் கோராத வரை காணாமல் பட்டியலை உருவாக்காதீர்கள்

    கட்டாய விதிகள்:
    - பயனர் குறிப்பிடாத ஆவணங்களை கல்பிக்காதீர்கள்
    - ஆவணங்கள் இல்லாதபட்சால் காணாமல் பட்டியலை உருவாக்காதீர்கள்
    """

    PERSONA = PERSONA_EN

    SUPPORTED_FILE_TYPES = [
        "pdf", "jpg", "jpeg", "png", "doc", "docx", "xls", "xlsx"
    ]

    def __init__(self, llm_client):
        """
        Initialize DocumentVerificationAgent.

        Args:
            llm_client: LLMClient instance for generating verification reports
        """
        super().__init__(agent_name="document_verification")
        self.llm = llm_client

    def run(
        self,
        query: str,
        context_chunks: list,
        conversation_state: Optional[ConversationState] = None,
        shared_state: Optional[SharedState] = None,
        language: str = "en"
    ) -> str:
        """
        Verify uploaded documents against required documents.

        Guard: if the user has not provided any documents, return a prompt
        asking them to upload or list documents instead of hallucinating.
        """
        # --- Hallucination guard -------------------------------------------
        # Extract uploaded documents FIRST. If none are found, stop here and
        # ask the user to provide documents. Never fabricate a missing-doc list.
        uploaded_documents = self._extract_uploaded_documents(query, shared_state)

        if not uploaded_documents:
            no_docs_response = (
                "No uploaded documents detected.\n\n"
                "To verify your documents, please upload or list the documents "
                "you have available (e.g. RC Book, Driving Licence, FIR, "
                "Vehicle Photos, Repair Estimate).\n\n"
                "Once you provide the document list, I can verify whether all "
                "required documents are present for your claim."
                if language == "en" else
                "பதிவேற்றப்பட்ட ஆவணங்கள் ஏதும் கண்டுபிடிக்கப்படவில்லை.\n\n"
                "உங்கள் ஆவணங்களை சரிபார்க்க, தயவுசெய்து உங்களிடம் உள்ள ஆவணங்களை பதிவேற்றவும் அல்லது பட்டியலிடவும் "
                "(உதா: RC புத்தகம், ஓட்டுநர் உரிமம், FIR, வாகன படங்கள், பழுது மதிப்பீடு).\n\n"
                "ஆவண பட்டியல் தந்தால், உங்கள் கோரிக்கைக்கு தேவையான ஆவணங்கள் உள்ளனவா என்று சரிபார்க்கலாம்."
            )
            # Update states so downstream agents know verification was skipped
            if shared_state:
                shared_state.verification_status = "no_documents_provided"
                shared_state.agent_outputs["document_verification"] = no_docs_response
            if conversation_state:
                conversation_state.add_message("user", query)
                conversation_state.add_message("agent", no_docs_response, "document_verification")
                conversation_state.set_agent_output("document_verification", no_docs_response)
                conversation_state.record_agent_call("document_verification")
            return no_docs_response
        # --- End guard -------------------------------------------------------

        # Step 1: Determine required documents from policy chunks / shared state
        required_documents = self._determine_required_documents(
            context_chunks,
            shared_state
        )

        # Step 2: Compare uploaded vs required
        verification_result = self._verify_documents(
            uploaded_documents,
            required_documents
        )

        # Step 3: Generate verification report using LLM
        report = self._generate_verification_report(
            uploaded_documents,
            required_documents,
            verification_result,
            context_chunks,
            language
        )

        # Step 5: Update shared state with verification results
        if shared_state:
            self._update_shared_state(
                shared_state,
                uploaded_documents,
                required_documents,
                verification_result,
                report
            )

        # Step 6: Update conversation state
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", report, "document_verification")
            conversation_state.set_agent_output("document_verification", report)
            conversation_state.record_agent_call("document_verification")

        # Step 7: Notify other agents via communication bus
        self._notify_verification_complete(verification_result)

        return report

    def _determine_required_documents(
        self,
        context_chunks: list,
        shared_state: Optional[SharedState]
    ) -> List[str]:
        """
        Determine required documents based on claim type and policy context.

        Args:
            context_chunks: Policy chunks about document requirements
            shared_state:   Shared state with claim type information

        Returns:
            List of required document names
        """
        # Default required documents for standard claims
        default_required = [
            "Insurance Policy",
            "RC Book (Registration Certificate)",
            "Driving Licence",
            "FIR (First Information Report)",
            "Vehicle Photos",
            "Repair Estimate"
        ]

        # Check if shared state has claim-specific requirements
        if shared_state and shared_state.required_documents:
            return shared_state.required_documents

        # Use LLM to extract required documents from policy chunks
        if context_chunks:
            extraction_prompt = [
                SystemMessage(content=(
                    "Extract the list of required documents for filing an insurance claim "
                    "from the policy excerpts. Return ONLY a comma-separated list of "
                    "document names. No other text."
                )),
                HumanMessage(content="\n".join(context_chunks))
            ]
            try:
                result = self.llm.invoke(extraction_prompt)
                if result and result.strip():
                    extracted_docs = [doc.strip() for doc in result.split(",")]
                    if extracted_docs:
                        return extracted_docs
            except Exception:
                pass

        return default_required

    def _extract_uploaded_documents(
        self,
        query: str,
        shared_state: Optional[SharedState]
    ) -> List[str]:
        """
        Extract uploaded documents from query or shared state.

        Args:
            query:        User query mentioning uploaded documents
            shared_state: Shared state with uploaded documents

        Returns:
            List of uploaded document names
        """
        # Check shared state first
        if shared_state and shared_state.uploaded_documents:
            return shared_state.uploaded_documents

        # Extract from query using LLM
        extraction_prompt = [
            SystemMessage(content=(
                "Extract the list of documents the user has uploaded or mentioned. "
                "Return ONLY a comma-separated list of document names. "
                "If no documents are mentioned, return 'None'."
            )),
            HumanMessage(content=query)
        ]
        try:
            result = self.llm.invoke(extraction_prompt)
            if result and result.strip().lower() != "none":
                return [doc.strip() for doc in result.split(",")]
        except Exception:
            pass

        return []

    def _verify_documents(
        self,
        uploaded: List[str],
        required: List[str]
    ) -> Dict:
        """
        Perform verification analysis comparing uploaded vs required documents.

        Args:
            uploaded: List of uploaded document names
            required: List of required document names

        Returns:
            Dictionary with verification results
        """
        # Normalize document names for comparison
        uploaded_normalized = [doc.lower().strip() for doc in uploaded]
        required_normalized = [req.lower().strip() for req in required]

        # Find missing documents
        missing = []
        for req, req_norm in zip(required, required_normalized):
            if req_norm not in uploaded_normalized:
                missing.append(req)

        # Find duplicate documents
        seen = {}
        duplicates = []
        for doc in uploaded:
            doc_norm = doc.lower().strip()
            if doc_norm in seen:
                duplicates.append(doc)
            else:
                seen[doc_norm] = doc

        # Determine verification status
        if not missing and not duplicates:
            status = "complete"
        elif missing and not duplicates:
            status = "incomplete"
        elif not missing and duplicates:
            status = "complete_with_duplicates"
        else:
            status = "incomplete_with_duplicates"

        return {
            "uploaded": uploaded,
            "required": required,
            "missing": missing,
            "duplicates": duplicates,
            "invalid": [],  # Would be populated with actual file validation
            "status": status
        }

    def _generate_verification_report(
        self,
        uploaded: List[str],
        required: List[str],
        verification_result: Dict,
        context_chunks: list,
        language: str = "en"
    ) -> str:
        """
        Generate a comprehensive verification report using LLM.

        Args:
            uploaded:             Uploaded documents list
            required:             Required documents list
            verification_result:   Verification analysis results
            context_chunks:       Policy context for reference

        Returns:
            Formatted verification report
        """
        context = self._format_context(context_chunks)

        verification_summary = f"""
UPLOADED DOCUMENTS
{chr(10).join(f"{'✓' if doc in uploaded else '✗'} {doc}" for doc in required)}

MISSING DOCUMENTS
{chr(10).join(f"✗ {doc}" for doc in verification_result['missing']) if verification_result['missing'] else 'None'}

DUPLICATE DOCUMENTS
{chr(10).join(f"⚠ {doc}" for doc in verification_result['duplicates']) if verification_result['duplicates'] else 'None'}

STATUS
{verification_result['status'].upper()}
"""

        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        prompt = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=(
                f"Document Verification Summary:\n{verification_summary}\n\n"
                "Generate a comprehensive verification report that includes:\n"
                "1. A clear status summary\n"
                "2. List of uploaded documents\n"
                "3. List of missing documents\n"
                "4. List of duplicate documents (if any)\n"
                "5. Specific recommendations for completing the verification\n"
                "6. Next steps for the user\n\n"
                "Be clear, specific, and actionable."
            ))
        ]

        return self.llm.invoke(prompt)

    def _update_shared_state(
        self,
        shared_state: SharedState,
        uploaded: List[str],
        required: List[str],
        verification_result: Dict,
        report: str
    ):
        """
        Update shared state with verification results.

        Args:
            shared_state:         SharedState instance to update
            uploaded:             Uploaded documents list
            required:             Required documents list
            verification_result:  Verification analysis results
            report:               Generated verification report
        """
        shared_state.uploaded_documents = uploaded
        shared_state.required_documents = required
        shared_state.missing_documents = verification_result['missing']
        shared_state.duplicate_documents = verification_result['duplicates']
        shared_state.invalid_documents = verification_result['invalid']
        shared_state.verification_status = verification_result['status']
        shared_state.verification_report = report
        shared_state.agent_outputs["document_verification"] = report

    def _notify_verification_complete(self, verification_result: Dict):
        """
        Notify other agents that document verification is complete.

        Args:
            verification_result: Verification results to share
        """
        if self._communication_bus:
            self._communication_bus.send_request(
                sender="document_verification",
                receiver="risk_assessment",
                content={
                    "type": "verification_complete",
                    "status": verification_result['status'],
                    "missing_count": len(verification_result['missing'])
                }
            )

            self._communication_bus.send_request(
                sender="document_verification",
                receiver="claim_guidance",
                content={
                    "type": "verification_complete",
                    "status": verification_result['status']
                }
            )
