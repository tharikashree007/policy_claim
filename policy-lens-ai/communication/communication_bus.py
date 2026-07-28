import uuid
import logging
from datetime import datetime
from typing import Dict, List, Optional, Callable, Any
from .message import AgentMessage, MessageType

logger = logging.getLogger(__name__)


class CommunicationBus:
    """
    Central communication hub for agent-to-agent messaging.
    
    Purpose:
        - Enable agents to send messages to each other
        - Route messages to correct recipients
        - Handle message responses and callbacks
        - Track message history for debugging
    
    This implements a request-response pattern where agents can
    query each other and receive responses.
    """
    
    def __init__(self):
        """Initialize the communication bus."""
        self._message_handlers: Dict[str, Callable] = {}
        self._message_history: List[AgentMessage] = []
        self._pending_responses: Dict[str, Callable] = {}
    
    def register_agent(self, agent_name: str, handler: Callable):
        """
        Register an agent to receive messages.
        
        Args:
            agent_name: Name of the agent
            handler:    Function to call when message is received for this agent
        """
        self._message_handlers[agent_name] = handler
        logger.info(f"Registered agent: {agent_name}")
    
    def unregister_agent(self, agent_name: str):
        """
        Unregister an agent from the communication bus.
        
        Args:
            agent_name: Name of the agent to unregister
        """
        if agent_name in self._message_handlers:
            del self._message_handlers[agent_name]
            logger.info(f"Unregistered agent: {agent_name}")
    
    def send_message(self, message: AgentMessage) -> Optional[AgentMessage]:
        """
        Send a message to an agent.
        
        Args:
            message: The message to send
        
        Returns:
            Response message if the receiver is registered, None otherwise
        """
        self._message_history.append(message)
        
        if message.receiver is None:
            logger.warning(f"Broadcast messages not supported yet: {message.message_id}")
            return None
        
        if message.receiver not in self._message_handlers:
            logger.warning(f"Receiver {message.receiver} not registered")
            return None
        
        try:
            handler = self._message_handlers[message.receiver]
            response = handler(message)
            
            if response:
                response.in_reply_to = message.message_id
                self._message_history.append(response)
            
            return response
        except Exception as e:
            logger.error(f"Error handling message {message.message_id}: {e}")
            error_response = AgentMessage(
                sender=message.receiver,
                receiver=message.sender,
                message_type=MessageType.ERROR,
                content=str(e),
                timestamp=message.timestamp,
                message_id=str(uuid.uuid4()),
                in_reply_to=message.message_id,
            )
            return error_response
    
    def send_request(self, sender: str, receiver: str, content: Any, metadata: dict = None) -> Optional[AgentMessage]:
        """
        Send a request message and wait for response.
        
        Args:
            sender:    Name of the sending agent
            receiver:  Name of the receiving agent
            content:    Request content
            metadata:   Additional metadata
        
        Returns:
            Response message from the receiver
        """
        message = AgentMessage(
            sender=sender,
            receiver=receiver,
            message_type=MessageType.REQUEST,
            content=content,
            timestamp=datetime.now(),
            message_id=str(uuid.uuid4()),
            metadata=metadata or {},
        )
        return self.send_message(message)
    
    def send_response(self, sender: str, receiver: str, content: Any, in_reply_to: str, metadata: dict = None) -> AgentMessage:
        """
        Send a response message.
        
        Args:
            sender:     Name of the sending agent
            receiver:   Name of the receiving agent
            content:    Response content
            in_reply_to: ID of the message this is responding to
            metadata:   Additional metadata
        
        Returns:
            The response message
        """
        message = AgentMessage(
            sender=sender,
            receiver=receiver,
            message_type=MessageType.RESPONSE,
            content=content,
            timestamp=datetime.now(),
            message_id=str(uuid.uuid4()),
            in_reply_to=in_reply_to,
            metadata=metadata or {},
        )
        return self.send_message(message)
    
    def get_message_history(self, limit: int = 100) -> List[AgentMessage]:
        """
        Get recent message history.
        
        Args:
            limit: Maximum number of messages to return
        
        Returns:
            List of recent messages
        """
        return self._message_history[-limit:]
    
    def get_conversation(self, agent1: str, agent2: str) -> List[AgentMessage]:
        """
        Get all messages between two agents.
        
        Args:
            agent1: First agent name
            agent2: Second agent name
        
        Returns:
            List of messages between the two agents
        """
        return [
            msg for msg in self._message_history
            if (msg.sender == agent1 and msg.receiver == agent2) or
               (msg.sender == agent2 and msg.receiver == agent1)
        ]
