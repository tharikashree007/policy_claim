import uuid
from typing import Dict, Optional
from datetime import datetime, timedelta
from .conversation_state import ConversationState


class MemoryManager:
    """
    Manages conversation state for multiple sessions.
    
    Purpose:
        - Create new conversation sessions
        - Retrieve existing session states
        - Clean up expired sessions
        - Provide memory access to agents and orchestrator
    
    This is the entry point for the memory system. All components
    interact with memory through this manager.
    """
    
    def __init__(self, session_timeout_minutes: int = 60):
        """
        Initialize the memory manager.
        
        Args:
            session_timeout_minutes: How long to keep sessions before cleanup
        """
        self._sessions: Dict[str, ConversationState] = {}
        self.session_timeout = timedelta(minutes=session_timeout_minutes)
    
    def create_session(self, user_id: Optional[str] = None, policy_id: Optional[str] = None) -> ConversationState:
        """
        Create a new conversation session.
        
        Args:
            user_id: Optional user identifier
            policy_id: Optional policy identifier
        
        Returns:
            ConversationState: The newly created session state
        """
        session_id = str(uuid.uuid4())
        state = ConversationState(
            session_id=session_id,
            user_id=user_id,
            policy_id=policy_id
        )
        self._sessions[session_id] = state
        return state
    
    def get_session(self, session_id: str) -> Optional[ConversationState]:
        """
        Retrieve an existing session by ID.
        
        Args:
            session_id: The session identifier
        
        Returns:
            ConversationState if found, None otherwise
        """
        return self._sessions.get(session_id)
    
    def get_or_create_session(self, session_id: Optional[str] = None) -> ConversationState:
        """
        Get existing session or create a new one if not found.
        
        Args:
            session_id: Optional session identifier. If None, creates new session.
        
        Returns:
            ConversationState: The retrieved or newly created session
        """
        if session_id and session_id in self._sessions:
            return self._sessions[session_id]
        return self.create_session()
    
    def update_session(self, session_id: str, state: ConversationState) -> bool:
        """
        Update an existing session state.
        
        Args:
            session_id: The session identifier
            state: The updated state object
        
        Returns:
            bool: True if updated, False if session not found
        """
        if session_id in self._sessions:
            self._sessions[session_id] = state
            return True
        return False
    
    def delete_session(self, session_id: str) -> bool:
        """
        Delete a session.
        
        Args:
            session_id: The session identifier
        
        Returns:
            bool: True if deleted, False if not found
        """
        if session_id in self._sessions:
            del self._sessions[session_id]
            return True
        return False
    
    def cleanup_expired_sessions(self) -> int:
        """
        Remove sessions that have exceeded the timeout period.
        
        Returns:
            int: Number of sessions cleaned up
        """
        now = datetime.now()
        expired_ids = [
            session_id for session_id, state in self._sessions.items()
            if now - state.updated_at > self.session_timeout
        ]
        
        for session_id in expired_ids:
            del self._sessions[session_id]
        
        return len(expired_ids)
    
    def get_all_sessions(self) -> Dict[str, ConversationState]:
        """
        Get all active sessions.
        
        Returns:
            Dict mapping session_id to ConversationState
        """
        return self._sessions.copy()
    
    def get_session_count(self) -> int:
        """
        Get the number of active sessions.
        
        Returns:
            int: Number of active sessions
        """
        return len(self._sessions)
