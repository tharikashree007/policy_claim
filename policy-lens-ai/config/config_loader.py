import os
from dotenv import load_dotenv


class ConfigLoader:
    """
    Loads and validates all environment variables at startup.

    Why this class exists:
    Centralising config loading means every component reads from one
    validated source. If a required variable is missing, we fail immediately
    with a clear message — before any user query is processed.

    Requirements: 10.1, 10.2, 10.4
    """

    # Variables that MUST be present — system halts if any are missing
    REQUIRED_VARS = [
        "GROQ_API_KEY",
        "CHROMADB_PATH",
        "CHROMA_COLLECTION_NAME",
    ]

    # Variables that are optional — defaults are used if not set in .env
    OPTIONAL_VARS_WITH_DEFAULTS = {
        "LLM_MODEL": "llama-3.3-70b-versatile",
        "LLM_TEMPERATURE": "0.1",
        "LLM_MAX_TOKENS": "1024",
        "CHUNK_SIZE": "500",
        "CHUNK_OVERLAP": "50",
        "TOP_K": "5",
        "EMBEDDING_MODEL": "all-MiniLM-L6-v2",
    }

    def load(self) -> dict:
        """
        Load and validate all configuration from the .env file.

        Process:
        1. Load .env file into os.environ (python-dotenv)
        2. Check each required variable — raise ValueError naming any missing one
        3. Collect all variables (required + optional with defaults)
        4. Return as a typed config dict

        Returns:
            dict: all configuration values, with types cast where needed

        Raises:
            ValueError: if any required variable is absent, naming the variable
                        so the developer knows exactly what to fix

        Security: variable VALUES are never logged or printed (Req 10.4)
        """
        # Load the .env file — sets variables into os.environ
        # override=False means existing environment variables take precedence
        load_dotenv(override=False)

        # Validate all required variables are present
        # We check first, collect errors, then raise — so you see ALL missing
        # vars at once rather than discovering them one at a time
        missing = [var for var in self.REQUIRED_VARS if not os.environ.get(var)]
        if missing:
            # Name the missing variable explicitly — never print its value
            raise ValueError(
                f"Missing required environment variable(s): {', '.join(missing)}. "
                f"Please set them in your .env file."
            )

        # Collect the full config dict — cast numeric types appropriately
        config = {
            # Required vars — guaranteed to exist after the check above
            "groq_api_key": os.environ["GROQ_API_KEY"],
            "chromadb_path": os.environ["CHROMADB_PATH"],
            "chroma_collection_name": os.environ["CHROMA_COLLECTION_NAME"],

            # Optional vars — fall back to defaults if not set
            "llm_model": os.environ.get(
                "LLM_MODEL", self.OPTIONAL_VARS_WITH_DEFAULTS["LLM_MODEL"]
            ),
            "llm_temperature": float(os.environ.get(
                "LLM_TEMPERATURE", self.OPTIONAL_VARS_WITH_DEFAULTS["LLM_TEMPERATURE"]
            )),
            "llm_max_tokens": int(os.environ.get(
                "LLM_MAX_TOKENS", self.OPTIONAL_VARS_WITH_DEFAULTS["LLM_MAX_TOKENS"]
            )),
            "chunk_size": int(os.environ.get(
                "CHUNK_SIZE", self.OPTIONAL_VARS_WITH_DEFAULTS["CHUNK_SIZE"]
            )),
            "chunk_overlap": int(os.environ.get(
                "CHUNK_OVERLAP", self.OPTIONAL_VARS_WITH_DEFAULTS["CHUNK_OVERLAP"]
            )),
            "top_k": int(os.environ.get(
                "TOP_K", self.OPTIONAL_VARS_WITH_DEFAULTS["TOP_K"]
            )),
            "embedding_model": os.environ.get(
                "EMBEDDING_MODEL", self.OPTIONAL_VARS_WITH_DEFAULTS["EMBEDDING_MODEL"]
            ),
        }

        return config
