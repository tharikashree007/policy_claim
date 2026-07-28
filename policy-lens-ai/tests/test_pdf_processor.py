"""
Unit tests for PDFProcessor.

We avoid creating real PDFs in tests — instead we mock fitz.open()
to simulate different scenarios. This keeps tests fast and deterministic.
"""

import pytest
from unittest.mock import MagicMock, patch

from ingestion.pdf_processor import PDFProcessor
from ingestion.errors import PDFProcessingError


class TestPDFProcessor:

    def _make_mock_doc(self, pages_text, needs_pass=False):
        """
        Helper: create a mock fitz document with the given page texts.

        Args:
            pages_text: list of strings, one per page
            needs_pass: simulate a password-protected PDF
        """
        mock_doc = MagicMock()
        mock_doc.needs_pass = needs_pass
        mock_doc.__len__ = MagicMock(return_value=len(pages_text))

        # Simulate fitz page objects — each returns text via get_text("text")
        mock_pages = []
        for text in pages_text:
            mock_page = MagicMock()
            mock_page.get_text.return_value = text
            mock_pages.append(mock_page)

        mock_doc.__getitem__ = MagicMock(side_effect=lambda i: mock_pages[i])
        return mock_doc

    # ------------------------------------------------------------------
    # Happy path
    # ------------------------------------------------------------------

    def test_valid_pdf_returns_list_of_page_strings(self):
        """A valid 3-page PDF returns a list of 3 strings."""
        pages = ["Page 1 text about premium.", "Page 2 text about exclusions.", "Page 3 contact info."]
        mock_doc = self._make_mock_doc(pages)

        with patch("ingestion.pdf_processor.fitz.open", return_value=mock_doc):
            result = PDFProcessor().process("policy.pdf")

        assert isinstance(result, list)
        assert len(result) == 3
        assert result[0] == "Page 1 text about premium."

    def test_single_page_pdf_returns_list_with_one_element(self):
        """Single-page PDF returns a list of length 1."""
        mock_doc = self._make_mock_doc(["Only one page of text here."])
        with patch("ingestion.pdf_processor.fitz.open", return_value=mock_doc):
            result = PDFProcessor().process("single.pdf")
        assert len(result) == 1

    # ------------------------------------------------------------------
    # Error cases
    # ------------------------------------------------------------------

    def test_non_pdf_file_raises_pdf_processing_error(self):
        """A non-PDF file (e.g. .docx, .txt) raises PDFProcessingError."""
        import fitz as real_fitz
        with patch("ingestion.pdf_processor.fitz.open", side_effect=real_fitz.FileDataError("not a pdf")):
            with pytest.raises(PDFProcessingError) as exc_info:
                PDFProcessor().process("document.docx")
        assert "not a valid PDF" in str(exc_info.value)

    def test_file_not_found_raises_pdf_processing_error(self):
        """A missing file raises PDFProcessingError with a clear message."""
        with patch("ingestion.pdf_processor.fitz.open", side_effect=FileNotFoundError):
            with pytest.raises(PDFProcessingError) as exc_info:
                PDFProcessor().process("nonexistent.pdf")
        assert "not found" in str(exc_info.value).lower()

    def test_password_protected_pdf_raises_pdf_processing_error(self):
        """A password-protected PDF raises PDFProcessingError."""
        mock_doc = self._make_mock_doc([], needs_pass=True)
        with patch("ingestion.pdf_processor.fitz.open", return_value=mock_doc):
            with pytest.raises(PDFProcessingError) as exc_info:
                PDFProcessor().process("encrypted.pdf")
        assert "password" in str(exc_info.value).lower()

    def test_image_only_pdf_raises_pdf_processing_error(self):
        """
        A PDF where all pages return empty text (scanned image-only)
        raises PDFProcessingError.
        """
        # All pages return empty strings — simulates a scanned document
        mock_doc = self._make_mock_doc(["", "", ""])
        with patch("ingestion.pdf_processor.fitz.open", return_value=mock_doc):
            with pytest.raises(PDFProcessingError) as exc_info:
                PDFProcessor().process("scanned.pdf")
        assert "no extractable text" in str(exc_info.value).lower()

    def test_whitespace_only_pages_raise_pdf_processing_error(self):
        """Pages containing only whitespace are treated as no extractable text."""
        mock_doc = self._make_mock_doc(["   \n", "\t", "  \n  "])
        with patch("ingestion.pdf_processor.fitz.open", return_value=mock_doc):
            with pytest.raises(PDFProcessingError):
                PDFProcessor().process("blank.pdf")
