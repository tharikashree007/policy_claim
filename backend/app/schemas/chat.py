"""
Pydantic schemas for chat, session, and upload endpoints.
"""
from typing import Any
from pydantic import BaseModel, Field


# ── Chat ─────────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=2000, examples=["Is flood damage covered?"])
    session_id: str | None = Field(None, examples=["550e8400-e29b-41d4-a716-446655440000"])
    language: str = Field("en", pattern="^(en|ta)$", examples=["en", "ta"])

    model_config = {"json_schema_extra": {
        "example": {"query": "Is flood damage covered?", "session_id": None, "language": "en"}
    }}


class ChunkDetail(BaseModel):
    text: str
    page: int | None = None
    chunk_index: int | None = None
    similarity: float | None = None


class ChatResponse(BaseModel):
    success: bool
    response: str
    retrieved_chunks: list[ChunkDetail]
    session_id: str


# ── Session ───────────────────────────────────────────────────────────────────

class NewSessionResponse(BaseModel):
    session_id: str


class MessageRecord(BaseModel):
    id: int
    role: str
    content: str
    retrieved_chunks: list[Any] | None
    created_at: str


class SessionHistoryResponse(BaseModel):
    session_id: str
    messages: list[MessageRecord]
    created_at: str
    updated_at: str


class DeleteSessionResponse(BaseModel):
    success: bool
    message: str


# ── Upload ────────────────────────────────────────────────────────────────────

class PolicyMetadata(BaseModel):
    policy_name: str | None = None
    insurer: str | None = None
    policy_type: str | None = None
    policy_number: str | None = None


class UploadResponse(BaseModel):
    success: bool
    message: str
    filename: str
    chunks_stored: int | None = None
    metadata: PolicyMetadata | None = None


# ── Config ────────────────────────────────────────────────────────────────────

class ConfigResponse(BaseModel):
    model: str
    embedding_model: str
    top_k: int
    chunk_size: int
    chunk_overlap: int
    llm_temperature: float
    llm_max_tokens: int


# ── Health ────────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: str
    version: str
    orchestrator_ready: bool
