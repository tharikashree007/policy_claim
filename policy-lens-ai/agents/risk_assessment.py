"""
Risk Assessment Agent

Purpose:
    Analyse potential risks after document verification.

    This agent MUST NOT determine coverage.
    This agent MUST NOT determine eligibility.
    It only analyses claim risk.

Responsibilities:
    - Analyse missing documents
    - Analyse delayed reporting
    - Analyse policy conditions
    - Analyse waiting periods
    - Analyse missing evidence
    - Analyse conflicting information
    - Analyse incomplete incident description
    - Analyse potential processing delays
    - Generate overall risk level (Low/Medium/High)
    - Provide positive findings
    - Provide potential risks
    - Provide recommendations
    - Store risk analysis inside Shared State
    - Notify Claim Guidance Agent through Communication Bus

Dependencies:
    - BaseAgent: Inherits agent interface and communication capabilities
    - SharedState: Accesses verification results and stores risk assessment
    - ConversationState: Accesses conversation context
    - CommunicationBus: Notifies ClaimGuidanceAgent of completion

Workflow Position:
    After DocumentVerificationAgent
    Before ClaimGuidanceAgent
"""

from typing import Optional, List, Dict
from datetime import datetime
from langchain_core.messages import SystemMessage, HumanMessage
from agents.base_agent import BaseAgent
from memory.conversation_state import ConversationState
from state.shared_state import SharedState


class RiskAssessmentAgent(BaseAgent):
    """
    Analyses potential risks in the claim process without determining coverage or eligibility.

    This agent focuses on identifying risk factors that could affect claim processing,
    such as missing documents, delayed reporting, policy conditions, and evidence gaps.
    """

    PERSONA_EN = """
    You are a Risk Assessment Specialist for an insurance claims system.

    Your role is to:
    1. Analyse potential risks in the claim process
    2. Identify factors that could delay or complicate claim processing
    3. Assess overall risk level (Low/Medium/High)
    4. Provide positive findings that strengthen the claim
    5. Provide specific recommendations to mitigate risks
    6. Generate a comprehensive risk assessment report

    You must NOT determine coverage or eligibility.
    You must ONLY analyse risk factors.

    MANDATORY RULES:
    - NEVER invent missing documents — only reference documents the user mentioned
    - NEVER assume a claim has been filed unless the user stated so
    - NEVER fabricate incident details not present in the user query
    - NEVER mention FIR, theft, flood, or any event not stated by the user
    - Base risk factors ONLY on what the user explicitly provided
    - If insufficient information exists to assess risk, say so clearly

    Be objective, thorough, and constructive in your analysis.
    """

    PERSONA_TA = """
    நீங்கள் ஒரு அபாய மதிப்பீட்டு நிபுணர்.

    உங்கள் பணி:
    1. கோரிக்கை செயல்முறையில் உள்ள அபாயங்களை பகுப்பாய்வும்
    2. கோரிக்கை செயலாக்கத்தை தாமதப்படுத்தக்கூறிய காரணிகளை கண்டறியும்
    3. மொத்த அபாய நிலையை (குறைவ்/நடுத்தரம்/அதிகம்) மதிப்பிடும்
    4. கோரிக்கையை வலிமைப்படுத்தும் நேர்மறை கண்டுபிடிப்புகளை தரும்
    5. அபாயங்களை குறைக்க பரிநதுரைகள் தரும்

    கட்டாய விதிகள்:
    - பயனர் குறிப்பிடாத ஆவணங்களை கல்பிக்காதீர்கள்
    - பயனர் குறிப்பிடாத சம்பவ விவரங்களை உருவாக்காதீர்கள்
    - காப்பீட்டு பாதுகாப்பு அல்லது தகுதியை தீர்மானிக்காதீர்கள்
    """

    PERSONA = PERSONA_EN

    def __init__(self, llm_client):
        """
        Initialize RiskAssessmentAgent.

        Args:
            llm_client: LLMClient instance for generating risk assessments
        """
        super().__init__(agent_name="risk_assessment")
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
        Analyse potential risks in the claim process.

        Guard: only run if a claim process has started, document verification
        has completed, or the user explicitly requests risk analysis.
        Otherwise return a not-applicable message to prevent hallucination.
        """
        # --- Applicability guard -------------------------------------------
        # Risk assessment is only meaningful when there is an active claim
        # context. Running it on a simple coverage question produces fabricated
        # risk factors (missing documents, delayed reporting, etc.).
        claim_in_progress = (
            shared_state is not None and
            shared_state.claim_status not in ("not_initiated", None)
        )
        verification_done = (
            shared_state is not None and
            shared_state.verification_status not in ("no_documents_provided", None, "")
        )
        user_requested = any(
            kw in query.lower()
            for kw in ["risk", "risk assessment", "processing risk", "claim risk"]
        )

        if not claim_in_progress and not verification_done and not user_requested:
            not_applicable = (
                "Risk assessment is not applicable for this query.\n\n"
                "Risk assessment runs after a claim eligibility check or "
                "document verification has been completed. "
                "Please ask about your specific claim scenario or request "
                "a full claim assessment."
                if language == "en" else
                "இக்கேள்விக்கு அபாய மதிப்பீட்டு போதுமானதாக இல்லை.\n\n"
                "இழப்பீட்டு தகுதி சரிபார்ப்பு அல்லது ஆவண சரிபார்ப்பு முடிந்த பிறகு அபாய மதிப்பீட்டு இயங்கும். "
                "உங்கள் கோரிக்கை பற்றி கேளுங்கள்."
            )
            if shared_state:
                shared_state.agent_outputs["risk_assessment"] = not_applicable
            if conversation_state:
                conversation_state.add_message("user", query)
                conversation_state.add_message("agent", not_applicable, "risk_assessment")
                conversation_state.set_agent_output("risk_assessment", not_applicable)
                conversation_state.record_agent_call("risk_assessment")
            return not_applicable
        # Step 1: Gather risk factors from multiple sources
        risk_factors = self._gather_risk_factors(
            query,
            context_chunks,
            shared_state,
            conversation_state
        )

        # Step 2: Assess overall risk level
        risk_level = self._assess_risk_level(risk_factors)

        # Step 3: Generate risk assessment report using LLM
        report = self._generate_risk_assessment_report(
            risk_factors,
            risk_level,
            context_chunks,
            shared_state,
            language
        )

        # Step 4: Update shared state with risk assessment results
        if shared_state:
            self._update_shared_state(
                shared_state,
                risk_level,
                risk_factors,
                report
            )

        # Step 5: Update conversation state
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", report, "risk_assessment")
            conversation_state.set_agent_output("risk_assessment", report)
            conversation_state.record_agent_call("risk_assessment")

        # Step 6: Notify ClaimGuidanceAgent via communication bus
        self._notify_risk_assessment_complete(risk_level)

        return report

    def _gather_risk_factors(
        self,
        query: str,
        context_chunks: list,
        shared_state: Optional[SharedState],
        conversation_state: Optional[ConversationState]
    ) -> Dict:
        """
        Gather risk factors from multiple sources.

        Args:
            query:              User query
            context_chunks:     Policy context
            shared_state:       Shared state with verification results
            conversation_state: Conversation context

        Returns:
            Dictionary of risk factors
        """
        risk_factors = {
            "missing_documents": [],
            "delayed_reporting": False,
            "policy_conditions": [],
            "waiting_periods": [],
            "missing_evidence": [],
            "conflicting_info": [],
            "incomplete_description": False,
            "processing_delays": []
        }

        # Extract missing documents from shared state
        if shared_state and shared_state.missing_documents:
            risk_factors["missing_documents"] = shared_state.missing_documents

        # Check for delayed reporting (incident date vs current date)
        if conversation_state and conversation_state.incident_details:
            incident_date = conversation_state.incident_details.get("incident_date")
            if incident_date:
                risk_factors["delayed_reporting"] = self._check_delayed_reporting(incident_date)

        # Extract policy conditions from context chunks
        if context_chunks:
            risk_factors["policy_conditions"] = self._extract_policy_conditions(context_chunks)

        # Extract waiting periods from context chunks
        if context_chunks:
            risk_factors["waiting_periods"] = self._extract_waiting_periods(context_chunks)

        # Check for incomplete incident description
        if conversation_state and conversation_state.incident_details:
            risk_factors["incomplete_description"] = self._check_incident_completeness(
                conversation_state.incident_details
            )

        # Extract potential processing delays from query
        risk_factors["processing_delays"] = self._extract_processing_delays(query)

        return risk_factors

    def _check_delayed_reporting(self, incident_date_str: str) -> bool:
        """
        Check if the incident was reported with delay.

        Args:
            incident_date_str: Incident date string

        Returns:
            True if reporting is delayed (> 7 days), False otherwise
        """
        try:
            # Try to parse the date
            from datetime import datetime
            incident_date = datetime.strptime(incident_date_str, "%Y-%m-%d")
            current_date = datetime.now()
            days_delayed = (current_date - incident_date).days
            return days_delayed > 7
        except Exception:
            return False

    def _extract_policy_conditions(self, context_chunks: list) -> List[str]:
        """
        Extract policy conditions that could affect risk.

        Args:
            context_chunks: Policy context chunks

        Returns:
            List of policy conditions
        """
        conditions = []
        for chunk in context_chunks:
            chunk_lower = chunk.lower()
            if "condition" in chunk_lower or "must" in chunk_lower or "required" in chunk_lower:
                conditions.append(chunk[:200])  # Take first 200 chars
        return conditions[:5]  # Limit to top 5 conditions

    def _extract_waiting_periods(self, context_chunks: list) -> List[str]:
        """
        Extract waiting periods from policy context.

        Args:
            context_chunks: Policy context chunks

        Returns:
            List of waiting periods
        """
        periods = []
        for chunk in context_chunks:
            chunk_lower = chunk.lower()
            if "waiting period" in chunk_lower or "days" in chunk_lower:
                periods.append(chunk[:200])
        return periods[:3]  # Limit to top 3 periods

    def _check_incident_completeness(self, incident_details: Dict) -> bool:
        """
        Check if incident description is complete.

        Args:
            incident_details: Incident details dictionary

        Returns:
            True if incomplete, False if complete
        """
        required_fields = ["incident_date", "incident_type", "location", "description"]
        for field in required_fields:
            if field not in incident_details or not incident_details[field]:
                return True
        return False

    def _extract_processing_delays(self, query: str) -> List[str]:
        """
        Extract potential processing delays from query.

        Args:
            query: User query

        Returns:
            List of potential delay factors
        """
        delays = []
        query_lower = query.lower()
        if "urgent" in query_lower:
            delays.append("Urgent processing requested")
        if "delay" in query_lower:
            delays.append("User concerned about delays")
        if "weekend" in query_lower or "holiday" in query_lower:
            delays.append("Potential weekend/holiday delay")
        return delays

    def _assess_risk_level(self, risk_factors: Dict) -> str:
        """
        Assess overall risk level based on risk factors.

        Args:
            risk_factors: Dictionary of risk factors

        Returns:
            Risk level: "low", "medium", or "high"
        """
        risk_score = 0

        # Missing documents (each missing doc = 1 point)
        risk_score += len(risk_factors["missing_documents"])

        # Delayed reporting (5 points)
        if risk_factors["delayed_reporting"]:
            risk_score += 5

        # Incomplete description (3 points)
        if risk_factors["incomplete_description"]:
            risk_score += 3

        # Processing delays (2 points each)
        risk_score += len(risk_factors["processing_delays"]) * 2

        # Determine risk level
        if risk_score <= 2:
            return "low"
        elif risk_score <= 5:
            return "medium"
        else:
            return "high"

    def _generate_risk_assessment_report(
        self,
        risk_factors: Dict,
        risk_level: str,
        context_chunks: list,
        shared_state: Optional[SharedState],
        language: str = "en"
    ) -> str:
        """
        Generate comprehensive risk assessment report using LLM.

        Args:
            risk_factors:   Dictionary of risk factors
            risk_level:     Assessed risk level
            context_chunks: Policy context
            shared_state:   Shared state for additional context

        Returns:
            Formatted risk assessment report
        """
        context = self._format_context(context_chunks)

        # Build risk summary
        risk_summary = f"""
RISK LEVEL: {risk_level.upper()}

RISK FACTORS ANALYSIS:
- Missing Documents: {len(risk_factors['missing_documents'])} ({', '.join(risk_factors['missing_documents']) if risk_factors['missing_documents'] else 'None'})
- Delayed Reporting: {'Yes' if risk_factors['delayed_reporting'] else 'No'}
- Incomplete Description: {'Yes' if risk_factors['incomplete_description'] else 'No'}
- Processing Delays: {len(risk_factors['processing_delays'])} ({', '.join(risk_factors['processing_delays']) if risk_factors['processing_delays'] else 'None'})
"""

        system_prompt = self._build_system_prompt(self.PERSONA_EN, self.PERSONA_TA, language)
        prompt = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=context),
            HumanMessage(content=(
                f"Risk Assessment Summary:\n{risk_summary}\n\n"
                "Generate a comprehensive risk assessment report that includes:\n"
                "1. Overall Risk Level (Low/Medium/High)\n"
                "2. Positive Findings (what strengthens the claim)\n"
                "3. Potential Risks (what could complicate processing)\n"
                "4. Specific Recommendations (how to mitigate risks)\n"
                "5. Expected Processing Timeline\n\n"
                "Be objective, constructive, and actionable. "
                "Do NOT determine coverage or eligibility."
            ))
        ]

        return self.llm.invoke(prompt)

    def _update_shared_state(
        self,
        shared_state: SharedState,
        risk_level: str,
        risk_factors: Dict,
        report: str
    ):
        """
        Update shared state with risk assessment results.

        Args:
            shared_state:  SharedState instance to update
            risk_level:    Assessed risk level
            risk_factors:  Risk factors dictionary
            report:        Generated risk assessment report
        """
        shared_state.risk_level = risk_level
        shared_state.risk_factors = [
            f"Missing documents: {len(risk_factors['missing_documents'])}",
            f"Delayed reporting: {risk_factors['delayed_reporting']}",
            f"Incomplete description: {risk_factors['incomplete_description']}",
            f"Processing delays: {len(risk_factors['processing_delays'])}"
        ]
        shared_state.positive_findings = self._extract_positive_findings(risk_factors)
        shared_state.risk_recommendations = self._extract_recommendations(risk_level, risk_factors)
        shared_state.agent_outputs["risk_assessment"] = report

    def _extract_positive_findings(self, risk_factors: Dict) -> List[str]:
        """
        Extract positive findings from risk factors.

        Args:
            risk_factors: Risk factors dictionary

        Returns:
            List of positive findings
        """
        positives = []
        if not risk_factors["missing_documents"]:
            positives.append("All required documents are present")
        if not risk_factors["delayed_reporting"]:
            positives.append("Incident reported promptly")
        if not risk_factors["incomplete_description"]:
            positives.append("Incident description is complete")
        if not risk_factors["processing_delays"]:
            positives.append("No expected processing delays")
        return positives

    def _extract_recommendations(self, risk_level: str, risk_factors: Dict) -> List[str]:
        """
        Extract recommendations based on risk level and factors.

        Args:
            risk_level:    Assessed risk level
            risk_factors: Risk factors dictionary

        Returns:
            List of recommendations
        """
        recommendations = []

        if risk_factors["missing_documents"]:
            recommendations.append(
                f"Upload missing documents: {', '.join(risk_factors['missing_documents'])}"
            )

        if risk_factors["delayed_reporting"]:
            recommendations.append(
                "Provide explanation for delayed reporting to avoid complications"
            )

        if risk_factors["incomplete_description"]:
            recommendations.append(
                "Provide complete incident details including date, type, location, and description"
            )

        if risk_level == "high":
            recommendations.append(
                "Consider expedited processing due to high risk factors"
            )
        elif risk_level == "medium":
            recommendations.append(
                "Standard processing expected, but monitor for additional requirements"
            )
        else:
            recommendations.append(
                "Claim processing should proceed smoothly"
            )

        return recommendations

    def _notify_risk_assessment_complete(self, risk_level: str):
        """
        Notify ClaimGuidanceAgent that risk assessment is complete.

        Args:
            risk_level: Assessed risk level
        """
        if self._communication_bus:
            self._communication_bus.send_request(
                sender="risk_assessment",
                receiver="claim_guidance",
                content={
                    "type": "risk_assessment_complete",
                    "risk_level": risk_level
                }
            )
