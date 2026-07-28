class PrettyPrinter:
    """
    Formats retrieved chunk metadata into a human-readable string.

    Used in two places:
    1. main.py — prints which policy chunks were used to answer a query
    2. Debugging — shows page/chunk/similarity so you can verify retrieval quality

    Requirements: 2.6
    """

    def format_chunks(self, chunks: list) -> str:
        """
        Format a list of retrieved chunk dicts into a readable summary.

        Args:
            chunks: list[dict] from VectorStore.query() — each has
                    text, page, chunk_index, similarity

        Returns:
            str: formatted string, one entry per chunk separated by blank lines

        Format per chunk:
            Chunk {chunk_index} | Page {page} | Similarity: {similarity:.2f}
            {first 100 chars of text}...

        Property 7: The output must contain page, chunk_index, and similarity
        for every chunk — verified by property-based tests.
        """
        if not chunks:
            return "No chunks retrieved."

        lines = []
        for chunk in chunks:
            header = (
                f"Chunk {chunk['chunk_index']} | "
                f"Page {chunk['page']} | "
                f"Similarity: {chunk['similarity']:.2f}"
            )
            # Truncate to 100 chars to keep output readable
            preview = chunk["text"][:100].replace("\n", " ")
            entry = f"{header}\n{preview}..."
            lines.append(entry)

        # Join entries with a blank line between each for readability
        return "\n\n".join(lines)
