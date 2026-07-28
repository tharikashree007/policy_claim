"""
Tests for TextSplitter — property-based and unit tests.

Property 1: Chunk size invariant (Req 1.2)
  For ANY text of ANY length, every chunk must be <= 500 tokens.
"""

import tiktoken
import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from ingestion.text_splitter import TextSplitter


def count_tokens(text: str) -> int:
    """Count tokens using cl100k_base — the same tokeniser TextSplitter uses."""
    enc = tiktoken.get_encoding("cl100k_base")
    return len(enc.encode(text))


# ---------------------------------------------------------------------------
# Property-based tests
# ---------------------------------------------------------------------------

# Property 1: Chunk size invariant
# No matter what text we feed in, no chunk should exceed 500 tokens.
@given(text=st.text(min_size=1, max_size=10_000))
@settings(max_examples=100, deadline=None)
def test_chunk_size_invariant(text):
    """Every produced chunk must have <= 500 tokens."""
    splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
    chunks = splitter.split([text])
    for chunk in chunks:
        token_count = count_tokens(chunk["text"])
        assert token_count <= 500, (
            f"Chunk exceeded 500 tokens: {token_count} tokens. "
            f"Chunk text (first 100 chars): {chunk['text'][:100]}"
        )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestTextSplitterUnit:

    def test_single_short_string_produces_at_least_one_chunk(self):
        """Any non-empty input must produce at least one chunk."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        chunks = splitter.split(["This is a short insurance policy sentence."])
        assert len(chunks) >= 1

    def test_chunk_dict_has_required_keys(self):
        """Each chunk must have text, page, and chunk_index keys."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        chunks = splitter.split(["Some policy text here."])
        for chunk in chunks:
            assert "text" in chunk
            assert "page" in chunk
            assert "chunk_index" in chunk

    def test_empty_page_list_returns_empty_list(self):
        """Empty input → empty output. No errors."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        result = splitter.split([])
        assert result == []

    def test_whitespace_only_page_is_skipped(self):
        """Pages with only whitespace are silently skipped."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        result = splitter.split(["   \n\t  "])
        assert result == []

    def test_page_numbers_are_1_indexed(self):
        """Page numbers in chunk metadata must start from 1, not 0."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        chunks = splitter.split(["First page text.", "Second page text."])
        pages_seen = {chunk["page"] for chunk in chunks}
        assert 0 not in pages_seen, "Page numbers should be 1-indexed, not 0-indexed"
        assert 1 in pages_seen

    def test_chunk_index_is_monotonically_increasing(self):
        """
        chunk_index must never decrease across the document.
        It is document-wide, not reset per page.
        """
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        # Create enough text to span multiple pages and chunks
        long_text = "Insurance policy clause. " * 100
        chunks = splitter.split([long_text, long_text])
        indices = [chunk["chunk_index"] for chunk in chunks]
        for i in range(1, len(indices)):
            assert indices[i] > indices[i - 1], (
                f"chunk_index not increasing at position {i}: "
                f"{indices[i - 1]} then {indices[i]}"
            )

    def test_multi_page_assigns_correct_page_numbers(self):
        """Chunks from page 2 must have page=2, not page=1."""
        splitter = TextSplitter(chunk_size=500, chunk_overlap=50)
        chunks = splitter.split(["Page one content.", "Page two content."])
        page_1_chunks = [c for c in chunks if c["page"] == 1]
        page_2_chunks = [c for c in chunks if c["page"] == 2]
        assert len(page_1_chunks) >= 1
        assert len(page_2_chunks) >= 1
