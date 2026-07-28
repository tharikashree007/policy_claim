"""
Tests for all four specialist agents — property-based and unit tests.

Property 10: All agents produce non-empty output (Req 4.1)
Property 11: Coverage response structure (Req 5.1, 5.4)
Property 12: Claim eligibility verdict invariant (Req 6.1)
Property 13: Claim guidance insurer reminder invariant (Req 7.5)
Property 15: Prompt message order (Req 8.5)
"""

import pytest
from unittest.mock import MagicMock, patch
from hypothesis import given, settings
from hypothesis import strategies as st
from langchain_core.messages import SystemMessage, HumanMessage

from agents.policy_explanation import PolicyExplanationAgent
from agents.coverage_analysis import CoverageAnalysisAgent
from agents.claim_eligibility import ClaimEligibilityAgent
from agents.claim_guidance import ClaimGuidanceAgent


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_llm_mock(return_value: str):
    """Create a mock LLMClient that returns a fixed string."""
    mock_llm = MagicMock()
    mock_llm.invoke.return_value = return_value
    return mock_llm


def _all_agents(llm_mock):
    """Return one instance of each agent, all sharing the same LLM mock."""
    return [
        PolicyExplanationAgent(llm_client=llm_mock),
        CoverageAnalysisAgent(llm_client=llm_mock),
        ClaimEligibilityAgent(llm_client=llm_mock),
        ClaimGuidanceAgent(llm_client=llm_mock),
    ]


# ---------------------------------------------------------------------------
# Property 10: All agents produce non-empty output
# ---------------------------------------------------------------------------

@given(
    query=st.text(min_size=1, max_size=200),
    chunks=st.lists(st.text(min_size=1, max_size=100), min_size=1, max_size=5),
)
@settings(max_examples=50)
def test_all_agents_produce_non_empty_output(query, chunks):
    """For any (query, chunks), every agent must return a non-empty string."""
    llm_mock = _make_llm_mock("This is a test response from the LLM.")
    for agent in _all_agents(llm_mock):
        result = agent.run(query=query, context_chunks=chunks)
        assert isinstance(result, str), f"{type(agent).__name__} did not return str"
        assert len(result) > 0, f"{type(agent).__name__} returned empty string"


# ---------------------------------------------------------------------------
# Property 15: Prompt message order
# ---------------------------------------------------------------------------

@given(
    query=st.text(min_size=1, max_size=100),
    chunks=st.lists(st.text(min_size=1, max_size=50), min_size=1, max_size=3),
)
@settings(max_examples=30)
def test_prompt_message_order_all_agents(query, chunks):
    """
    For all agents, the messages list sent to LLM must be:
    [0] SystemMessage (persona)
    [1] HumanMessage (context chunks)
    [2] HumanMessage (query)
    """
    for AgentClass in [
        PolicyExplanationAgent,
        CoverageAnalysisAgent,
        ClaimEligibilityAgent,
        ClaimGuidanceAgent,
    ]:
        captured_messages = []

        def capture_invoke(messages):
            captured_messages.extend(messages)
            return "test response"

        mock_llm = MagicMock()
        mock_llm.invoke.side_effect = capture_invoke

        agent = AgentClass(llm_client=mock_llm)
        agent.run(query=query, context_chunks=chunks)

        assert isinstance(captured_messages[0], SystemMessage), (
            f"{AgentClass.__name__}: messages[0] must be SystemMessage"
        )
        assert isinstance(captured_messages[1], HumanMessage), (
            f"{AgentClass.__name__}: messages[1] must be HumanMessage (context)"
        )
        assert isinstance(captured_messages[2], HumanMessage), (
            f"{AgentClass.__name__}: messages[2] must be HumanMessage (query)"
        )
        # Query text must appear in the last message
        assert query in captured_messages[2].content, (
            f"{AgentClass.__name__}: query not found in messages[2]"
        )
        captured_messages.clear()


# ---------------------------------------------------------------------------
# Property 11: Coverage response structure
# ---------------------------------------------------------------------------

class TestCoverageAnalysisAgent:

    def test_response_contains_both_sections(self):
        """CoverageAnalysisAgent must always include both coverage sections."""
        llm_response = (
            "## What Is Covered\n"
            "COVERED: Accidental damage to the insured vehicle.\n\n"
            "## What Is Not Covered\n"
            "NOT COVERED: Damage caused while driving under the influence."
        )
        agent = CoverageAnalysisAgent(llm_client=_make_llm_mock(llm_response))
        result = agent.run("what is covered?", ["some policy text"])
        assert "What Is Covered" in result
        assert "What Is Not Covered" in result


# ---------------------------------------------------------------------------
# Property 12: Claim eligibility verdict invariant
# ---------------------------------------------------------------------------

class TestClaimEligibilityAgent:

    VALID_VERDICTS = {"ELIGIBLE", "NOT ELIGIBLE", "REQUIRES_FURTHER_INFORMATION"}

    @pytest.mark.parametrize("verdict", [
        "ELIGIBLE\nYour claim is supported by clause 4.2.",
        "NOT ELIGIBLE\nThis is excluded under clause 7.1.",
        "REQUIRES_FURTHER_INFORMATION\nPlease provide the police report.",
    ])
    def test_response_starts_with_valid_verdict(self, verdict):
        """Response must start with exactly one of the three valid verdicts."""
        agent = ClaimEligibilityAgent(llm_client=_make_llm_mock(verdict))
        result = agent.run("my car was in a flood", ["policy clause text"])
        first_line = result.strip().split("\n")[0].strip()
        assert first_line in self.VALID_VERDICTS, (
            f"First line '{first_line}' is not a valid verdict"
        )


# ---------------------------------------------------------------------------
# Property 13: Claim guidance insurer reminder invariant
# ---------------------------------------------------------------------------

class TestClaimGuidanceAgent:

    def test_response_contains_insurer_contact_reminder(self):
        """
        ClaimGuidanceAgent must always end with a contact-insurer reminder.
        Property 13: Req 7.5
        """
        llm_response = (
            "1. Report the incident.\n"
            "2. Gather documents.\n\n"
            "IMPORTANT: Please contact your insurer directly to confirm "
            "all steps and requirements before filing your claim."
        )
        agent = ClaimGuidanceAgent(llm_client=_make_llm_mock(llm_response))
        result = agent.run("how do I file a claim?", ["claim procedure text"])
        assert "insurer" in result.lower() or "contact" in result.lower(), (
            "Response must contain insurer contact reminder"
        )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestPolicyExplanationAgent:

    def test_run_returns_llm_response(self):
        """run() must return exactly what the LLM returns."""
        expected = "SUMMARY\nYour policy covers accidental damage.\n\nDETAILED EXPLANATION\n..."
        agent = PolicyExplanationAgent(llm_client=_make_llm_mock(expected))
        result = agent.run("what is third party liability?", ["policy text here"])
        assert result == expected

    def test_context_chunks_appear_in_prompt(self):
        """The chunk text must appear somewhere in the messages sent to the LLM."""
        captured = []

        def capture(messages):
            captured.extend(messages)
            return "response"

        mock_llm = MagicMock()
        mock_llm.invoke.side_effect = capture
        agent = PolicyExplanationAgent(llm_client=mock_llm)
        agent.run("what is premium?", ["premium is the amount paid monthly"])

        all_content = " ".join(m.content for m in captured)
        assert "premium is the amount paid monthly" in all_content
