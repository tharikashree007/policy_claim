import uuid
from typing import Dict, Optional
from datetime import datetime, timedelta
from .shared_state import SharedState


class StateManager:
    """
    Manages shared state for multiple sessions.
    
    Purpose:
        - Create new shared state instances
        - Retrieve existing shared state
        - Clean up expired states
        - Provide state access to agents and orchestrator
    
    This is the entry point for the shared state system. All components
    interact with shared state through this manager.
    """
    
    def __init__(self, state_timeout_minutes: int = 60):
        """
        Initialize the state manager.
        
        Args:
            state_timeout_minutes: How long to keep states before cleanup
        """
        self._states: Dict[str, SharedState] = {}
        self.state_timeout = timedelta(minutes=state_timeout_minutes)
    
    def create_state(self, session_id: Optional[str] = None) -> SharedState:
        """
        Create a new shared state instance.
        
        Args:
            session_id: Optional session identifier. If None, generates a new UUID.
        
        Returns:
            SharedState: The newly created state
        """
        if session_id is None:
            session_id = str(uuid.uuid4())
        state = SharedState(session_id=session_id)
        self._states[session_id] = state
        return state
    
    def get_state(self, session_id: str) -> Optional[SharedState]:
        """
        Retrieve an existing state by session ID.
        
        Args:
            session_id: The session identifier
        
        Returns:
            SharedState if found, None otherwise
        """
        return self._states.get(session_id)
    
    def get_or_create_state(self, session_id: Optional[str] = None) -> SharedState:
        """
        Get existing state or create a new one if not found.
        
        Args:
            session_id: Optional session identifier. If None, creates new state.
        
        Returns:
            SharedState: The retrieved or newly created state
        """
        if session_id and session_id in self._states:
            return self._states[session_id]
        return self.create_state(session_id)
    
    def update_state(self, session_id: str, state: SharedState) -> bool:
        """
        Update an existing state.
        
        Args:
            session_id: The session identifier
            state: The updated state object
        
        Returns:
            bool: True if updated, False if state not found
        """
        if session_id in self._states:
            self._states[session_id] = state
            return True
        return False
    
    def delete_state(self, session_id: str) -> bool:
        """
        Delete a state.
        
        Args:
            session_id: The session identifier
        
        Returns:
            bool: True if deleted, False if not found
        """
        if session_id in self._states:
            del self._states[session_id]
            return True
        return False
    
    def cleanup_expired_states(self) -> int:
        """
        Remove states that have exceeded the timeout period.
        
        Returns:
            int: Number of states cleaned up
        """
        now = datetime.now()
        expired_ids = [
            session_id for session_id, state in self._states.items()
            if now - state.updated_at > self.state_timeout
        ]
        
        for session_id in expired_ids:
            del self._states[session_id]
        
        return len(expired_ids)
    
    def get_all_states(self) -> Dict[str, SharedState]:
        """
        Get all active states.
        
        Returns:
            Dict mapping session_id to SharedState
        """
        return self._states.copy()
    
    def get_state_count(self) -> int:
        """
        Get the number of active states.
        
        Returns:
            int: Number of active states
        """
        return len(self._states)
