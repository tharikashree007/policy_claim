import chromadb
from ingestion.errors import VectorStoreEmptyError


class VectorStore:
    """
    Persists chunk embeddings in ChromaDB and retrieves the most
    semantically similar chunks for a given query vector.

    Why ChromaDB?
    - Embedded local database — no separate server process required
    - PersistentClient means data survives process restarts
    - Python-native API
    - HNSW index enables fast approximate nearest-neighbour search
    - Well-suited for learning vector search before scaling to hosted solutions

    Similarity measure: cosine similarity
    ChromaDB stores distances (lower = more similar for cosine).
    We convert to similarity score: similarity = 1 - distance
    So higher score = more relevant.

    Requirements: 2.2, 2.3, 2.4, 2.5
    """

    def __init__(self, persist_path: str, collection_name: str):
        """
        Create or connect to an existing ChromaDB collection.

        Args:
            persist_path:     path on disk where ChromaDB stores its data
            collection_name:  name of the collection (like a table name in SQL)

        The collection is created with cosine distance metric.
        get_or_create_collection is idempotent — calling it twice is safe.
        """
        self.collection_name = collection_name

        # PersistentClient writes data to disk — survives process restarts
        self.client = chromadb.PersistentClient(path=persist_path)

        # Create or connect to the collection
        # metadata={"hnsw:space": "cosine"} configures cosine distance
        # The HNSW (Hierarchical Navigable Small World) index makes
        # approximate nearest-neighbour search fast even with large collections
        self.collection = self.client.get_or_create_collection(
            name=collection_name,
            metadata={"hnsw:space": "cosine"}
        )

    def add_chunks(self, chunks: list, embeddings: list) -> None:
        """
        Store chunk texts, their embeddings, and metadata in ChromaDB.

        Args:
            chunks:     list[dict] from TextSplitter — each has text, page, chunk_index
            embeddings: list[list[float]] from Embedder — parallel list to chunks

        ID format: "{collection_name}-{chunk_index}"
        Using a deterministic ID means re-ingesting the same document is
        idempotent — upsert replaces existing entries rather than duplicating.

        upsert vs add:
        - add() fails if an ID already exists
        - upsert() updates if exists, inserts if new — safer for re-ingestion
        """
        ids = [f"{self.collection_name}-{chunk['chunk_index']}" for chunk in chunks]
        documents = [chunk["text"] for chunk in chunks]
        metadatas = [
            {"page": chunk["page"], "chunk_index": chunk["chunk_index"]}
            for chunk in chunks
        ]

        self.collection.upsert(
            ids=ids,
            embeddings=embeddings,
            documents=documents,
            metadatas=metadatas,
        )

    def query(self, query_embedding: list, top_k: int = 5) -> list:
        """
        Find the top_k chunks most semantically similar to the query vector.

        Args:
            query_embedding: list[float] — the embedded user query (384 dims)
            top_k:           number of results to return (default 5)

        Returns:
            list[dict]: each dict has:
                - "text"        (str)   — the chunk's text content
                - "page"        (int)   — source page number
                - "chunk_index" (int)   — position in the document
                - "similarity"  (float) — 0.0–1.0, higher = more relevant

        Raises:
            VectorStoreEmptyError: if no documents have been ingested yet

        Distance → Similarity conversion:
            ChromaDB cosine distance: 0.0 = identical, 2.0 = opposite
            We use: similarity = 1 - distance
            So similarity: 1.0 = identical, 0.0 = unrelated
        """
        # Guard: do not query an empty collection
        if self.collection.count() == 0:
            raise VectorStoreEmptyError(
                "No policy document has been loaded. "
                "Please ingest a PDF first using the 'ingest' command."
            )

        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=top_k,
            include=["documents", "metadatas", "distances"],
        )

        # ChromaDB returns nested lists (one list per query)
        # We sent one query, so we take index [0]
        documents = results["documents"][0]
        metadatas = results["metadatas"][0]
        distances = results["distances"][0]

        retrieved = []
        for doc, meta, distance in zip(documents, metadatas, distances):
            retrieved.append({
                "text": doc,
                "page": meta.get("page", 0),
                "chunk_index": meta.get("chunk_index", 0),
                "similarity": round(1.0 - distance, 4),  # convert distance → similarity
            })

        return retrieved
