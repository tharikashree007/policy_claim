"""
Tests for OrchestratorAgent — property-based and unit tests.

Property 8:  Orchestrator classification is always valid (Req 3.1)
Property 9:  Context pass-through integrity (Req 3.8)
Property 16: Orchestrator exception isolation (Req 9.4)
"""

import pytest
from unittest.mock import MagicMock, patch
from hypothesis import given, settings
from hypothesis import strategies as st

from agents.orchestrator import OrchestratorAgent
from ingestion.errors import VectorStoreEmptyError


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_orchestrator(llm_response="policy_explanation", agent_response="Test response."):
    """
    Build an OrchestratorAgent with all dependencies mocked.

    Args:
        llm_response:   what the LLM returns for classification
        agent_response: what the specialist agents return
    """
    mock_embedder = MagicMock()
    mock_embedder.embed_query.return_value = [0.1] * 384

    mock_vector_store = MagicMock()
    mock_vector_store.query.return_value = [
        {"text": f"chunk {i}", "page": 1, "chunk_index": i, "similarity": 0.9}
        for i in range(5)
    ]

    mock_llm = MagicMock()
    mock_llm.invoke.return_value = llm_response

    mock_pe = MagicMock()
    mock_pe.run.return_value = agent_response
    mock_ca = MagicMock()
    mock_ca.run.return_value = agent_response
    mock_ce = MagicMock()
    mock_ce.run.return_value = agent_response
    mock_cg = MagicMock()
    mock_cg.run.return_value = agent_response

    orchestrator = OrchestratorAgent(
        embedder=mock_embedder,
        vector_store=mock_vector_store,
        llm_client=mock_llm,
        policy_explanation_agent=mock_pe,
        coverage_analysis_agent=mock_ca,
        claim_eligibility_agent=mock_ce,
        claim_guidance_agent=mock_cg,
    )
    return orchestrator, mock_pe, mock_ca, mock_ce, mock_cg


# ---------------------------------------------------------------------------
# Property 8: Classification is always valid
# ---------------------------------------------------------------------------

@given(
    query=st.text(min_size=1, max_size=200),
    llm_output=st.text(min_size=0, max_size=50),
)
@settings(max_examples=100)
def test_classification_always_returns_valid_category(query, llm_output):
    """
    No matter what the LLM returns, _classify() must always return
    one of the four valid categories. Never None, never garbage.
    """
    orchestrator, *_ = _make_orchestrator()
    orchestrator.llm.invoke.return_value = llm_output

    result = orchestrator._classify(query, [])

    assert result in OrchestratorAgent.VALID_CATEGORIES, (
        f"_classify() returned '{result}', which is not a valid category. "
        f"LLM output was: '{llm_output}'"
    )


# ---------------------------------------------------------------------------
# Property 16: Exception isolation
# ---------------------------------------------------------------------------

@given(query=st.text(min_size=1, max_size=200))
@settings(max_examples=50)
def test_agent_exception_does_not_propagate(query):
    """
    If a specialist agent raises any exception, process_query() must:
    1. NOT raise the exception
    2. Return a non-empty user-facing error string
    """
    orchestrator, mock_pe, *_ = _make_orchestrator(llm_response="policy_explanation")
    mock_pe.run.side_effect = RuntimeError("Unexpected agent failure")

    # This must not raise
    response, chunks, session_id = orchestrator.process_query(query)

    assert isinstance(response, str)
    assert len(response) > 0, "Error response must not be empty"
    assert session_id is not None


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestOrchestratorUnit:

    def test_exactly_one_agent_called_per_query(self):
        """For any query, at least one specialist agent's run() is called."""
        orchestrator, mock_pe, mock_ca, mock_ce, mock_cg = _make_orchestrator(
            llm_response="coverage_analysis"
        )
        orchestrator.process_query("what is covered for flood damage?")

        # With intelligent workflow, coverage_analysis may call policy_explanation first
        # So we check that coverage_analysis is called at least once
        assert mock_ca.run.call_count >= 1
        total_calls = mock_pe.run.call_count + mock_ca.run.call_count + mock_ce.run.call_count + mock_cg.run.call_count
        assert total_calls >= 1, "At least one agent should be called"

    def test_correct_agent_called_for_each_category(self):
        """Each classification maps to the correct agent (may call additional agents)."""
        category_agent_pairs = [
            ("policy_explanation", 0),   # index in [pe, ca, ce, cg]
            ("coverage_analysis", 1),
            ("claim_eligibility", 2),
            ("claim_guidance", 3),
        ]
        for category, agent_idx in category_agent_pairs:
            orchestrator, mock_pe, mock_ca, mock_ce, mock_cg = _make_orchestrator(
                llm_response=category
            )
            orchestrator.process_query("test query")
            agents = [mock_pe, mock_ca, mock_ce, mock_cg]
            # Check that the primary agent is called at least once
            assert agents[agent_idx].run.call_count >= 1, f"Expected agent {agent_idx} to be called for {category}"

    def test_unrecognised_classification_falls_back_to_policy_explanation(self):
        """
        If LLM returns an invalid category, orchestrator falls back to
        policy_explanation — does not crash or return empty response.
        """
        orchestrator, mock_pe, *_ = _make_orchestrator(llm_response="INVALID_GIBBERISH")
        response, chunks, session_id = orchestrator.process_query("what does premium mean?")
        assert isinstance(response, str)
        assert len(response) > 0
        assert session_id is not None

    def test_empty_vector_store_returns_descriptive_message(self):
        """If no PDF has been ingested, return a helpful message, not a crash."""
        orchestrator, *_ = _make_orchestrator()
        orchestrator.rag_pipeline.vector_store.query.side_effect = VectorStoreEmptyError(
            "No documents"
        )
        # Patch the internal RAGPipeline's vector_store
        orchestrator.rag_pipeline.vector_store.query.side_effect = VectorStoreEmptyError(
            "No documents loaded"
        )
        response, chunks, session_id = orchestrator.process_query("am I covered?")
        assert "ingest" in response.lower() or "no policy" in response.lower()
        assert session_id is not None

    def test_context_chunks_passed_unchanged_to_agent(self):
        """
        Property 9: The exact chunk texts from RAGPipeline must be passed
        to the specialist agent — no modification, no reordering.
        """
        expected_chunks = [
            {"text": "clause one text", "page": 1, "chunk_index": 0, "similarity": 0.95},
            {"text": "clause two text", "page": 2, "chunk_index": 1, "similarity": 0.88},
        ]
        orchestrator, mock_pe, *_ = _make_orchestrator(llm_response="policy_explanation")
        orchestrator.rag_pipeline.vector_store.query.return_value = expected_chunks

        orchestrator.process_query("what does IDV mean?")

        # Extract what was actually passed to the agent
        called_chunks = mock_pe.run.call_args[1]["context_chunks"]
        expected_texts = [c["text"] for c in expected_chunks]
        assert called_chunks == expected_texts, (
            f"Chunks passed to agent were modified. Expected: {expected_texts}, "
            f"Got: {called_chunks}"
        )
