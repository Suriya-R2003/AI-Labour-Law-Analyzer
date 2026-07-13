"""
Pydantic Models
===============
Data models for the AI Labour Law Change Analyzer API.

These models define the request/response schemas used across
all API endpoints, ensuring type safety and automatic validation.
"""

from pydantic import BaseModel, Field
from typing import Optional


# ─── PDF Extraction Result ────────────────────────────────────────────────────────


class PDFExtractionResult(BaseModel):
    """Result of extracting text from a single PDF document."""

    filename: str = Field(..., description="Original filename of the uploaded PDF")
    pages: int = Field(..., description="Total number of pages in the PDF")
    characters: int = Field(..., description="Total character count of extracted text")
    text: str = Field(..., description="Full extracted text content")
    success: bool = Field(True, description="Whether extraction was successful")
    error: Optional[str] = Field(None, description="Error message if extraction failed")


# ─── Upload Response ──────────────────────────────────────────────────────────────


class DocumentUploadResponse(BaseModel):
    """Response for a single document upload with extraction results."""

    filename: str = Field(..., description="Original filename")
    size: int = Field(..., description="File size in bytes")
    saved_path: str = Field(..., description="Path where the file was saved")
    extraction: PDFExtractionResult = Field(
        ..., description="Text extraction results"
    )


class UploadResponse(BaseModel):
    """Top-level response for the /upload endpoint."""

    success: bool = Field(..., description="Whether the entire upload was successful")
    message: str = Field(..., description="Human-readable status message")
    old_document: Optional[DocumentUploadResponse] = Field(
        None, description="Old labour law document details"
    )
    new_document: Optional[DocumentUploadResponse] = Field(
        None, description="New labour law document details"
    )
    error: Optional[str] = Field(None, description="Error message if upload failed")


# ─── Error Response ───────────────────────────────────────────────────────────────


class ErrorResponse(BaseModel):
    """Standard error response structure."""

    success: bool = Field(False, description="Always false for error responses")
    error: str = Field(..., description="Error message")
    detail: Optional[str] = Field(None, description="Additional error details")
