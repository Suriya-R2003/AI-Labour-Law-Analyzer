"""
Pydantic Models
===============
Data models for the AI Labour Law Change Analyzer API.

These models define the request/response schemas used across
all API endpoints, ensuring type safety and automatic validation.
"""

from pydantic import BaseModel, Field
from typing import Optional, List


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


# ─── Comparison Models ────────────────────────────────────────────────────────────


class CompareRequest(BaseModel):
    """Request body for the /compare endpoint."""

    old_text: str = Field(..., description="Full text content of the old labour law document")
    new_text: str = Field(..., description="Full text content of the new labour law document")


class ComparisonSummary(BaseModel):
    """Summary counts of change types detected during comparison."""

    added: int = Field(..., description="Number of added sections")
    removed: int = Field(..., description="Number of removed sections")
    modified: int = Field(..., description="Number of modified sections")
    unchanged: int = Field(..., description="Number of unchanged sections")


class ChangeEntry(BaseModel):
    """A single detected change between the two documents."""

    type: str = Field(..., description="Change type: Added, Removed, Modified, or Unchanged")
    section: str = Field(..., description="Section name or identifier")
    old_text: str = Field(..., description="Original text (empty for Added)")
    new_text: str = Field(..., description="New text (empty for Removed)")


class CompareResponse(BaseModel):
    """Response for the /compare endpoint."""

    success: bool = Field(..., description="Whether the comparison was successful")
    summary: Optional[ComparisonSummary] = Field(
        None, description="Summary counts of changes"
    )
    changes: Optional[List[ChangeEntry]] = Field(
        None, description="List of detected changes"
    )
    error: Optional[str] = Field(None, description="Error message if comparison failed")


# ─── AI Analysis Models ────────────────────────────────────────────────────────────


class AnalyzeRequest(BaseModel):
    """Request body for the /analyze endpoint."""

    summary: Optional[ComparisonSummary] = Field(
        None, description="Comparison summary counts"
    )
    changes: Optional[List[ChangeEntry]] = Field(
        None, description="List of detected changes from comparison"
    )


class AIChangeAnalysis(BaseModel):
    """AI analysis for a single detected change."""

    section: str = Field(..., description="Section name")
    explanation: str = Field(..., description="Plain English explanation of the change")
    impact: str = Field(..., description="Business impact assessment")
    risk: str = Field(..., description="Risk level: High, Medium, or Low")
    urgency: str = Field(..., description="Urgency: Immediate, Within 30 days, or Future")
    recommended_actions: List[str] = Field(
        default_factory=list, description="List of recommended actions"
    )


class AnalyzeResponse(BaseModel):
    """Response for the /analyze endpoint."""

    success: bool = Field(..., description="Whether the AI analysis was successful")
    overall_summary: Optional[str] = Field(
        None, description="Executive summary of compliance implications"
    )
    overall_risk: Optional[str] = Field(
        None, description="Overall risk level: High, Medium, or Low"
    )
    affected_departments: Optional[List[str]] = Field(
        None, description="List of affected departments"
    )
    changes: Optional[List[AIChangeAnalysis]] = Field(
        None, description="AI analysis for each detected change"
    )
    compliance_checklist: Optional[List[str]] = Field(
        None, description="Actionable compliance checklist items"
    )
    error: Optional[str] = Field(None, description="Error message if analysis failed")


# ─── Error Response ───────────────────────────────────────────────────────────────


class ErrorResponse(BaseModel):
    """Standard error response structure."""

    success: bool = Field(False, description="Always false for error responses")
    error: str = Field(..., description="Error message")
    detail: Optional[str] = Field(None, description="Additional error details")
