import logging
import uuid
from datetime import datetime
from typing import Optional

from rag.rag_pipeline import RAGPipeline
from rag.embedder import Embedder
from rag.vector_store import VectorStore
from llm.llm_client import LLMClient
from ingestion.errors import VectorStoreEmptyError
from memory.memory_manager import MemoryManager
from memory.conversation_state import ConversationState
from communication.communication_bus import CommunicationBus
from state.state_manager import StateManager
from state.shared_state import SharedState

logger = logging.getLogger(__name__)


class OrchestratorAgent:
    """
    The central coordinator of PolicyLens AI.

    Responsibilities:
    1. Receive the user's question
    2. Retrieve top-5 relevant policy chunks via the RAG pipeline
    3. Classify the question into one of four categories
    4. Route to the correct specialist agent
    5. Return the specialist's response to the user

    The Orchestrator is the ONLY component the user interacts with directly.
    All complexity (RAG retrieval, agent selection, error handling) is hidden
    behind the single method: process_query(query).

    Think of it as an air traffic controller — it doesn't fly the planes,
    it decides which runway (agent) each plane (query) should use.

    Requirements: 3.1–3.8, 9.2, 9.3, 9.4, 9.5
    """

    # All valid intent categories — expanded to support new agents
    VALID_CATEGORIES = {
        "policy_explanation",
        "coverage_analysis",
        "claim_eligibility",
        "claim_guidance",
        "document_verification",
        "risk_assessment",
        "multi_step_claim",
        # New intents
        "policy_tracking",
        "claim_tracking",
        "rejection_analysis",
        "legal_notice",
        "reminder_query",
        "language_preference",
    }

    # Safe fallback when classification fails
    _CLARIFICATION_MESSAGE = (
        "I wasn't able to understand your question. "
        "Please rephrase it. You can ask about:\n"
        "- Policy terms and what they mean\n"
        "- What your policy covers or excludes\n"
        "- Whether your incident qualifies for a claim\n"
        "- How to file a claim step by step\n"
        "- Your policy number, expiry date, premium\n"
        "- Claim status and pending documents\n"
        "- Rejection letter analysis\n"
        "- Court or legal notice summaries\n"
        "- Upcoming deadlines and reminders"
    )

    def __init__(
        self,
        embedder: Embedder,
        vector_store: VectorStore,
        llm_client: LLMClient,
        policy_explanation_agent,
        coverage_analysis_agent,
        claim_eligibility_agent,
        claim_guidance_agent,
        document_verification_agent=None,
        risk_assessment_agent=None,
        policy_tracker_agent=None,
        claim_tracking_agent=None,
        rejection_analysis_agent=None,
        legal_notice_agent=None,
        reminder_agent=None,
        memory_manager: Optional[MemoryManager] = None,
        communication_bus: Optional[CommunicationBus] = None,
        state_manager: Optional[StateManager] = None,
        top_k: int = 5,
    ):
        """
        All dependencies are injected — not created here.
        This makes the Orchestrator fully testable with mocks.

        Args:
            embedder, vector_store: shared instances (same as ingestion path)
            llm_client:             shared LLMClient for classification
            *_agent:                specialist agents
            memory_manager:         Optional MemoryManager for conversation state
            communication_bus:     Optional CommunicationBus for agent-to-agent messaging
            state_manager:          Optional StateManager for shared state
            top_k:                  number of RAG chunks to retrieve
        """
        self.rag_pipeline = RAGPipeline(embedder=embedder, vector_store=vector_store)
        self.llm = llm_client
        self.memory_manager = memory_manager or MemoryManager()
        self.communication_bus = communication_bus or CommunicationBus()
        self.state_manager = state_manager or StateManager()
        self.top_k = top_k

        # Agent registry — maps category name to agent instance
        self._agent_map = {
            "policy_explanation": policy_explanation_agent,
            "coverage_analysis": coverage_analysis_agent,
            "claim_eligibility": claim_eligibility_agent,
            "claim_guidance": claim_guidance_agent,
        }

        # Add optional agents if provided
        if document_verification_agent:
            self._agent_map["document_verification"] = document_verification_agent
        if risk_assessment_agent:
            self._agent_map["risk_assessment"] = risk_assessment_agent
        if policy_tracker_agent:
            self._agent_map["policy_tracking"] = policy_tracker_agent
        if claim_tracking_agent:
            self._agent_map["claim_tracking"] = claim_tracking_agent
        if rejection_analysis_agent:
            self._agent_map["rejection_analysis"] = rejection_analysis_agent
        if legal_notice_agent:
            self._agent_map["legal_notice"] = legal_notice_agent
        if reminder_agent:
            self._agent_map["reminder_query"] = reminder_agent

        # Register agents with communication bus
        self._register_agents_for_communication()

    def _register_agents_for_communication(self):
        """Register all agents with the communication bus for agent-to-agent messaging."""
        for agent_name, agent in self._agent_map.items():
            agent.set_communication_handler(self._create_agent_handler(agent))
            agent.set_communication_bus(self.communication_bus)
            self.communication_bus.register_agent(agent_name, agent.handle_message)

    def _create_agent_handler(self, agent):
        """
        Create a message handler for an agent.
        
        This handler processes incoming messages from other agents.
        Currently, agents can request term explanations from PolicyExplanationAgent.
        
        Args:
            agent: The agent instance
        
        Returns:
            Handler function for processing messages
        """
        def handler(message):
            from communication.message import MessageType, AgentMessage
            
            # Handle term explanation requests
            if message.message_type == MessageType.REQUEST and message.content.get("type") == "term_explanation":
                if agent.agent_name == "policy_explanation":
                    term = message.content.get("term")
                    if term:
                        # Generate explanation using the agent's LLM
                        explanation_prompt = [
                            SystemMessage(content=agent.PERSONA),
                            HumanMessage(content=f"Explain the insurance term: {term}")
                        ]
                        explanation = agent.llm.invoke(explanation_prompt)
                        
                        return AgentMessage(
                            sender=agent.agent_name,
                            receiver=message.sender,
                            message_type=MessageType.RESPONSE,
                            content={"type": "term_explanation", "term": term, "explanation": explanation},
                            timestamp=datetime.now(),
                            message_id=str(uuid.uuid4()),
                            in_reply_to=message.message_id,
                        )
            
            # Default: no response
            return None
        
        return handler

    def process_query(self, query: str, session_id: Optional[str] = None, language: str = "en") -> tuple:
        """
        End-to-end query processing pipeline with memory, shared state, and intelligent workflow.

        Args:
            query:      the user's natural language question
            session_id: optional session identifier for memory continuity

        Returns:
            tuple: (response_str, retrieved_chunks, session_id)
                   response_str    — the specialist agent's answer
                   retrieved_chunks — the top-k chunks used (for PrettyPrinter)
                   session_id      — the session identifier for continuity

        Process:
            1. Get or create conversation state and shared state
            2. Retrieve top-k policy chunks via RAGPipeline
            3. Analyze user intent deeply
            4. Determine optimal agent execution plan
            5. Execute agent chain with output reuse
            6. Update shared state with agent outputs
            7. Return response + chunks + session_id

        Error handling (Property 16):
            All specialist agent exceptions are caught here.
            The Orchestrator NEVER lets an agent exception reach the user as
            a stack trace. It logs it with a timestamp and returns a safe message.
        """
        # Step 1: Get or create conversation state and shared state
        conversation_state = self.memory_manager.get_or_create_session(session_id)
        shared_state = self.state_manager.get_or_create_state(session_id)
        session_id = conversation_state.session_id
        # Store language in shared state so agents can access it
        shared_state.language = language

        # Step 2: Retrieve relevant policy context
        try:
            retrieved_chunks = self.rag_pipeline.query(query, top_k=self.top_k)
        except VectorStoreEmptyError:
            return (
                "No policy document has been loaded. "
                "Please ingest a PDF first using the 'ingest' command.",
                [],
                session_id,
            )

        # Extract chunk texts for passing to agents
        chunk_texts = [chunk["text"] for chunk in retrieved_chunks]
        conversation_state.last_retrieved_chunks = chunk_texts
        
        # Update shared state with retrieved clauses
        shared_state.set_retrieved_clauses(chunk_texts, query)

        # Step 3: Detect language preference from query (only override if user explicitly asks)
        language = self._detect_language_preference(query, conversation_state, language)
        shared_state.language = language

        # Step 4: Analyze intent and determine execution plan
        category = self._classify(query, chunk_texts)
        conversation_state.update_intent(category)
        shared_state.set_intent(category)

        # Handle language_preference intent directly
        if category == "language_preference":
            response = self._handle_language_preference(query, conversation_state, shared_state, language)
            return response, retrieved_chunks, session_id

        # Step 5: Handle unclassifiable queries
        if category not in self.VALID_CATEGORIES:
            clarification = self._CLARIFICATION_MESSAGE if language == "en" else (
                "உங்கள் கேள்வியை புரிந்துகொள்ள முடியவில்லை. "
                "தயவுசெய்து மீண்டும் கேளுங்கள். நீங்கள் கேட்கலாம்:\n"
                "- பாலிசி விதிமுறைகள் மற்றும் அவற்றின் அர்த்தம்\n"
                "- உங்கள் பாலிசி என்ன காப்பீடு தருகிறது\n"
                "- உங்கள் சம்பவம் கோரிக்கைக்கு தகுதியானதா\n"
                "- இழப்பீட்டு கோரிக்கை எப்படி தாக்கல் செய்வது"
            )
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", clarification, "orchestrator")
            return clarification, retrieved_chunks, session_id

        # Step 6: Determine optimal execution plan (intelligent workflow)
        execution_plan = self._determine_execution_plan(category, shared_state, query)

        # Step 7: Execute agent chain
        responses = []
        for agent_category in execution_plan:
            agent = self._agent_map[agent_category]
            shared_state.set_workflow_step(f"executing_{agent_category}")
            
            try:
                # Check if we can reuse previous output
                if agent_category in shared_state.agent_outputs and self._can_reuse_output(agent_category, shared_state):
                    response = shared_state.agent_outputs[agent_category]
                    logger.info(f"Reusing cached output for {agent_category}")
                else:
                    response = agent.run(query=query, context_chunks=chunk_texts, conversation_state=conversation_state, shared_state=shared_state, language=language)
                    shared_state.record_agent_execution(agent_category, response)
                
                responses.append((agent_category, response))
                shared_state.set_workflow_step(f"completed_{agent_category}")
                
            except Exception as e:
                # Catch all agent exceptions — log with timestamp, return safe message
                timestamp = datetime.now().isoformat()
                logger.error(
                    "[%s] Agent '%s' raised an exception: %s: %s",
                    timestamp,
                    agent_category,
                    type(e).__name__,
                    str(e),
                )
                error_message = (
                    f"I encountered an error processing your request. "
                    f"Please try again. (Error reference: {timestamp})"
                )
                conversation_state.add_message("user", query)
                conversation_state.add_message("agent", error_message, "orchestrator")
                shared_state.set_workflow_step(f"error_{agent_category}")
                return error_message, retrieved_chunks, session_id

        # Step 8: Format and return final response
        final_response = self._format_multi_agent_response(responses, category)
        return final_response, retrieved_chunks, session_id

    def _detect_language_preference(self, query: str, conversation_state, language: str) -> str:
        """Detect if the user is requesting a language change in query, otherwise use requested language."""
        q = query.lower()
        # Only override the requested language if the user EXPLICITLY asks to switch
        if any(kw in q for kw in ("பதில் தமிழில்", "தமிழில் பதில்", "தமிழில் சொல்")):
            lang = "ta"
        elif any(kw in q for kw in ("answer in english", "reply in english", "respond in english")):
            lang = "en"
        else:
            # Always honour the language sent by the frontend (user's selected language)
            lang = language if language in ("en", "ta") else (getattr(conversation_state, "preferred_language", "en") if conversation_state else "en")

        if conversation_state:
            conversation_state.preferred_language = lang
        return lang

    def _handle_language_preference(self, query: str, conversation_state, shared_state, language: str) -> str:
        """Acknowledge a language preference change."""
        if language == "ta":
            response = "சரி! இனி நான் தமிழில் பதில் அளிப்பேன். உங்கள் கேள்வியை கேளுங்கள்."
        else:
            response = "Sure! I will now respond in English. Please ask your question."
        if conversation_state:
            conversation_state.add_message("user", query)
            conversation_state.add_message("agent", response, "orchestrator")
        return response

    def _classify(self, query: str, chunks: list) -> str:
        """
        Fast keyword-based classification — no LLM call needed.
        Falls back to 'policy_explanation' for anything unrecognised.
        """
        q = query.lower()

        # Language preference
        if any(k in q for k in ("tamil", "தமிழ்", "english", "language", "மொழி")):
            if any(k in q for k in ("respond", "reply", "answer", "பதில்", "சொல்")):
                return "language_preference"

        # Rejection / appeal
        if any(k in q for k in ("reject", "denied", "denial", "appeal", "நிராகரி")):
            return "rejection_analysis"

        # Legal notice
        if any(k in q for k in ("legal", "court", "arbitration", "notice", "lawsuit", "சட்ட", "நீதிமன்றம்")):
            return "legal_notice"

        # Claim tracking
        if any(k in q for k in ("claim status", "my claim", "claim progress", "கோரல் நிலை", "என் கோரல்")):
            return "claim_tracking"

        # Reminders / deadlines
        if any(k in q for k in ("reminder", "deadline", "due date", "expir", "renew", "நினைவூட்டல்", "காலக்கெடு")):
            return "reminder_query"

        # Policy tracking (metadata)
        if any(k in q for k in ("policy number", "premium", "insurer", "expiry date", "start date", "nominee",
                                 "பாலிசி எண்", "பிரீமியம்", "காலாவதி")):
            return "policy_tracking"

        # Claim eligibility
        if any(k in q for k in ("eligible", "qualify", "covered for", "can i claim", "தகுதி", "கோரல் செய்யலாமா")):
            return "claim_eligibility"

        # Claim guidance / how to file
        if any(k in q for k in ("how to file", "how to claim", "steps", "process", "submit claim",
                                 "எப்படி தாக்கல்", "கோரல் செய்வது எப்படி")):
            return "claim_guidance"

        # Document verification
        if any(k in q for k in ("document", "required doc", "what doc", "ஆவணம்", "என்ன ஆவணம்")):
            return "document_verification"

        # Coverage / exclusions
        if any(k in q for k in ("cover", "exclud", "not covered", "benefit", "கவரேஜ்", "விலக்கு", "நன்மை")):
            return "coverage_analysis"

        # Risk
        if any(k in q for k in ("risk", "ஆபத்து")):
            return "risk_assessment"

        # Default: explain the policy term/clause
        return "policy_explanation"

    def _determine_execution_plan(self, category: str, shared_state: SharedState, query: str) -> list:
        """
        Build a minimal execution plan based on intent.

        Design principle: invoke the FEWEST agents needed to answer the query.
        Downstream agents (DocumentVerification, RiskAssessment, ClaimGuidance)
        are NEVER added automatically — they only run when the intent explicitly
        requires them or the user is doing a full multi_step_claim.

        Routing table:
          policy_explanation   → [policy_explanation]
          coverage_analysis    → [coverage_analysis]
          claim_eligibility    → [coverage_analysis, claim_eligibility]
          document_verification→ [document_verification]
          risk_assessment      → [risk_assessment]
          claim_guidance       → [claim_guidance]
          multi_step_claim     → [coverage_analysis, claim_eligibility,
                                   document_verification, risk_assessment, claim_guidance]

        Args:
            category:     classified intent
            shared_state: current shared state (used to skip already-run agents)
            query:        user query (unused here, kept for future keyword overrides)

        Returns:
            list: ordered agent names to execute
        """
        # --- Static routing table -------------------------------------------
        # Each intent maps to the minimum required agent chain.
        # multi_step_claim is the only intent that triggers the full pipeline.
        ROUTING_TABLE = {
            "policy_explanation":    ["policy_explanation"],
            "coverage_analysis":     ["coverage_analysis"],
            "claim_eligibility":     ["claim_eligibility"],
            "document_verification": ["document_verification"],
            "risk_assessment":       ["risk_assessment"],
            "claim_guidance":        ["claim_guidance"],
            "multi_step_claim":      ["coverage_analysis", "claim_eligibility", "claim_guidance"],
            "policy_tracking":       ["policy_tracking"],
            "claim_tracking":        ["claim_tracking"],
            "rejection_analysis":    ["rejection_analysis"],
            "legal_notice":          ["legal_notice"],
            "reminder_query":        ["reminder_query"],
        }

        plan = ROUTING_TABLE.get(category, [category])

        # Remove agents that are not registered (e.g. optional agents not injected)
        plan = [a for a in plan if a in self._agent_map]

        # Skip agents whose output is already cached in shared_state for this session
        # (avoids re-running coverage_analysis if it was done earlier in the same session)
        plan = [
            a for a in plan
            if a not in shared_state.agent_outputs or not self._can_reuse_output(a, shared_state)
        ]

        # Always keep at least one agent — fall back to primary category
        if not plan:
            primary = ROUTING_TABLE.get(category, [category])[0]
            if primary in self._agent_map:
                plan = [primary]

        logger.info("Execution plan: %s", plan)
        return plan

    def _can_reuse_output(self, agent_category: str, shared_state: SharedState) -> bool:
        """
        Determine if a previous agent output can be reused.
        
        Args:
            agent_category: The agent category to check
            shared_state:   Current shared state
        
        Returns:
            bool: True if output can be reused, False otherwise
        """
        # Don't reuse if the query has changed significantly
        if shared_state.last_query and shared_state.last_retrieval_time:
            time_since_last = (datetime.now() - shared_state.last_retrieval_time).total_seconds()
            # Reuse if within 5 minutes
            if time_since_last > 300:
                return False
        
        # Reuse if output exists and is recent
        return agent_category in shared_state.agent_outputs

    def _format_multi_agent_response(self, responses: list, primary_category: str) -> str:
        """
        Format responses from multiple agents into a coherent response.
        
        Args:
            responses:         List of (agent_category, response) tuples
            primary_category:   The primary agent category
        
        Returns:
            str: Formatted combined response
        """
        if len(responses) == 1:
            return responses[0][1]
        
        # Multiple agents were called - combine intelligently
        formatted_parts = []
        
        for agent_category, response in responses:
            if agent_category == primary_category:
                # Primary agent response goes first
                formatted_parts.append(response)
            else:
                # Secondary agent responses are contextual
                if agent_category == "coverage_analysis":
                    formatted_parts.append(f"\n\n[Coverage Context]\n{response}")
                elif agent_category == "claim_eligibility":
                    formatted_parts.append(f"\n\n[Eligibility Assessment]\n{response}")
                elif agent_category == "policy_explanation":
                    formatted_parts.append(f"\n\n[Term Definitions]\n{response}")
                elif agent_category == "document_verification":
                    formatted_parts.append(f"\n\n[Document Verification]\n{response}")
                elif agent_category == "risk_assessment":
                    formatted_parts.append(f"\n\n[Risk Assessment]\n{response}")
                elif agent_category == "rejection_analysis":
                    formatted_parts.append(f"\n\n[Rejection Analysis]\n{response}")
                elif agent_category == "legal_notice":
                    formatted_parts.append(f"\n\n[Legal Notice Summary]\n{response}")
                elif agent_category == "policy_tracking":
                    formatted_parts.append(f"\n\n[Policy Information]\n{response}")
                elif agent_category == "claim_tracking":
                    formatted_parts.append(f"\n\n[Claim Status]\n{response}")
                elif agent_category == "reminder_query":
                    formatted_parts.append(f"\n\n[Reminders]\n{response}")
        
        return "\n".join(formatted_parts)
