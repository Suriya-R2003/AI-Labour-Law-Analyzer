"""
PDF Reader Utility
==================
Extracts text content from PDF files for labour law document analysis.

This module uses pdfplumber for robust text extraction with comprehensive
error handling for:
  - Empty PDFs (0 pages)
  - Corrupted / unreadable PDFs
  - Password-protected PDFs
  - PDFs with no selectable text (scanned images)
  - Unsupported file types

This module can be used standalone or imported by the FastAPI backend services.
"""

from typing import Optional
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    pdfplumber = None  # type: ignore


# ─── Constants ────────────────────────────────────────────────────────────────────

MIN_CHARS_PER_PAGE = 10  # Minimum characters to consider a page as having text


# ─── Core Extraction Functions ────────────────────────────────────────────────────


def extract_text_from_pdf(pdf_path: str) -> Optional[dict]:
    """
    Extract text content from a PDF file.

    Uses pdfplumber for extraction with full error handling.

    Args:
        pdf_path: Absolute or relative path to the PDF file.

    Returns:
        Dictionary with extraction results:
        {
            "filename": str,
            "pages": int,
            "characters": int,
            "text": str,
            "success": bool,
            "error": str | None
        }
    """
    path = Path(pdf_path)

    # ── Validate file exists ────────────────────────────────────────────────
    if not path.exists():
        return {
            "filename": path.name,
            "pages": 0,
            "characters": 0,
            "text": "",
            "success": False,
            "error": f"File not found: {pdf_path}",
        }

    # ── Validate file extension ─────────────────────────────────────────────
    if path.suffix.lower() != ".pdf":
        return {
            "filename": path.name,
            "pages": 0,
            "characters": 0,
            "text": "",
            "success": False,
            "error": "Unsupported file type. Only PDF files are accepted.",
        }

    # ── Check pdfplumber availability ───────────────────────────────────────
    if pdfplumber is None:
        return {
            "filename": path.name,
            "pages": 0,
            "characters": 0,
            "text": "",
            "success": False,
            "error": "pdfplumber is not installed. Run: pip install pdfplumber",
        }

    # ── Attempt extraction ──────────────────────────────────────────────────
    try:
        return _extract_with_pdfplumber(path)
    except Exception as e:
        error_message = str(e).lower()

        # Detect password-protected PDFs
        if "password" in error_message or "encrypted" in error_message:
            return {
                "filename": path.name,
                "pages": 0,
                "characters": 0,
                "text": "",
                "success": False,
                "error": "This PDF is password-protected. Please upload an unprotected document.",
            }

        # Detect corrupted / unreadable PDFs
        if any(
            kw in error_message
            for kw in ["damaged", "corrupt", "invalid", "not a pdf"]
        ):
            return {
                "filename": path.name,
                "pages": 0,
                "characters": 0,
                "text": "",
                "success": False,
                "error": "This PDF appears to be corrupted or damaged. Please upload a valid document.",
            }

        # Generic extraction failure
        return {
            "filename": path.name,
            "pages": 0,
            "characters": 0,
            "text": "",
            "success": False,
            "error": f"Failed to extract text from PDF: {str(e)}",
        }


def _extract_with_pdfplumber(path: Path) -> dict:
    """
    Internal extraction using pdfplumber.

    Args:
        path: Path object pointing to the PDF file.

    Returns:
        Dictionary with extraction results.
    """
    with pdfplumber.open(str(path)) as pdf:
        total_pages = len(pdf.pages)

        # ── Check for empty PDF ─────────────────────────────────────────────
        if total_pages == 0:
            return {
                "filename": path.name,
                "pages": 0,
                "characters": 0,
                "text": "",
                "success": False,
                "error": "This PDF contains no pages. It may be an empty document.",
            }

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
            return {
                "filename": path.name,
                "pages": total_pages,
                "characters": 0,
                "text": "",
                "success": False,
                "error": (
                    "No selectable text found in this PDF. "
                    "It appears to be a scanned document. "
                    "Please upload a PDF with selectable text."
                ),
            }

        return {
            "filename": path.name,
            "pages": total_pages,
            "characters": character_count,
            "text": full_text,
            "success": True,
            "error": None,
        }


def validate_pdf(pdf_path: str) -> bool:
    """
    Validate that a file is a proper, readable PDF.

    Args:
        pdf_path: Path to the file to validate.

    Returns:
        True if the file is a valid, readable PDF, False otherwise.
    """
    path = Path(pdf_path)

    if not path.exists():
        return False

    if path.suffix.lower() != ".pdf":
        return False

    if pdfplumber is None:
        return False

    try:
        with pdfplumber.open(str(path)) as pdf:
            return len(pdf.pages) > 0
    except Exception:
        return False


# ─── CLI Interface ────────────────────────────────────────────────────────────────
# When called from the command line, extract text from a PDF and output JSON.
# This allows the Next.js API route to call Python for PDF processing.
#
# Usage: python3 utils/pdf_reader.py <pdf_path>
# Output: JSON object written to stdout

if __name__ == "__main__":
    import json
    import sys

    if len(sys.argv) != 2:
        print(json.dumps({
            "filename": "",
            "pages": 0,
            "characters": 0,
            "text": "",
            "success": False,
            "error": "Usage: python3 pdf_reader.py <pdf_path>",
        }))
        sys.exit(1)

    pdf_path = sys.argv[1]
    result = extract_text_from_pdf(pdf_path)
    print(json.dumps(result))
