"""
PDF Service
===========
Core service for PDF text extraction in the AI Labour Law Change Analyzer.

This module wraps pdfplumber to provide robust PDF text extraction
with comprehensive error handling for:
  - Empty PDFs (0 pages)
  - Corrupted / unreadable PDFs
  - Password-protected PDFs
  - PDFs with no selectable text (scanned images)
  - Unsupported file types

All PDF processing happens server-side. The frontend never handles PDF extraction.
"""

import pdfplumber
from pathlib import Path
from typing import Optional

# Import shared models using relative imports for proper module resolution
from ..models import PDFExtractionResult
from ..config import UPLOADS_DIR


# ─── Constants ────────────────────────────────────────────────────────────────────

# Minimum characters per page to consider it as having "selectable text".
# If a page has fewer characters than this, it may be a scanned image.
MIN_CHARS_PER_PAGE = 10

# Maximum text preview length for frontend display
PREVIEW_MAX_LENGTH = 1000


# ─── Core Extraction Functions ────────────────────────────────────────────────────


def extract_text_from_pdf(pdf_path: str) -> PDFExtractionResult:
    """
    Extract text content from a PDF file using pdfplumber.

    This is the primary extraction function. It handles all error cases
    and returns a structured result object.

    Args:
        pdf_path: Absolute or relative path to the PDF file.

    Returns:
        PDFExtractionResult with extraction data or error details.
    """
    path = Path(pdf_path)

    # ── Validate file exists ────────────────────────────────────────────────
    if not path.exists():
        return PDFExtractionResult(
            filename=path.name,
            pages=0,
            characters=0,
            text="",
            success=False,
            error=f"File not found: {pdf_path}",
        )

    # ── Validate file extension ─────────────────────────────────────────────
    if path.suffix.lower() != ".pdf":
        return PDFExtractionResult(
            filename=path.name,
            pages=0,
            characters=0,
            text="",
            success=False,
            error="Unsupported file type. Only PDF files are accepted.",
        )

    # ── Attempt extraction ──────────────────────────────────────────────────
    try:
        return _extract_with_pdfplumber(path)
    except Exception as e:
        error_message = str(e).lower()

        # Detect password-protected PDFs
        if "password" in error_message or "encrypted" in error_message:
            return PDFExtractionResult(
                filename=path.name,
                pages=0,
                characters=0,
                text="",
                success=False,
                error="This PDF is password-protected. Please upload an unprotected document.",
            )

        # Detect corrupted / unreadable PDFs
        if "damaged" in error_message or "corrupt" in error_message or "invalid" in error_message:
            return PDFExtractionResult(
                filename=path.name,
                pages=0,
                characters=0,
                text="",
                success=False,
                error="This PDF appears to be corrupted or damaged. Please upload a valid document.",
            )

        # Generic extraction failure
        return PDFExtractionResult(
            filename=path.name,
            pages=0,
            characters=0,
            text="",
            success=False,
            error=f"Failed to extract text from PDF: {str(e)}",
        )


def _extract_with_pdfplumber(path: Path) -> PDFExtractionResult:
    """
    Internal extraction using pdfplumber.

    Args:
        path: Path object pointing to the PDF file.

    Returns:
        PDFExtractionResult with extracted text data.
    """
    with pdfplumber.open(str(path)) as pdf:
        total_pages = len(pdf.pages)

        # ── Check for empty PDF ─────────────────────────────────────────────
        if total_pages == 0:
            return PDFExtractionResult(
                filename=path.name,
                pages=0,
                characters=0,
                text="",
                success=False,
                error="This PDF contains no pages. It may be an empty document.",
            )

        # ── Extract text from each page ─────────────────────────────────────
        page_texts: list[str] = []
        pages_with_no_text = 0

        for page in pdf.pages:
            page_text = page.extract_text() or ""
            page_texts.append(page_text)

            # Track pages with no selectable text
            if len(page_text.strip()) < MIN_CHARS_PER_PAGE:
                pages_with_no_text += 1

        # Combine all page texts with page separators
        full_text = "\n\n".join(page_texts)
        character_count = len(full_text)

        # ── Check for no selectable text (scanned PDF) ──────────────────────
        if pages_with_no_text == total_pages:
            return PDFExtractionResult(
                filename=path.name,
                pages=total_pages,
                characters=0,
                text="",
                success=False,
                error=(
                    "No selectable text found in this PDF. "
                    "It appears to be a scanned document. "
                    "Please upload a PDF with selectable text."
                ),
            )

        return PDFExtractionResult(
            filename=path.name,
            pages=total_pages,
            characters=character_count,
            text=full_text,
            success=True,
            error=None,
        )


# ─── Utility Functions ────────────────────────────────────────────────────────────


def get_text_preview(text: str, max_length: int = PREVIEW_MAX_LENGTH) -> str:
    """
    Get a truncated preview of extracted text.

    Args:
        text: Full extracted text.
        max_length: Maximum number of characters to include.

    Returns:
        Truncated text with ellipsis if it exceeds max_length.
    """
    if not text:
        return ""
    if len(text) <= max_length:
        return text
    return text[:max_length] + "..."


def validate_pdf_file(file_path: str, file_size: int) -> Optional[str]:
    """
    Validate a PDF file before processing.

    Checks file extension, size, and basic readability.

    Args:
        file_path: Path to the uploaded file.
        file_size: Size of the file in bytes.

    Returns:
        None if valid, or an error message string if invalid.
    """
    path = Path(file_path)

    # Check extension
    if path.suffix.lower() != ".pdf":
        return "Only PDF files are accepted. Please upload a .pdf file."

    # Check file size (50 MB limit)
    max_size = 50 * 1024 * 1024
    if file_size > max_size:
        size_mb = file_size / (1024 * 1024)
        return f"File size ({size_mb:.1f} MB) exceeds the 50 MB limit."

    # Check file is not empty
    if file_size == 0:
        return "The uploaded file is empty (0 bytes)."

    return None
