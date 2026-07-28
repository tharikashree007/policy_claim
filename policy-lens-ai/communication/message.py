from enum import Enum
from dataclasses import dataclass
from typing import Any, Optional
from datetime import datetime


class MessageType(Enum):
    """Types of messages that can be sent between agents."""
    REQUEST = "request"
    RESPONSE = "response"
    QUERY = "query"
    NOTIFICATION = "notification"
    ERROR = "error"
    STATUS_UPDATE = "status_update"


@dataclass
class AgentMessage:
    """
    A message that can be sent between agents.
    
    Purpose:
        - Enable direct agent-to-agent communication
        - Pass structured data between agents
        - Track message flow and responses
    
    Attributes:
        sender:       Name of the agent sending the message
        receiver:    Name of the agent receiving the message (None for broadcast)
        message_type: Type of message (request, response, etc.)
        content:     The actual message content/data
        timestamp:   When the message was sent
        message_id:  Unique identifier for the message
        in_reply_to: ID of the message this is replying to (if any)
        metadata:    Additional context information
    """
    sender: str
    receiver: Optional[str]
    message_type: MessageType
    content: Any
    timestamp: datetime
    message_id: str
    in_reply_to: Optional[str] = None
    metadata: dict = None
    
    def __post_init__(self):
        if self.metadata is None:
            self.metadata = {}
    
    def to_dict(self) -> dict:
        """Convert message to dictionary for serialization."""
        return {
            "sender": self.sender,
            "receiver": self.receiver,
            "message_type": self.message_type.value,
            "content": self.content,
            "timestamp": self.timestamp.isoformat(),
            "message_id": self.message_id,
            "in_reply_to": self.in_reply_to,
            "metadata": self.metadata,
        }
    
    @classmethod
    def from_dict(cls, data: dict) -> "AgentMessage":
        """Recreate message from dictionary."""
        return cls(
            sender=data["sender"],
            receiver=data["receiver"],
            message_type=MessageType(data["message_type"]),
            content=data["content"],
            timestamp=datetime.fromisoformat(data["timestamp"]),
            message_id=data["message_id"],
            in_reply_to=data.get("in_reply_to"),
            metadata=data.get("metadata", {}),
        )
