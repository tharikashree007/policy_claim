import os
import ssl
import urllib3

# Disable SSL verification for HuggingFace model downloads.
# Required in corporate/antivirus environments that intercept HTTPS with
# a self-signed certificate (common with Zscaler, Cisco Umbrella, etc.)
os.environ["CURL_CA_BUNDLE"] = ""
os.environ["REQUESTS_CA_BUNDLE"] = ""
os.environ["HF_HUB_DISABLE_SSL"] = "1"
os.environ["TRANSFORMERS_VERBOSITY"] = "error"
# huggingface_hub respects this env var to skip SSL verification
os.environ["HUGGINGFACE_HUB_VERBOSITY"] = "error"

# Suppress insecure-request warnings
urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

try:
    ssl._create_default_https_context = ssl._create_unverified_context
except Exception:
    pass

# Patch requests BEFORE importing huggingface_hub / sentence_transformers
try:
    import requests
    _orig_request = requests.Session.request
    def _no_ssl_request(self, method, url, **kwargs):
        kwargs["verify"] = False
        return _orig_request(self, method, url, **kwargs)
    requests.Session.request = _no_ssl_request
    # Also patch the module-level get/post shortcuts
    requests.get = lambda url, **kw: requests.Session().get(url, **kw)
except Exception:
    pass

# Patch huggingface_hub's internal session
try:
    import huggingface_hub.utils._http as _hf_http
    import requests as _requests
    class _NoSSLSession(_requests.Session):
        def request(self, method, url, **kwargs):
            kwargs["verify"] = False
            return super().request(method, url, **kwargs)
    _hf_http._session = _NoSSLSession()
except Exception:
    pass

from sentence_transformers import SentenceTransformer


class Embedder:
    """
    Converts text strings into dense float vectors (embeddings) using
    a locally-running Sentence Transformers model.

    Why local embeddings?
    - No API key required
    - No per-call cost
    - No network latency for embedding calls
    - The model can be studied in detail — all weights are local

    Model: all-MiniLM-L6-v2
    - Output: 384-dimensional float vectors
    - Fast on CPU
    - Good semantic similarity for English text
    - Well-suited for retrieval tasks (what RAG needs)

    The same Embedder instance is shared between the ingestion path
    (embedding chunks) and the query path (embedding user questions).
    This ensures both use the exact same vector space — critical for
    cosine similarity to work correctly.

    Requirements: 2.1
    """

    def __init__(self, model_name: str = "all-MiniLM-L6-v2"):
        """
        Load the embedding model into memory.

        Args:
            model_name: Sentence Transformers model identifier.
                        First call downloads the model; subsequent calls
                        use the cached version (~90MB on disk).
        """
        # SentenceTransformer loads the model into RAM on construction
        # This is the only expensive operation — embed() calls are fast
        self.model = SentenceTransformer(model_name)
        self.model_name = model_name

    def embed(self, texts: list) -> list:
        """
        Convert a list of text strings into a list of embedding vectors.

        Args:
            texts: list[str] — the texts to embed (chunks during ingestion,
                               or a single query wrapped in a list)

        Returns:
            list[list[float]]: each element is a 384-dimensional float vector.
                               Length of output == length of input (Property 3).

        Internal logic:
            model.encode() returns a NumPy 2D array of shape (N, 384).
            We convert to list[list[float]] for ChromaDB compatibility —
            ChromaDB expects plain Python lists, not NumPy arrays.
        """
        # encode() is batched — it processes all texts in one forward pass
        # show_progress_bar=False keeps output clean during ingestion
        embeddings_array = self.model.encode(texts, show_progress_bar=False)

        # Convert NumPy array → list of Python floats
        # .tolist() handles the NumPy → Python type conversion
        return embeddings_array.tolist()

    def embed_query(self, query: str) -> list:
        """
        Embed a single query string.

        This is a convenience wrapper around embed() for the query path.
        Returns a single flat list[float] instead of list[list[float]].

        Args:
            query: the user's natural language question

        Returns:
            list[float]: 384-dimensional vector for this query
        """
        return self.embed([query])[0]
