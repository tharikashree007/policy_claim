import os
from langchain_text_splitters import RecursiveCharacterTextSplitter


class TextSplitter:
    """
    Splits per-page text from PDFProcessor into overlapping, token-bounded chunks.

    Why token-based splitting?
    LLMs measure context window capacity in tokens, not characters.
    A "500 character" chunk could be 100 tokens or 400 tokens depending on
    the language. Using tiktoken-based splitting gives precise token control.

    Why RecursiveCharacterTextSplitter?
    It tries to split at natural boundaries first:
      paragraph breaks (\n\n) → line breaks (\n) → spaces → characters
    This keeps insurance clauses and sentences intact where possible,
    rather than cutting blindly at a fixed character position.

    Requirements: 1.2, 1.5
    """

    def __init__(self, chunk_size: int = None, chunk_overlap: int = None):
        """
        Args:
            chunk_size:    max tokens per chunk (default from env: 500)
            chunk_overlap: token overlap between consecutive chunks (default: 50)
                           Overlap ensures that context spanning a chunk boundary
                           is not lost — both adjacent chunks see it.
        """
        self.chunk_size = chunk_size or int(os.environ.get("CHUNK_SIZE", "500"))
        self.chunk_overlap = chunk_overlap or int(os.environ.get("CHUNK_OVERLAP", "50"))

    def split(self, pages: list) -> list:
        """
        Split a list of page text strings into token-bounded chunk dicts.

        Args:
            pages: list[str] — one string per PDF page (from PDFProcessor)

        Returns:
            list[dict]: each dict has keys:
                - "text"        (str)  — the chunk's text content
                - "page"        (int)  — 1-indexed source page number
                - "chunk_index" (int)  — 0-indexed position across the whole document

        Design note:
            chunk_index is document-wide (not reset per page). This means
            chunk 42 is always chunk 42, regardless of which page it came from.
            This makes IDs in ChromaDB stable and unique.
        """
        # Build the splitter once, configured for token counting
        # from_tiktoken_encoder uses tiktoken's cl100k_base tokeniser
        # (same tokeniser used by GPT-4 and Llama models for context counting)
        splitter = RecursiveCharacterTextSplitter.from_tiktoken_encoder(
            chunk_size=self.chunk_size,
            chunk_overlap=self.chunk_overlap,
        )

        chunks = []
        global_chunk_index = 0  # counter that never resets across pages

        for page_number, page_text in enumerate(pages, start=1):  # 1-indexed pages
            # Skip empty or whitespace-only pages silently
            if not page_text.strip():
                continue

            # split_text returns a list of strings for this page
            page_chunks = splitter.split_text(page_text)

            for chunk_text in page_chunks:
                chunks.append({
                    "text": chunk_text,
                    "page": page_number,
                    "chunk_index": global_chunk_index,
                })
                global_chunk_index += 1

        return chunks
