from rag.embedder import Embedder
from rag.vector_store import VectorStore
from ingestion.errors import VectorStoreEmptyError


class RAGPipeline:
    """
    The RAG (Retrieval-Augmented Generation) pipeline.

    This class wires together the Embedder and VectorStore to provide
    two clean operations:
    - ingest(chunks): embed and store all document chunks
    - query(text):    embed a query and retrieve the most relevant chunks

    Why a separate RAGPipeline class?
    The Orchestrator only needs to call pipeline.query(text).
    It should not need to know that an Embedder and VectorStore exist.
    RAGPipeline hides that complexity behind a simple interface.
    This is the Facade design pattern.

    Requirements: 1.5, 2.4, 2.5
    """

    def __init__(self, embedder: Embedder, vector_store: VectorStore):
        """
        Args:
            embedder:     shared Embedder instance (same model for ingest + query)
            vector_store: shared VectorStore instance (ChromaDB)

        Both are injected — not created here. This makes the pipeline
        testable (you can pass mocks) and avoids loading the model twice.
        """
        self.embedder = embedder
        self.vector_store = vector_store

    def ingest(self, chunks: list) -> None:
        """
        Embed all chunks and store them in the VectorStore.

        This is the ingestion path — called once per PDF upload.

        Args:
            chunks: list[dict] from TextSplitter, each with text/page/chunk_index

        Process:
            1. Extract all chunk texts into a list
            2. Pass to Embedder.embed() — returns a parallel list of vectors
            3. Pass both chunks and vectors to VectorStore.add_chunks()

        Why embed all chunks at once (not one by one)?
        model.encode() is batched — processing all texts in one forward pass
        is significantly faster than N separate calls.
        """
        texts = [chunk["text"] for chunk in chunks]
        embeddings = self.embedder.embed(texts)  # list[list[float]]
        self.vector_store.add_chunks(chunks, embeddings)

    def query(self, query_text: str, top_k: int = 5) -> list:
        """
        Find the top_k policy chunks most relevant to the user's question.

        This is the query path — called on every user question.

        Args:
            query_text: the user's natural language question
            top_k:      number of chunks to retrieve (default 5)

        Returns:
            list[dict]: top_k chunks sorted by similarity (most similar first)
                        each dict has: text, page, chunk_index, similarity

        Raises:
            VectorStoreEmptyError: if no PDF has been ingested yet
                                   (re-raised from VectorStore for the
                                    Orchestrator to catch and handle)

        Process:
            1. Embed the query using the same model as ingestion
               (critical — both must use the same vector space)
            2. Search ChromaDB for the top_k nearest vectors
            3. Return the matching chunk dicts
        """
        query_embedding = self.embedder.embed_query(query_text)
        # VectorStoreEmptyError is intentionally not caught here —
        # it propagates to the Orchestrator which converts it to a user message
        return self.vector_store.query(query_embedding, top_k=top_k)
