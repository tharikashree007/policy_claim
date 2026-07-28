"""
Tests for PrettyPrinter — property-based and unit tests.

Property 7: Chunk metadata round trip (Req 2.6)
  format_chunks() must include page, chunk_index, and similarity in output.
"""

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from rag.pretty_printer import PrettyPrinter


# ---------------------------------------------------------------------------
# Property-based tests
# ---------------------------------------------------------------------------

# Property 7: Chunk metadata round trip
@given(
    page=st.integers(min_value=1, max_value=999),
    chunk_index=st.integers(min_value=0, max_value=999),
    similarity=st.floats(min_value=0.0, max_value=1.0, allow_nan=False),
)
@settings(max_examples=100)
def test_chunk_metadata_round_trip(page, chunk_index, similarity):
    """
    For any valid chunk metadata, format_chunks() must include all three
    values (page, chunk_index, similarity) in the output string.
    """
    chunk = {
        "text": "This is a test insurance clause.",
        "page": page,
        "chunk_index": chunk_index,
        "similarity": similarity,
    }
    printer = PrettyPrinter()
    result = printer.format_chunks([chunk])

    assert str(page) in result, f"Page {page} not found in output"
    assert str(chunk_index) in result, f"chunk_index {chunk_index} not found in output"
    # Similarity is formatted to 2 decimal places — check the formatted value is present
    formatted_similarity = f"{similarity:.2f}"
    assert formatted_similarity in result, (
        f"Similarity {formatted_similarity} not found in output"
    )


# ---------------------------------------------------------------------------
# Unit tests
# ---------------------------------------------------------------------------

class TestPrettyPrinterUnit:

    def _sample_chunk(self, idx=0):
        return {
            "text": "The insured vehicle must be registered and have a valid policy.",
            "page": 3,
            "chunk_index": idx,
            "similarity": 0.87,
        }

    def test_single_chunk_output_contains_page(self):
        result = PrettyPrinter().format_chunks([self._sample_chunk()])
        assert "3" in result  # page number

    def test_single_chunk_output_contains_chunk_index(self):
        result = PrettyPrinter().format_chunks([self._sample_chunk(5)])
        assert "5" in result

    def test_single_chunk_output_contains_similarity(self):
        result = PrettyPrinter().format_chunks([self._sample_chunk()])
        assert "0.87" in result

    def test_text_is_truncated_to_100_chars(self):
        long_text = "A" * 200
        chunk = {"text": long_text, "page": 1, "chunk_index": 0, "similarity": 0.5}
        result = PrettyPrinter().format_chunks([chunk])
        # The preview should contain 100 A's followed by "..."
        assert "A" * 100 in result
        assert "A" * 101 not in result

    def test_multi_chunk_output_has_one_entry_per_chunk(self):
        """With 3 chunks, the output must contain 3 separate entries."""
        chunks = [self._sample_chunk(i) for i in range(3)]
        result = PrettyPrinter().format_chunks(chunks)
        # Each chunk has a "Chunk {i}" header
        assert "Chunk 0" in result
        assert "Chunk 1" in result
        assert "Chunk 2" in result

    def test_empty_input_returns_no_chunks_message(self):
        result = PrettyPrinter().format_chunks([])
        assert "no chunks" in result.lower()
