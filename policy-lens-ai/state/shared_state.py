from dataclasses import dataclass, field
from typing import Dict, List, Optional, Any, TYPE_CHECKING
from datetime import datetime

if TYPE_CHECKING:
    from models.policy_metadata import PolicyMetadata
    from tracking.claim_tracker import ClaimTracker
    from tracking.reminders import ReminderService


@dataclass
class SharedState:
    """
    Centralized shared state for all agents in the PolicyLens AI system.
    
    Purpose:
        - Provide a single source of truth for all agents
        - Enable information sharing across agents
        - Maintain consistency across the multi-agent system
        - Track workflow progress and agent outputs
    
    This state is shared across all agents and the orchestrator,
    ensuring everyone has access to the same information.
    """
    
    # Session identification
    session_id: str
    created_at: datetime = field(default_factory=datetime.now)
    updated_at: datetime = field(default_factory=datetime.now)

    # Language preference (en or ta)
    language: str = "en"

    # ── Feature extensions ────────────────────────────────────────────────────

    # Policy metadata extracted during ingestion (PolicyMetadata dataclass)
    extracted_policy_metadata: Optional[Any] = None

    # Claim tracker service instance (ClaimTracker)
    claim_tracker: Optional[Any] = None

    # Reminder service instance (ReminderService)
    reminder_service: Optional[Any] = None

    # Legal notice analysis
    legal_notice_text: Optional[str] = None
    legal_notice_summary: Optional[str] = None

    # Rejection letter analysis
    rejection_letter_text: Optional[str] = None
    rejection_analysis_result: Optional[str] = None
    
    # Policy information
    policy_metadata: Dict[str, Any] = field(default_factory=dict)
    policy_id: Optional[str] = None
    policy_type: Optional[str] = None
    
    # RAG context (shared across all agents)
    retrieved_clauses: List[str] = field(default_factory=list)
    last_query: Optional[str] = None
    last_retrieval_time: Optional[datetime] = None
    
    # Agent outputs (shared and reusable)
    coverage_result: Optional[str] = None
    eligibility_result: Optional[str] = None
    policy_explanation: Optional[str] = None
    claim_guidance: Optional[str] = None
    
    # Coverage analysis details
    covered_items: List[str] = field(default_factory=list)
    excluded_items: List[str] = field(default_factory=list)
    coverage_conditions: Dict[str, Any] = field(default_factory=dict)
    
    # Claim status and workflow
    claim_status: str = "not_initiated"  # not_initiated, initiated, in_progress, submitted, approved, rejected
    claim_eligibility: Optional[str] = None  # ELIGIBLE, NOT_ELIGIBLE, REQUIRES_FURTHER_INFORMATION
    claim_reasoning: Optional[str] = None
    
    # Incident details
    incident_type: Optional[str] = None
    incident_description: Optional[str] = None
    incident_date: Optional[datetime] = None
    incident_location: Optional[str] = None
    
    # Document tracking
    uploaded_documents: List[str] = field(default_factory=list)
    required_documents: List[str] = field(default_factory=list)
    collected_documents: List[str] = field(default_factory=list)
    missing_documents: List[str] = field(default_factory=list)
    duplicate_documents: List[str] = field(default_factory=list)
    invalid_documents: List[str] = field(default_factory=list)
    
    # Document verification
    verification_status: str = "pending"  # pending, complete, incomplete, complete_with_duplicates, incomplete_with_duplicates
    verification_report: Optional[str] = None
    
    # Risk assessment
    risk_score: Optional[float] = None
    risk_level: Optional[str] = None  # low, medium, high
    risk_factors: List[str] = field(default_factory=list)
    positive_findings: List[str] = field(default_factory=list)
    risk_recommendations: List[str] = field(default_factory=list)
    risk_assessment_timestamp: Optional[datetime] = None
    
    # User intent and context
    current_intent: Optional[str] = None
    current_topic: Optional[str] = None
    conversation_summary: Optional[str] = None
    
    # Workflow management
    current_workflow_step: str = "initiated"
    workflow_history: List[Dict[str, Any]] = field(default_factory=list)
    completed_steps: List[str] = field(default_factory=list)
    
    # Agent execution tracking
    agent_execution_order: List[str] = field(default_factory=list)
    agent_outputs: Dict[str, str] = field(default_factory=dict)
    
    # Confidence scores
    confidence_scores: Dict[str, float] = field(default_factory=dict)
    
    def update_policy_metadata(self, metadata: Dict[str, Any]):
        """Update policy metadata."""
        self.policy_metadata.update(metadata)
        self.updated_at = datetime.now()
    
    def set_retrieved_clauses(self, clauses: List[str], query: str):
        """Set the retrieved clauses from RAG."""
        self.retrieved_clauses = clauses
        self.last_query = query
        self.last_retrieval_time = datetime.now()
        self.updated_at = datetime.now()
    
    def set_coverage_result(self, result: str, covered: List[str], excluded: List[str], conditions: Dict[str, Any] = None):
        """Set coverage analysis result."""
        self.coverage_result = result
        self.covered_items = covered
        self.excluded_items = excluded
        if conditions:
            self.coverage_conditions.update(conditions)
        self.agent_outputs["coverage_analysis"] = result
        self.updated_at = datetime.now()
    
    def set_eligibility_result(self, result: str, reasoning: str):
        """Set claim eligibility result."""
        self.eligibility_result = result
        self.claim_eligibility = result
        self.claim_reasoning = reasoning
        self.agent_outputs["claim_eligibility"] = result
        self.updated_at = datetime.now()
    
    def set_incident_details(self, incident_type: str, description: str, date: Optional[datetime] = None, location: Optional[str] = None):
        """Set incident details."""
        self.incident_type = incident_type
        self.incident_description = description
        self.incident_date = date or datetime.now()
        self.incident_location = location
        self.updated_at = datetime.now()
    
    def add_document(self, document: str, document_type: str = "uploaded"):
        """Add a document to the appropriate list."""
        if document_type == "uploaded" and document not in self.uploaded_documents:
            self.uploaded_documents.append(document)
        elif document_type == "required" and document not in self.required_documents:
            self.required_documents.append(document)
        elif document_type == "collected" and document not in self.collected_documents:
            self.collected_documents.append(document)
        self.updated_at = datetime.now()
    
    def set_claim_status(self, status: str):
        """Update claim status."""
        self.claim_status = status
        self.workflow_history.append({
            "step": "claim_status_update",
            "status": status,
            "timestamp": datetime.now().isoformat()
        })
        self.updated_at = datetime.now()
    
    def set_workflow_step(self, step: str):
        """Set current workflow step."""
        if step not in self.completed_steps:
            self.completed_steps.append(step)
        self.current_workflow_step = step
        self.workflow_history.append({
            "step": step,
            "timestamp": datetime.now().isoformat()
        })
        self.updated_at = datetime.now()
    
    def record_agent_execution(self, agent_name: str, output: str):
        """Record that an agent was executed."""
        if agent_name not in self.agent_execution_order:
            self.agent_execution_order.append(agent_name)
        self.agent_outputs[agent_name] = output
        self.updated_at = datetime.now()
    
    def set_confidence_score(self, metric: str, score: float):
        """Set a confidence score for a metric."""
        self.confidence_scores[metric] = score
        self.updated_at = datetime.now()
    
    def set_risk_assessment(self, score: float, factors: List[str]):
        """Set risk assessment (legacy method for backward compatibility)."""
        self.risk_score = score
        self.risk_factors = factors
        self.updated_at = datetime.now()
    
    def set_verification_status(self, status: str, report: Optional[str] = None):
        """Set document verification status."""
        self.verification_status = status
        if report:
            self.verification_report = report
        self.updated_at = datetime.now()
    
    def set_risk_level(self, level: str, factors: List[str], positives: List[str], recommendations: List[str]):
        """Set risk assessment level and details."""
        self.risk_level = level
        self.risk_factors = factors
        self.positive_findings = positives
        self.risk_recommendations = recommendations
        self.risk_assessment_timestamp = datetime.now()
        self.updated_at = datetime.now()
    
    def set_intent(self, intent: str, topic: Optional[str] = None):
        """Set current user intent."""
        self.current_intent = intent
        if topic:
            self.current_topic = topic
        self.updated_at = datetime.now()
    
    def get_coverage_summary(self) -> Dict[str, Any]:
        """Get a summary of coverage information."""
        return {
            "covered": self.covered_items,
            "excluded": self.excluded_items,
            "conditions": self.coverage_conditions,
            "result": self.coverage_result
        }
    
    def get_claim_summary(self) -> Dict[str, Any]:
        """Get a summary of claim information."""
        return {
            "status": self.claim_status,
            "eligibility": self.claim_eligibility,
            "reasoning": self.claim_reasoning,
            "incident_type": self.incident_type,
            "incident_description": self.incident_description
        }
    
    def get_document_status(self) -> Dict[str, List[str]]:
        """Get document collection status."""
        return {
            "uploaded": self.uploaded_documents,
            "required": self.required_documents,
            "collected": self.collected_documents,
            "missing": self.missing_documents,
            "duplicates": self.duplicate_documents,
            "invalid": self.invalid_documents
        }
    
    def get_verification_status(self) -> Dict[str, Any]:
        """Get document verification status."""
        return {
            "status": self.verification_status,
            "report": self.verification_report,
            "uploaded_count": len(self.uploaded_documents),
            "required_count": len(self.required_documents),
            "missing_count": len(self.missing_documents)
        }
    
    def get_risk_assessment(self) -> Dict[str, Any]:
        """Get risk assessment details."""
        return {
            "level": self.risk_level,
            "score": self.risk_score,
            "factors": self.risk_factors,
            "positive_findings": self.positive_findings,
            "recommendations": self.risk_recommendations,
            "timestamp": self.risk_assessment_timestamp.isoformat() if self.risk_assessment_timestamp else None
        }
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert shared state to dictionary for serialization."""
        return {
            "session_id": self.session_id,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "policy_metadata": self.policy_metadata,
            "policy_id": self.policy_id,
            "policy_type": self.policy_type,
            "retrieved_clauses": self.retrieved_clauses,
            "last_query": self.last_query,
            "last_retrieval_time": self.last_retrieval_time.isoformat() if self.last_retrieval_time else None,
            "coverage_result": self.coverage_result,
            "eligibility_result": self.eligibility_result,
            "policy_explanation": self.policy_explanation,
            "claim_guidance": self.claim_guidance,
            "covered_items": self.covered_items,
            "excluded_items": self.excluded_items,
            "coverage_conditions": self.coverage_conditions,
            "claim_status": self.claim_status,
            "claim_eligibility": self.claim_eligibility,
            "claim_reasoning": self.claim_reasoning,
            "incident_type": self.incident_type,
            "incident_description": self.incident_description,
            "incident_date": self.incident_date.isoformat() if self.incident_date else None,
            "incident_location": self.incident_location,
            "uploaded_documents": self.uploaded_documents,
            "required_documents": self.required_documents,
            "collected_documents": self.collected_documents,
            "missing_documents": self.missing_documents,
            "duplicate_documents": self.duplicate_documents,
            "invalid_documents": self.invalid_documents,
            "verification_status": self.verification_status,
            "verification_report": self.verification_report,
            "risk_score": self.risk_score,
            "risk_level": self.risk_level,
            "risk_factors": self.risk_factors,
            "positive_findings": self.positive_findings,
            "risk_recommendations": self.risk_recommendations,
            "risk_assessment_timestamp": self.risk_assessment_timestamp.isoformat() if self.risk_assessment_timestamp else None,
            "current_intent": self.current_intent,
            "current_topic": self.current_topic,
            "conversation_summary": self.conversation_summary,
            "current_workflow_step": self.current_workflow_step,
            "workflow_history": self.workflow_history,
            "completed_steps": self.completed_steps,
            "agent_execution_order": self.agent_execution_order,
            "agent_outputs": self.agent_outputs,
            "confidence_scores": self.confidence_scores,
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "SharedState":
        """Recreate SharedState from dictionary."""
        data["created_at"] = datetime.fromisoformat(data["created_at"])
        data["updated_at"] = datetime.fromisoformat(data["updated_at"])
        if data.get("last_retrieval_time"):
            data["last_retrieval_time"] = datetime.fromisoformat(data["last_retrieval_time"])
        if data.get("incident_date"):
            data["incident_date"] = datetime.fromisoformat(data["incident_date"])
        return cls(**data)
