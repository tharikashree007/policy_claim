from abc import ABC, abstractmethod
from typing import Optional, Callable
from memory.conversation_state import ConversationState
from state.shared_state import SharedState
from communication.message import AgentMessage


class BaseAgent(ABC):
    """
    Abstract base class for all PolicyLens AI specialist agents.

    Why an abstract base class?
    1. Enforces a uniform interface: every agent MUST implement run().
       The Orchestrator can call any agent via agent.run(query, chunks)
       without knowing which specific agent it is talking to.
    2. Provides shared utility: _format_context() is written once here
       and inherited by all four specialist agents. No code duplication.
    3. Makes agents swappable: you can replace PolicyExplanationAgent with
       a different implementation without changing the Orchestrator.

    This is the Strategy design pattern — the algorithm (agent behaviour)
    is encapsulated in interchangeable classes that share an interface.

    Requirements: 9.1
    """

    def __init__(self, agent_name: str):
        """
        Initialize the agent with a name for communication.
        
        Args:
            agent_name: Unique name for this agent (used in communication)
        """
        self.agent_name = agent_name
        self._communication_handler: Optional[Callable] = None
        self._communication_bus: Optional[Callable] = None

    def set_communication_handler(self, handler: Callable):
        """
        Set the communication handler for receiving messages from other agents.
        
        Args:
            handler: Function to call when a message is received
        """
        self._communication_handler = handler

    def set_communication_bus(self, communication_bus: Callable):
        """
        Set the communication bus for sending messages to other agents.
        
        Args:
            communication_bus: CommunicationBus instance for sending messages
        """
        self._communication_bus = communication_bus

    def handle_message(self, message: AgentMessage) -> Optional[AgentMessage]:
        """
        Handle an incoming message from another agent.
        
        Args:
            message: The incoming message
        
        Returns:
            Optional response message
        """
        if self._communication_handler:
            return self._communication_handler(message)
        return None

    def request_term_explanation(self, term: str) -> Optional[str]:
        """
        Request an explanation of an insurance term from PolicyExplanationAgent.
        
        Args:
            term: The insurance term to explain
        
        Returns:
            Explanation if successful, None otherwise
        """
        if not self._communication_bus:
            return None
        
        from communication.message import MessageType
        
        response = self._communication_bus.send_request(
            sender=self.agent_name,
            receiver="policy_explanation",
            content={"type": "term_explanation", "term": term}
        )
        
        if response and response.content.get("type") == "term_explanation":
            return response.content.get("explanation")
        return None

    @abstractmethod
    def run(self, query: str, context_chunks: list, conversation_state: Optional[ConversationState] = None, shared_state: Optional[SharedState] = None, language: str = "en") -> str:
        """
        Process a user query using retrieved policy chunks and return a response.

        Args:
            query:              the user's natural language question (unchanged from input)
            context_chunks:     list[str] — the top-5 chunk texts from RAGPipeline
            conversation_state: Optional ConversationState for memory-aware interactions
            shared_state:       Optional SharedState for cross-agent information sharing

        Returns:
            str: a structured natural language response (Agent_Response)

        This method is abstract — subclasses MUST implement it.
        Attempting to instantiate BaseAgent directly will raise TypeError.
        """
        pass  # pragma: no cover

    def _build_system_prompt(self, en_persona: str, ta_persona: str, language: str) -> str:
        """
        Return the correct persona string based on the selected language.
        Prepends a mandatory language instruction to every agent persona.
        """
        lang_instruction = (
            "You are an expert insurance assistant. "
            "Always answer in professional, easy-to-understand English."
            if language == "en"
            else
            "You are an expert insurance assistant helping Tamil-speaking users. "
            "Generate the ENTIRE explanation, analysis, summary, and guidance in natural, clear Tamil. "
            "CRITICAL RULE: DO NOT translate original policy clauses, policy names, section numbers, or quoted policy text. "
            "Keep original policy clause text and quotes unchanged in their original English form, while rendering all AI explanations, summaries, and guidance entirely in Tamil."
        )
        persona = en_persona if language == "en" else ta_persona
        return f"{lang_instruction}\n\n{persona}"

    def _format_context(self, chunks: list) -> str:
        """
        Format a list of chunk texts into a structured context block for the LLM.

        Why this helper?
        The LLM needs to know which text is "policy document context" vs
        "the user's question". Wrapping chunks in clear delimiters (--- markers)
        and labelling each one makes this unambiguous.

        The labels [Chunk 0], [Chunk 1]... also let the LLM cite sources
        in its response ("as per Chunk 2 of your policy...").

        Args:
            chunks: list[str] — raw chunk texts from RAGPipeline

        Returns:
            str: formatted context block ready to insert into an LLM prompt

        Example output:
            --- Policy Document Excerpts ---
            [Chunk 0]: The insured vehicle must be...
            [Chunk 1]: In the event of total loss...
            --- End of Excerpts ---
        """
        if not chunks:
            return "--- Policy Document Excerpts ---\n[No relevant excerpts found]\n--- End of Excerpts ---"

        formatted_chunks = "\n".join(
            f"[Chunk {i}]: {chunk}" for i, chunk in enumerate(chunks)
        )
        return (
            "--- Policy Document Excerpts ---\n"
            f"{formatted_chunks}\n"
            "--- End of Excerpts ---"
        )
