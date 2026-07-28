"""
Tests for ConfigLoader — both property-based and unit tests.

Property 17: Missing environment variable naming (Req 10.2)
Unit tests:  defaults, valid load, missing var error messages
"""

import os
import pytest
from unittest.mock import patch
from hypothesis import given, settings
from hypothesis import strategies as st

from config.config_loader import ConfigLoader


# ---------------------------------------------------------------------------
# Property-based test
# ---------------------------------------------------------------------------

# Property 17: Missing environment variable naming
# For any required variable that is absent, the error message must contain
# the exact variable name — so the developer knows what to fix.
@given(missing_var=st.sampled_from(ConfigLoader.REQUIRED_VARS))
@settings(max_examples=100)
def test_missing_var_error_names_the_variable(missing_var):
    """
    Remove one required variable from the environment at a time.
    Assert the raised ValueError message contains the variable name.

    We mock load_dotenv() so it does nothing — otherwise it re-reads the
    real .env file and restores the variable we just removed.
    """
    full_env = {
        "GROQ_API_KEY": "test-key",
        "CHROMADB_PATH": "/tmp/chroma",
        "CHROMA_COLLECTION_NAME": "test-collection",
    }
    full_env.pop(missing_var)  # Remove the variable under test

    with patch("config.config_loader.load_dotenv"):  # prevent .env re-loading
        with patch.dict(os.environ, full_env, clear=True):
            with pytest.raises(ValueError) as exc_info:
                ConfigLoader().load()

    assert missing_var in str(exc_info.value), (
        f"Error message did not mention missing variable '{missing_var}'. "
        f"Got: {exc_info.value}"
    )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestConfigLoaderUnit:

    def _base_env(self):
        """Minimal valid environment for all required vars."""
        return {
            "GROQ_API_KEY": "test-groq-key",
            "CHROMADB_PATH": "/tmp/chroma_test",
            "CHROMA_COLLECTION_NAME": "policy_test",
        }

    def test_valid_env_returns_correct_dict_structure(self):
        """All required vars present → load() returns a dict with all keys."""
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, self._base_env(), clear=True):
                config = ConfigLoader().load()

        assert isinstance(config, dict)
        # Required keys must be present
        assert "groq_api_key" in config
        assert "chromadb_path" in config
        assert "chroma_collection_name" in config
        # Optional keys must also be present (with defaults)
        assert "llm_model" in config
        assert "llm_temperature" in config
        assert "llm_max_tokens" in config
        assert "chunk_size" in config
        assert "chunk_overlap" in config
        assert "top_k" in config
        assert "embedding_model" in config

    def test_optional_vars_use_defaults_when_absent(self):
        """When optional vars are not in the environment, defaults are applied."""
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, self._base_env(), clear=True):
                config = ConfigLoader().load()

        assert config["llm_model"] == "llama-3.3-70b-versatile"
        assert config["llm_temperature"] == 0.1
        assert config["llm_max_tokens"] == 1024
        assert config["chunk_size"] == 500
        assert config["chunk_overlap"] == 50
        assert config["top_k"] == 5
        assert config["embedding_model"] == "all-MiniLM-L6-v2"

    def test_optional_vars_can_be_overridden(self):
        """Optional vars provided in the environment override the defaults."""
        env = self._base_env()
        env.update({
            "LLM_MODEL": "llama-3.1-8b-instant",
            "CHUNK_SIZE": "256",
            "TOP_K": "3",
        })
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, env, clear=True):
                config = ConfigLoader().load()

        assert config["llm_model"] == "llama-3.1-8b-instant"
        assert config["chunk_size"] == 256
        assert config["top_k"] == 3

    def test_missing_groq_api_key_raises_value_error(self):
        env = self._base_env()
        env.pop("GROQ_API_KEY")
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, env, clear=True):
                with pytest.raises(ValueError) as exc_info:
                    ConfigLoader().load()
        assert "GROQ_API_KEY" in str(exc_info.value)

    def test_missing_chromadb_path_raises_value_error(self):
        env = self._base_env()
        env.pop("CHROMADB_PATH")
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, env, clear=True):
                with pytest.raises(ValueError) as exc_info:
                    ConfigLoader().load()
        assert "CHROMADB_PATH" in str(exc_info.value)

    def test_missing_collection_name_raises_value_error(self):
        env = self._base_env()
        env.pop("CHROMA_COLLECTION_NAME")
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, env, clear=True):
                with pytest.raises(ValueError) as exc_info:
                    ConfigLoader().load()
        assert "CHROMA_COLLECTION_NAME" in str(exc_info.value)

    def test_numeric_types_are_correctly_cast(self):
        """Temperature should be float; max_tokens, chunk_size should be int."""
        with patch("config.config_loader.load_dotenv"):
            with patch.dict(os.environ, self._base_env(), clear=True):
                config = ConfigLoader().load()

        assert isinstance(config["llm_temperature"], float)
        assert isinstance(config["llm_max_tokens"], int)
        assert isinstance(config["chunk_size"], int)
        assert isinstance(config["chunk_overlap"], int)
        assert isinstance(config["top_k"], int)
