import logging
import uuid
from datetime import datetime
from typing import Optional
from langchain_core.messages import SystemMessage, HumanMessage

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
    }

    # Safe fallback when classification fails
    _CLARIFICATION_MESSAGE = (
        "I wasn't able to understand your question. "
        "Please rephrase it. You can ask about:\n"
        "- Policy terms and what they mean\n"
        "- What your policy covers or excludes\n"
        "- Whether your incident qualifies for a claim\n"
        "- How to file a claim step by step"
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

        # Add new agents if provided
        if document_verification_agent:
            self._agent_map["document_verification"] = document_verification_agent
        if risk_assessment_agent:
            self._agent_map["risk_assessment"] = risk_assessment_agent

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

        # Step 3: Analyze intent and determine execution plan
        category = self._classify(query, chunk_texts)
        conversation_state.update_intent(category)
        shared_state.set_intent(category)

        # Step 4: Handle unclassifiable queries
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

        # Step 5: Determine optimal execution plan (intelligent workflow)
        execution_plan = self._determine_execution_plan(category, shared_state, query)

        # Step 6: Execute agent chain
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

        # Step 7: Format and return final response
        final_response = self._format_multi_agent_response(responses, category)
        return final_response, retrieved_chunks, session_id

    def _classify(self, query: str, chunks: list) -> str:
        """
        Classify the query into one of 7 intent categories.

        Expanded from 4 to 7 categories to support precise agent routing.
        The LLM is given strict definitions and examples to avoid
        over-classifying simple questions as multi_step_claim.

        Args:
            query:  the user's question
            chunks: retrieved policy chunks (not used in prompt but available)

        Returns:
            str: one of the 7 valid category strings, always
        """
        classification_prompt = [
            SystemMessage(content=(
                "You are a query classifier for an insurance assistant. "
                "Classify the user's question into EXACTLY ONE of these categories:\n"
                "policy_explanation\n"
                "coverage_analysis\n"
                "claim_eligibility\n"
                "document_verification\n"
                "risk_assessment\n"
                "claim_guidance\n"
                "multi_step_claim\n\n"
                "Definitions:\n"
                "- policy_explanation: user wants to understand what a policy term or clause means\n"
                "- coverage_analysis: user asks what is covered or excluded under the policy\n"
                "- claim_eligibility: user describes an incident and asks if it qualifies for a claim\n"
                "- document_verification: user explicitly asks about required or uploaded documents\n"
                "- risk_assessment: user explicitly asks about claim risk or processing risk\n"
                "- claim_guidance: user asks how to file or submit a claim (procedural steps)\n"
                "- multi_step_claim: user wants to file a complete claim end-to-end, "
                "explicitly asking for the full process including documents, risk, and guidance\n\n"
                "CRITICAL RULES:\n"
                "- A question about whether an incident is covered = claim_eligibility\n"
                "- A question about what the policy covers in general = coverage_analysis\n"
                "- Do NOT classify as multi_step_claim unless the user explicitly asks "
                "for the full claim filing process\n"
                "- Do NOT classify as document_verification or risk_assessment unless "
                "the user explicitly mentions documents or risk\n\n"
                "Respond with ONLY the category name. No other text. No punctuation."
            )),
            HumanMessage(content=query),
        ]

        try:
            raw_result = self.llm.invoke(classification_prompt)
            category = raw_result.strip().lower()

            if category in self.VALID_CATEGORIES:
                return category

            # LLM returned something unexpected — log and use safe fallback
            logger.warning(
                "Orchestrator: unrecognised classification '%s' for query '%s'. "
                "Falling back to 'policy_explanation'.",
                category,
                query[:50],
            )
            return "policy_explanation"

        except Exception as e:
            logger.error("Classification failed: %s: %s", type(e).__name__, str(e))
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
            # claim_eligibility needs coverage context first
            "claim_eligibility":     ["coverage_analysis", "claim_eligibility"],
            "document_verification": ["document_verification"],
            "risk_assessment":       ["risk_assessment"],
            "claim_guidance":        ["claim_guidance"],
            # Full pipeline only when user explicitly requests end-to-end claim
            "multi_step_claim":      [
                "coverage_analysis",
                "claim_eligibility",
                "document_verification",
                "risk_assessment",
                "claim_guidance",
            ],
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
        
        return "\n".join(formatted_parts)
