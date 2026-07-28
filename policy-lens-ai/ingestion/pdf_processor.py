import fitz  # PyMuPDF — the fitz module is PyMuPDF's Python interface
from ingestion.errors import PDFProcessingError


class PDFProcessor:
    """
    Extracts plain text from an insurance policy PDF file, page by page.

    Why PyMuPDF (fitz)?
    - 3-7x faster than alternatives like PyPDF2 or pdfplumber
    - Handles a wide range of PDF versions via its MuPDF C core
    - Built-in password detection and file validation

    Requirements: 1.1, 1.3, 1.4
    """

    def process(self, pdf_path: str) -> list:
        """
        Open a PDF and extract all readable text, one string per page.

        Args:
            pdf_path: absolute or relative path to the PDF file

        Returns:
            list[str]: one string per page, in page order (1-indexed metadata
                       is handled by the TextSplitter downstream)

        Raises:
            PDFProcessingError: if the file is not a valid PDF,
                                is password-protected, or contains no text
        """
        # --- Step 1: Open the file ---
        # fitz.open() raises fitz.FileDataError if the file is not a valid PDF
        # We catch it and convert to our own PDFProcessingError so callers
        # don't need to import fitz just to handle this error
        try:
            doc = fitz.open(pdf_path)
        except fitz.FileDataError as e:
            raise PDFProcessingError(
                f"Cannot open '{pdf_path}': not a valid PDF file. "
                f"Original error: {e}"
            )
        except FileNotFoundError:
            raise PDFProcessingError(
                f"File not found: '{pdf_path}'. Please check the file path."
            )

        # --- Step 2: Check for password protection ---
        # doc.needs_pass is True if the PDF requires a password to read
        # We cannot extract text from encrypted PDFs without the password
        if doc.needs_pass:
            doc.close()
            raise PDFProcessingError(
                f"'{pdf_path}' is password-protected. "
                f"Please provide an unprotected PDF."
            )

        # --- Step 3: Extract text from every page ---
        # page.get_text("text") returns the plain text content of one page
        # "text" mode preserves line breaks and basic layout
        pages_text = []
        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text("text")
            pages_text.append(text)  # Keep even empty pages for index alignment

        doc.close()

        # --- Step 4: Validate that text was actually extracted ---
        # If all pages are empty, this is likely a scanned image-only PDF
        # OCR is outside the scope of this project
        combined_text = "".join(pages_text).strip()
        if not combined_text:
            raise PDFProcessingError(
                f"'{pdf_path}' contains no extractable text. "
                f"It may be a scanned image-only document. "
                f"Please provide a PDF with selectable text."
            )

        return pages_text
