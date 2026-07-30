"""
Backend configuration — reads from environment variables.
All settings are centralised here; no component imports os.environ directly.
"""
import os
from functools import lru_cache
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ── Application ──────────────────────────────────────────
    app_name: str = "PolicyGuard AI"
    app_version: str = "1.0.0"
    debug: bool = False

    # ── JWT ──────────────────────────────────────────────────
    secret_key: str = os.environ.get("SECRET_KEY", "change-me-in-production-use-a-long-random-string")
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # ── CORS ─────────────────────────────────────────────────
    allowed_origins: list[str] = ["*"]

    # ── File Upload ───────────────────────────────────────────
    upload_dir: str = "uploads"
    max_upload_size_mb: int = 50

    # ── SQLite (chat history + user store) ────────────────────
    database_url: str = "sqlite:///./policylens.db"

    # ── PolicyLens AI (passed through to existing system) ─────
    groq_api_key: str = os.environ.get("GROQ_API_KEY", "")
    chromadb_path: str = os.environ.get("CHROMADB_PATH", "./chroma_db")
    chroma_collection_name: str = os.environ.get("CHROMA_COLLECTION_NAME", "policy_collection")
    llm_model: str = os.environ.get("LLM_MODEL", "llama-3.3-70b-versatile")
    llm_temperature: float = float(os.environ.get("LLM_TEMPERATURE", "0.1"))
    llm_max_tokens: int = int(os.environ.get("LLM_MAX_TOKENS", "1024"))
    chunk_size: int = int(os.environ.get("CHUNK_SIZE", "500"))
    chunk_overlap: int = int(os.environ.get("CHUNK_OVERLAP", "50"))
    top_k: int = int(os.environ.get("TOP_K", "5"))
    embedding_model: str = os.environ.get("EMBEDDING_MODEL", "all-MiniLM-L6-v2")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
