"""
Tests for VectorStore — property-based and unit tests.

Property 4: Chunk unique identifier invariant (Req 2.3)
Property 6: Embedding–storage–retrieval round trip (Req 2.7)
Unit tests:  empty collection error, upsert idempotency
"""

import os
import pytest
from hypothesis import given, settings, HealthCheck
from hypothesis import strategies as st

from rag.vector_store import VectorStore
from rag.embedder import Embedder
from ingestion.errors import VectorStoreEmptyError


def _make_dummy_embedding(dim: int = 384) -> list:
    """Create a dummy non-zero embedding vector for testing."""
    return [0.1] * dim


def _make_store(tmp_path, name="test_col") -> VectorStore:
    """Create a fresh VectorStore in an isolated temp directory."""
    return VectorStore(persist_path=str(tmp_path), collection_name=name)


# ---------------------------------------------------------------------------
# Property-based tests
# ---------------------------------------------------------------------------

# Property 4: Chunk unique identifier invariant
@given(n=st.integers(min_value=1, max_value=20))
@settings(max_examples=50, suppress_health_check=[HealthCheck.function_scoped_fixture], deadline=None)
def test_chunk_unique_id_invariant(tmp_path, n):
    """
    For N chunks added to the store, all N IDs must be pairwise distinct.
    No two chunks should share the same ID.
    """
    store = _make_store(tmp_path / f"store_{n}")
    chunks = [
        {"text": f"chunk text {i}", "page": 1, "chunk_index": i}
        for i in range(n)
    ]
    embeddings = [_make_dummy_embedding() for _ in range(n)]
    store.add_chunks(chunks, embeddings)

    # Verify all N stored items have unique IDs
    count = store.collection.count()
    assert count == n, f"Expected {n} unique entries, got {count}"


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestVectorStoreUnit:

    def test_empty_collection_raises_vector_store_empty_error(self, tmp_path):
        """Querying an empty store raises VectorStoreEmptyError."""
        store = _make_store(tmp_path)
        with pytest.raises(VectorStoreEmptyError) as exc_info:
            store.query(_make_dummy_embedding())
        assert "no policy document" in str(exc_info.value).lower()

    def test_upsert_idempotency(self, tmp_path):
        """
        Adding the same chunks twice (same IDs) should not duplicate entries.
        count() should remain N, not 2N.
        """
        store = _make_store(tmp_path)
        chunks = [{"text": "policy text", "page": 1, "chunk_index": 0}]
        embeddings = [_make_dummy_embedding()]

        store.add_chunks(chunks, embeddings)
        store.add_chunks(chunks, embeddings)  # second upsert of same data

        assert store.collection.count() == 1, (
            "Upserting same chunk twice should not create a duplicate"
        )

    def test_query_returns_correct_number_of_results(self, tmp_path):
        """With 10 chunks stored, query(top_k=5) returns exactly 5."""
        store = _make_store(tmp_path)
        chunks = [
            {"text": f"insurance clause {i}", "page": 1, "chunk_index": i}
            for i in range(10)
        ]
        # Use varied embeddings so ChromaDB can rank them
        embeddings = [[0.1 * (i + 1) / 10] * 384 for i in range(10)]
        store.add_chunks(chunks, embeddings)

        results = store.query(_make_dummy_embedding(), top_k=5)
        assert len(results) == 5

    def test_query_result_has_required_keys(self, tmp_path):
        """Each result dict must have text, page, chunk_index, similarity."""
        store = _make_store(tmp_path)
        chunks = [{"text": "motor insurance policy", "page": 3, "chunk_index": 0}]
        store.add_chunks(chunks, [_make_dummy_embedding()])

        results = store.query(_make_dummy_embedding(), top_k=1)
        assert len(results) == 1
        result = results[0]
        assert "text" in result
        assert "page" in result
        assert "chunk_index" in result
        assert "similarity" in result

    def test_similarity_score_is_between_0_and_1(self, tmp_path):
        """Similarity scores must be in [0.0, 1.0]."""
        store = _make_store(tmp_path)
        chunks = [{"text": "claim filing procedure", "page": 2, "chunk_index": 0}]
        store.add_chunks(chunks, [_make_dummy_embedding()])
        results = store.query(_make_dummy_embedding(), top_k=1)
        assert 0.0 <= results[0]["similarity"] <= 1.0

    def test_round_trip_text_integrity(self, tmp_path):
        """
        Property 6: embed → store → retrieve must return the original text.
        Uses real Embedder to verify full round-trip integrity.
        """
        embedder = Embedder("all-MiniLM-L6-v2")
        store = _make_store(tmp_path)

        original_text = "The insured vehicle must be registered in India."
        chunks = [{"text": original_text, "page": 1, "chunk_index": 0}]
        embedding = embedder.embed([original_text])
        store.add_chunks(chunks, embedding)

        results = store.query(embedder.embed_query(original_text), top_k=1)
        assert results[0]["text"] == original_text, (
            "Round-trip text integrity failed: retrieved text differs from stored text"
        )
