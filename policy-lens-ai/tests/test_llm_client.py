"""
Tests for LLMClient — property-based and unit tests.

Property 14: LLM retry exactly once (Req 8.3)
  On first failure: retry exactly once.
  Total calls: always exactly 2 when first attempt fails.
  On both failures: return safe error string, do not raise.
"""

import os
import pytest
from unittest.mock import MagicMock, patch, call
from langchain_core.messages import SystemMessage, HumanMessage

from llm.llm_client import LLMClient


def _make_client():
    """Create LLMClient with a fake API key for testing."""
    env = {
        "GROQ_API_KEY": "test-key-not-real",
        "LLM_MODEL": "llama-3.3-70b-versatile",
        "LLM_TEMPERATURE": "0.1",
        "LLM_MAX_TOKENS": "512",
    }
    with patch.dict(os.environ, env):
        with patch("llm.llm_client.ChatGroq"):
            client = LLMClient()
    return client


def _sample_messages():
    return [
        SystemMessage(content="You are an insurance assistant."),
        HumanMessage(content="Policy excerpt: The vehicle must be insured."),
        HumanMessage(content="Is my car covered for theft?"),
    ]


# ---------------------------------------------------------------------------
# Property-based test
# ---------------------------------------------------------------------------

# Property 14: LLM retry exactly once
def test_retry_exactly_once_on_first_failure():
    """
    When attempt 1 raises, LLMClient must call the LLM exactly twice total.
    It must not give up after 1 attempt or retry more than once.
    """
    client = _make_client()
    mock_response = MagicMock()
    mock_response.content = "The vehicle is covered."

    # fail on call 1, succeed on call 2
    client.llm.invoke = MagicMock(
        side_effect=[Exception("API timeout"), mock_response]
    )

    with patch("llm.llm_client.time.sleep"):  # skip the 1-second wait in tests
        result = client.invoke(_sample_messages())

    assert client.llm.invoke.call_count == 2, (
        f"Expected exactly 2 calls, got {client.llm.invoke.call_count}"
    )
    assert result == "The vehicle is covered."


def test_retry_exactly_once_both_fail():
    """
    When both attempts fail, call count must still be exactly 2.
    Result must be the safe error string, not a raised exception.
    """
    client = _make_client()
    client.llm.invoke = MagicMock(
        side_effect=[Exception("timeout"), Exception("server error")]
    )

    with patch("llm.llm_client.time.sleep"):
        result = client.invoke(_sample_messages())

    assert client.llm.invoke.call_count == 2, (
        f"Expected exactly 2 calls on double failure, got {client.llm.invoke.call_count}"
    )
    assert "temporarily unavailable" in result.lower()


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestLLMClientUnit:

    def test_first_attempt_success_returns_content(self):
        """If the first call succeeds, return the response content directly."""
        client = _make_client()
        mock_response = MagicMock()
        mock_response.content = "Your policy covers accidental damage."
        client.llm.invoke = MagicMock(return_value=mock_response)

        result = client.invoke(_sample_messages())

        assert result == "Your policy covers accidental damage."
        assert client.llm.invoke.call_count == 1  # no retry needed

    def test_first_fail_second_success_returns_content(self):
        """First attempt fails, second succeeds — return successful response."""
        client = _make_client()
        mock_response = MagicMock()
        mock_response.content = "Coverage confirmed."
        client.llm.invoke = MagicMock(
            side_effect=[RuntimeError("network error"), mock_response]
        )

        with patch("llm.llm_client.time.sleep"):
            result = client.invoke(_sample_messages())

        assert result == "Coverage confirmed."

    def test_both_fail_returns_safe_error_string_not_exception(self):
        """Both attempts fail — must NOT raise, must return safe error string."""
        client = _make_client()
        client.llm.invoke = MagicMock(
            side_effect=[Exception("error 1"), Exception("error 2")]
        )

        with patch("llm.llm_client.time.sleep"):
            # This must not raise — the exception is swallowed
            result = client.invoke(_sample_messages())

        assert isinstance(result, str)
        assert len(result) > 0
        assert "unavailable" in result.lower()

    def test_sleep_is_called_between_attempts(self):
        """A 1-second sleep must occur between attempt 1 and attempt 2."""
        client = _make_client()
        mock_response = MagicMock()
        mock_response.content = "ok"
        client.llm.invoke = MagicMock(
            side_effect=[Exception("error"), mock_response]
        )

        with patch("llm.llm_client.time.sleep") as mock_sleep:
            client.invoke(_sample_messages())

        mock_sleep.assert_called_once_with(1)
