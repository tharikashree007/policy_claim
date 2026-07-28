# errors.py — custom exception classes for the ingestion and RAG pipeline
#
# Why custom exceptions?
# Using specific exception types (not generic Exception) lets callers catch
# exactly the error they care about. The Orchestrator can catch VectorStoreEmptyError
# without accidentally swallowing unrelated errors.


class PDFProcessingError(Exception):
    """
    Raised when a PDF file cannot be processed.

    Covers:
    - File is not a valid PDF
    - PDF is password-protected
    - PDF contains no extractable text (image-only / scanned document)
    """
    pass


class VectorStoreEmptyError(Exception):
    """
    Raised when a query is attempted against a ChromaDB collection that
    contains no documents. This means no PDF has been ingested yet.
    """
    pass
