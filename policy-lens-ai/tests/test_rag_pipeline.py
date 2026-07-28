"""
Tests for RAGPipeline — property-based and unit tests.

Property 2: Chunk count propagation (Req 1.5)
Property 5: RAG top-k result count (Req 2.4)
Unit tests:  ingest wiring, query wiring, empty store error propagation
"""

import pytest
from unittest.mock import MagicMock, patch
from hypothesis import given, settings, HealthCheck
from hypothesis import strategies as st

from rag.rag_pipeline import RAGPipeline
from ingestion.errors import VectorStoreEmptyError


def _make_pipeline(embedder=None, vector_store=None):
    """Create a RAGPipeline with mock dependencies by default."""
    if embedder is None:
        embedder = MagicMock()
        embedder.embed.return_value = [[0.1] * 384]
        embedder.embed_query.return_value = [0.1] * 384
    if vector_store is None:
        vector_store = MagicMock()
        vector_store.query.return_value = [
            {"text": f"chunk {i}", "page": 1, "chunk_index": i, "similarity": 0.9}
            for i in range(5)
        ]
    return RAGPipeline(embedder=embedder, vector_store=vector_store)


# ---------------------------------------------------------------------------
# Property-based tests
# ---------------------------------------------------------------------------

# Property 2: Chunk count propagation
@given(texts=st.lists(
    st.text(min_size=1, max_size=100),
    min_size=1,
    max_size=10
))
@settings(max_examples=50)
def test_chunk_count_propagation(texts):
    """
    The number of texts passed to embedder.embed() must equal the number
    of chunks passed to ingest(). No chunks are dropped or duplicated.
    """
    mock_embedder = MagicMock()
    # embed returns one vector per text
    mock_embedder.embed.return_value = [[0.1] * 384 for _ in texts]
    mock_vector_store = MagicMock()

    pipeline = RAGPipeline(embedder=mock_embedder, vector_store=mock_vector_store)
    chunks = [{"text": t, "page": 1, "chunk_index": i} for i, t in enumerate(texts)]
    pipeline.ingest(chunks)

    # The embedder must have been called with exactly the same number of texts
    called_texts = mock_embedder.embed.call_args[0][0]
    assert len(called_texts) == len(texts), (
        f"Expected {len(texts)} texts sent to embed, got {len(called_texts)}"
    )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestRAGPipelineUnit:

    def test_ingest_calls_embedder_with_chunk_texts(self):
        """ingest() must pass chunk texts (not full dicts) to embedder.embed()."""
        mock_embedder = MagicMock()
        mock_embedder.embed.return_value = [[0.1] * 384, [0.2] * 384]
        mock_vs = MagicMock()

        pipeline = RAGPipeline(embedder=mock_embedder, vector_store=mock_vs)
        chunks = [
            {"text": "policy text A", "page": 1, "chunk_index": 0},
            {"text": "policy text B", "page": 1, "chunk_index": 1},
        ]
        pipeline.ingest(chunks)

        mock_embedder.embed.assert_called_once_with(["policy text A", "policy text B"])

    def test_ingest_calls_vector_store_add_chunks(self):
        """ingest() must call vector_store.add_chunks() with chunks and embeddings."""
        mock_embedder = MagicMock()
        embeddings = [[0.1] * 384]
        mock_embedder.embed.return_value = embeddings
        mock_vs = MagicMock()

        pipeline = RAGPipeline(embedder=mock_embedder, vector_store=mock_vs)
        chunks = [{"text": "test", "page": 1, "chunk_index": 0}]
        pipeline.ingest(chunks)

        mock_vs.add_chunks.assert_called_once_with(chunks, embeddings)

    def test_query_returns_list_of_dicts_with_required_keys(self):
        """query() must return a list of dicts with text/page/chunk_index/similarity."""
        pipeline = _make_pipeline()
        results = pipeline.query("what is covered?", top_k=5)

        assert isinstance(results, list)
        for result in results:
            assert "text" in result
            assert "page" in result
            assert "chunk_index" in result
            assert "similarity" in result

    def test_empty_vector_store_propagates_error(self):
        """VectorStoreEmptyError from VectorStore must propagate through RAGPipeline."""
        mock_embedder = MagicMock()
        mock_embedder.embed_query.return_value = [0.1] * 384
        mock_vs = MagicMock()
        mock_vs.query.side_effect = VectorStoreEmptyError("No documents loaded")

        pipeline = RAGPipeline(embedder=mock_embedder, vector_store=mock_vs)

        with pytest.raises(VectorStoreEmptyError):
            pipeline.query("what does my policy cover?")

    def test_query_calls_embed_query_then_vector_store(self):
        """query() must embed the query first, then pass the vector to VectorStore."""
        mock_embedder = MagicMock()
        query_vec = [0.5] * 384
        mock_embedder.embed_query.return_value = query_vec

        mock_vs = MagicMock()
        mock_vs.query.return_value = []

        pipeline = RAGPipeline(embedder=mock_embedder, vector_store=mock_vs)
        pipeline.query("am I covered for flood damage?", top_k=3)

        mock_embedder.embed_query.assert_called_once_with("am I covered for flood damage?")
        mock_vs.query.assert_called_once_with(query_vec, top_k=3)
