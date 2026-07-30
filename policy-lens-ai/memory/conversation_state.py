from datetime import datetime
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, field


@dataclass
class ConversationState:
    """
    Tracks the complete state of a user conversation session.
    
    This state object is shared across all agents and the orchestrator,
    enabling memory-aware, context-aware interactions.
    
    Purpose:
        - Maintain conversation history across multiple exchanges
        - Track entities (policy, vehicle, incident details)
        - Monitor workflow progress (where are we in the claim process?)
        - Store agent outputs for reuse
        - Enable contextual continuity
    """
    
    # Session identification
    session_id: str
    created_at: datetime = field(default_factory=datetime.now)
    updated_at: datetime = field(default_factory=datetime.now)
    
    # User identification (optional, for long-term memory)
    user_id: Optional[str] = None
    policy_id: Optional[str] = None
    
    # Conversation history
    message_history: List[Dict[str, Any]] = field(default_factory=list)
    
    # Current context and intent
    current_intent: Optional[str] = None  # "policy_explanation", "claim_assessment", etc.
    current_topic: Optional[str] = None   # "deductible", "flood_damage", "theft", etc.
    
    # Insurance-specific entities
    incident_details: Dict[str, Any] = field(default_factory=dict)
    policy_entities: Dict[str, Any] = field(default_factory=dict)
    
    # Workflow state
    workflow_step: str = "initiated"  # "initiated", "document_collection", "ready_to_submit", "completed"
    collected_documents: List[str] = field(default_factory=list)
    
    # Agent outputs (for reuse and reference)
    last_coverage_analysis: Optional[str] = None
    last_eligibility_result: Optional[str] = None
    last_policy_explanation: Optional[str] = None
    last_claim_guidance: Optional[str] = None
    
    # RAG context
    last_retrieved_chunks: List[str] = field(default_factory=list)

    # Extended memory for new features
    preferred_language: str = "en"
    current_claim_id: Optional[str] = None
    legal_notice_path: Optional[str] = None
    rejection_letter_path: Optional[str] = None
    policy_metadata_loaded: bool = False
    reminder_ids: List[str] = field(default_factory=list)
    
    # Metadata
    query_count: int = 0
    agent_calls: Dict[str, int] = field(default_factory=dict)
    
    def add_message(self, role: str, content: str, agent_name: Optional[str] = None):
        """Add a message to conversation history"""
        self.message_history.append({
            "role": role,
            "content": content,
            "timestamp": datetime.now().isoformat(),
            "agent_name": agent_name
        })
        self.updated_at = datetime.now()
    
    def update_intent(self, intent: str, topic: Optional[str] = None):
        """Update current intent and topic"""
        self.current_intent = intent
        if topic:
            self.current_topic = topic
        self.updated_at = datetime.now()
    
    def set_incident_details(self, details: Dict[str, Any]):
        """Store incident-specific information"""
        self.incident_details.update(details)
        self.updated_at = datetime.now()
    
    def set_policy_entities(self, entities: Dict[str, Any]):
        """Store policy-specific entities"""
        self.policy_entities.update(entities)
        self.updated_at = datetime.now()
    
    def add_document(self, document: str):
        """Add a document to the collected documents list"""
        if document not in self.collected_documents:
            self.collected_documents.append(document)
        self.updated_at = datetime.now()
    
    def set_workflow_step(self, step: str):
        """Update the current workflow step"""
        self.workflow_step = step
        self.updated_at = datetime.now()
    
    def record_agent_call(self, agent_name: str):
        """Record that an agent was called"""
        self.agent_calls[agent_name] = self.agent_calls.get(agent_name, 0) + 1
        self.query_count += 1
        self.updated_at = datetime.now()
    
    def set_agent_output(self, agent_name: str, output: str):
        """Store the output from an agent for potential reuse"""
        if agent_name == "coverage_analysis":
            self.last_coverage_analysis = output
        elif agent_name == "claim_eligibility":
            self.last_eligibility_result = output
        elif agent_name == "policy_explanation":
            self.last_policy_explanation = output
        elif agent_name == "claim_guidance":
            self.last_claim_guidance = output
        self.updated_at = datetime.now()
    
    def get_recent_context(self, limit: int = 5) -> List[Dict[str, Any]]:
        """Get the most recent messages from conversation history"""
        return self.message_history[-limit:]
    
    def get_conversation_summary(self) -> str:
        """Generate a brief summary of the conversation so far"""
        if not self.message_history:
            return "No conversation history yet."
        
        summary_parts = []
        if self.current_intent:
            summary_parts.append(f"Current intent: {self.current_intent}")
        if self.current_topic:
            summary_parts.append(f"Topic: {self.current_topic}")
        if self.incident_details:
            summary_parts.append(f"Incident details: {len(self.incident_details)} fields")
        if self.workflow_step != "initiated":
            summary_parts.append(f"Workflow step: {self.workflow_step}")
        if self.collected_documents:
            summary_parts.append(f"Documents collected: {len(self.collected_documents)}")
        
        return ". ".join(summary_parts) if summary_parts else "Conversation started."
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert state to dictionary for serialization"""
        return {
            "session_id": self.session_id,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "user_id": self.user_id,
            "policy_id": self.policy_id,
            "message_history": self.message_history,
            "current_intent": self.current_intent,
            "current_topic": self.current_topic,
            "incident_details": self.incident_details,
            "policy_entities": self.policy_entities,
            "workflow_step": self.workflow_step,
            "collected_documents": self.collected_documents,
            "last_coverage_analysis": self.last_coverage_analysis,
            "last_eligibility_result": self.last_eligibility_result,
            "last_policy_explanation": self.last_policy_explanation,
            "last_claim_guidance": self.last_claim_guidance,
            "last_retrieved_chunks": self.last_retrieved_chunks,
            "query_count": self.query_count,
            "agent_calls": self.agent_calls,
        }
    
    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "ConversationState":
        """Recreate ConversationState from dictionary"""
        data["created_at"] = datetime.fromisoformat(data["created_at"])
        data["updated_at"] = datetime.fromisoformat(data["updated_at"])
        return cls(**data)
