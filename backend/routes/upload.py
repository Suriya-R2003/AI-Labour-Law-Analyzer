"""
Upload Route
============
FastAPI route for handling PDF file uploads in the AI Labour Law Change Analyzer.

This endpoint:
1. Accepts two PDF files (old and new labour law documents)
2. Validates file type, size, and integrity
3. Saves files to data/uploads/ with sanitized filenames
4. Extracts text from both PDFs using pdf_service
5. Returns structured JSON with extraction results

The frontend communicates exclusively through this REST API.
"""

import os
import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, File, Form, UploadFile

from ..config import UPLOADS_DIR, MAX_FILE_SIZE
from ..models import (
    DocumentUploadResponse,
    PDFExtractionResult,
    UploadResponse,
)
from ..services.pdf_service import extract_text_from_pdf, validate_pdf_file

# ─── Router Setup ─────────────────────────────────────────────────────────────────

router = APIRouter(prefix="", tags=["upload"])


# ─── Helper Functions ─────────────────────────────────────────────────────────────


def sanitize_filename(filename: str) -> str:
    """
    Sanitize a filename to make it safe for the filesystem.

    Keeps only alphanumeric characters, dots, dashes, and underscores.
    Prefixes with a UUID to avoid collisions.

    Args:
        filename: Original filename from the upload.

    Returns:
        Safe, unique filename string.
    """
    # Extract extension
    name, ext = os.path.splitext(filename)

    # Sanitize the base name: keep only safe characters
    safe_chars = set(
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_"
    )
    safe_name = "".join(c if c in safe_chars else "_" for c in name)

    # Truncate long names and add a short UUID for uniqueness
    safe_name = safe_name[:80]
    unique_id = uuid.uuid4().hex[:8]

    return f"{safe_name}_{unique_id}{ext}"


async def process_single_upload(
    file: UploadFile, label: str
) -> tuple[Optional[DocumentUploadResponse], Optional[str]]:
    """
    Process a single uploaded PDF file.

    This function:
    1. Validates the file (type, size, emptiness)
    2. Saves it to the uploads directory
    3. Extracts text from the PDF
    4. Returns a structured response

    Args:
        file: The uploaded file object from FastAPI.
        label: Human-readable label ("old" or "new") for error messages.

    Returns:
        Tuple of (DocumentUploadResponse or None, error_message or None).
    """
    if not file or not file.filename:
        return None, f"No {label} document file provided."

    # ── Read file content ───────────────────────────────────────────────────
    content = await file.read()
    file_size = len(content)

    # ── Validate file ───────────────────────────────────────────────────────
    validation_error = validate_pdf_file(file.filename, file_size)
    if validation_error:
        return None, f"{label.capitalize()} document: {validation_error}"

    # ── Save file with sanitized name ───────────────────────────────────────
    safe_filename = sanitize_filename(file.filename)
    save_path = UPLOADS_DIR / safe_filename

    try:
        with open(save_path, "wb") as f:
            f.write(content)
    except IOError as e:
        return None, f"Failed to save {label} document: {str(e)}"

    # ── Extract text from PDF ───────────────────────────────────────────────
    extraction: PDFExtractionResult = extract_text_from_pdf(str(save_path))

    # Build the response
    doc_response = DocumentUploadResponse(
        filename=file.filename,
        size=file_size,
        saved_path=str(save_path),
        extraction=extraction,
    )

    return doc_response, None


# ─── Endpoint ─────────────────────────────────────────────────────────────────────


@router.post("/upload", response_model=UploadResponse)
async def upload_documents(
    old_document: UploadFile = File(..., description="Old labour law PDF file"),
    new_document: UploadFile = File(..., description="New labour law PDF file"),
):
    """
    Upload and process old and new labour law PDF documents.

    This endpoint:
    1. Receives both PDF files via multipart form data
    2. Validates each file (type, size, integrity)
    3. Saves files to data/uploads/
    4. Extracts text from each PDF
    5. Returns structured JSON with extraction results

    Returns:
        UploadResponse with extraction details for both documents.
    """
    # ── Process old document ────────────────────────────────────────────────
    old_response, old_error = await process_single_upload(old_document, "old")

    # ── Process new document ────────────────────────────────────────────────
    new_response, new_error = await process_single_upload(new_document, "new")

    # ── Handle errors ───────────────────────────────────────────────────────
    errors = []
    if old_error:
        errors.append(old_error)
    if new_error:
        errors.append(new_error)

    if errors:
        return UploadResponse(
            success=False,
            message="Upload completed with errors.",
            old_document=old_response,
            new_document=new_response,
            error="; ".join(errors),
        )

    # ── Success ─────────────────────────────────────────────────────────────
    return UploadResponse(
        success=True,
        message="Both documents uploaded and processed successfully.",
        old_document=old_response,
        new_document=new_response,
        error=None,
    )
