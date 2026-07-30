"""
legal/notice_parser.py

Extracts and pre-processes text from legal notice PDFs.
Reuses the existing PDFProcessor — no new PDF library needed.
"""
import logging
from typing import List

from ingestion.pdf_processor import PDFProcessor
from ingestion.errors import PDFProcessingError

logger = logging.getLogger(__name__)


class NoticeParser:
    """
    Thin wrapper around PDFProcessor for legal notice documents.

    Responsibilities:
    - Extract full text from a legal notice PDF
    - Return page-by-page text list (same format as PDFProcessor)
    - Provide a single combined text string for LLM analysis
    """

    def __init__(self) -> None:
        self._processor = PDFProcessor()

    def extract_text(self, pdf_path: str) -> List[str]:
        """
        Extract text from a legal notice PDF, page by page.

        Args:
            pdf_path: Path to the PDF file.

        Returns:
            List of page text strings.

        Raises:
            PDFProcessingError: if the file is invalid or unreadable.
        """
        logger.info("NoticeParser: extracting text from %s", pdf_path)
        return self._processor.process(pdf_path)

    def extract_combined(self, pdf_path: str) -> str:
        """
        Extract and return all text as a single string.

        Args:
            pdf_path: Path to the PDF file.

        Returns:
            Full document text.
        """
        pages = self.extract_text(pdf_path)
        return "\n\n".join(p.strip() for p in pages if p.strip())
