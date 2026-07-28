"""
Tests for Embedder — property-based and unit tests.

Property 3: Embedding dimension invariant (Req 2.1)
  For ANY list of texts, output length == input length,
  and every vector has exactly 384 dimensions.

Note: These tests load the real model (all-MiniLM-L6-v2).
The first run downloads it (~90MB). Subsequent runs use the cache.
"""

import pytest
from hypothesis import given, settings, HealthCheck
from hypothesis import strategies as st

from rag.embedder import Embedder


# Load once at module level — avoids reloading the model for every test
_embedder = Embedder("all-MiniLM-L6-v2")


# ---------------------------------------------------------------------------
# Property-based tests
# ---------------------------------------------------------------------------

# Property 3: Embedding dimension invariant
@given(texts=st.lists(
    st.text(min_size=1, max_size=200),
    min_size=1,
    max_size=10  # keep small to avoid very slow test runs
))
@settings(max_examples=30, suppress_health_check=[HealthCheck.too_slow], deadline=None)
def test_embedding_dimension_invariant(texts):
    """
    For any list of texts:
    - output length == input length
    - each vector is exactly 384 dimensions
    - all values are floats
    """
    result = _embedder.embed(texts)

    # Output count must equal input count
    assert len(result) == len(texts), (
        f"Expected {len(texts)} embeddings, got {len(result)}"
    )

    for vector in result:
        # Each vector must be exactly 384 dimensions
        assert len(vector) == 384, (
            f"Expected 384 dimensions, got {len(vector)}"
        )
        # All values must be numeric floats
        for value in vector:
            assert isinstance(value, float), (
                f"Expected float, got {type(value)}: {value}"
            )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestEmbedderUnit:

    def test_embed_returns_correct_count(self):
        """Output list length must equal input list length."""
        texts = ["clause one", "clause two", "clause three"]
        result = _embedder.embed(texts)
        assert len(result) == 3

    def test_embed_single_text_returns_one_vector(self):
        """Embedding a list of one text returns a list of one vector."""
        result = _embedder.embed(["motor vehicle insurance policy"])
        assert len(result) == 1
        assert len(result[0]) == 384

    def test_embed_produces_384_dimensional_vectors(self):
        """all-MiniLM-L6-v2 always produces 384-dimensional vectors."""
        result = _embedder.embed(["test sentence"])
        assert len(result[0]) == 384

    def test_embed_values_are_floats(self):
        """Every value in every vector must be a Python float."""
        result = _embedder.embed(["insurance exclusion clause"])
        for value in result[0]:
            assert isinstance(value, float)

    def test_embed_query_returns_flat_list(self):
        """embed_query should return a flat list[float], not list[list[float]]."""
        result = _embedder.embed_query("What does my policy cover?")
        assert isinstance(result, list)
        assert isinstance(result[0], float)
        assert len(result) == 384

    def test_similar_texts_have_similar_embeddings(self):
        """
        Semantically similar sentences should have higher cosine similarity
        than unrelated sentences. This is a sanity check on the model.
        """
        import math

        def cosine_similarity(a, b):
            dot = sum(x * y for x, y in zip(a, b))
            mag_a = math.sqrt(sum(x ** 2 for x in a))
            mag_b = math.sqrt(sum(x ** 2 for x in b))
            return dot / (mag_a * mag_b)

        similar_1 = "my car was damaged in an accident"
        similar_2 = "my vehicle was hit in a collision"
        unrelated = "I enjoy eating pizza on weekends"

        vecs = _embedder.embed([similar_1, similar_2, unrelated])
        sim_similar = cosine_similarity(vecs[0], vecs[1])
        sim_unrelated = cosine_similarity(vecs[0], vecs[2])

        assert sim_similar > sim_unrelated, (
            f"Similar texts should be closer: similar={sim_similar:.3f}, "
            f"unrelated={sim_unrelated:.3f}"
        )
