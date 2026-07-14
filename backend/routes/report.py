"""
Report Route
============
FastAPI route for enterprise compliance report generation.

This endpoint:
1. Receives comparison data + AI analysis data + company name + format
2. Generates professional PDF and/or DOCX reports
3. Returns file information for download

Reports are stored in data/reports/ and can be:
- Downloaded via GET /reports/{filename}/download
- Listed via GET /reports
- Deleted via DELETE /reports/{filename}
"""

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from ..models import (
    ReportRequest,
    ReportResponse,
    ReportHistoryResponse,
    ReportDeleteResponse,
)
from ..services.report_service import (
    generate_report,
    list_reports,
    delete_report,
    get_report_path,
)

# ─── Router Setup ─────────────────────────────────────────────────────────────────

router = APIRouter(prefix="", tags=["reports"])


# ─── Generate Report ──────────────────────────────────────────────────────────────


@router.post("/generate-report", response_model=ReportResponse)
async def create_report(request: ReportRequest):
    """
    Generate a professional compliance report.

    Supports PDF, DOCX, or both formats. The report includes:
    - Cover page with company name and report ID
    - Executive summary with risk and compliance score
    - Dashboard snapshot with rendered chart images
    - Detailed change analysis
    - Compliance checklist with checkboxes
    - Executive recommendations grouped by urgency
    - Appendix with comparison summary and system info
    """
    # Validate format
    if request.format not in ("pdf", "docx", "both"):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid format '{request.format}'. Must be 'pdf', 'docx', or 'both'.",
        )

    # Validate that we have data
    if not request.compare_data:
        raise HTTPException(
            status_code=400,
            detail="Comparison data is required to generate a report.",
        )

    if not request.analyze_data:
        raise HTTPException(
            status_code=400,
            detail="AI analysis data is required to generate a report. Run AI analysis first.",
        )

    # Generate the report(s)
    result = generate_report(
        company_name=request.company_name,
        format_type=request.format,
        compare_data=request.compare_data,
        analyze_data=request.analyze_data,
    )

    if not result["success"]:
        raise HTTPException(
            status_code=500,
            detail=f"Report generation failed: {result.get('error', 'Unknown error')}",
        )

    return ReportResponse(**result)


# ─── List Reports ─────────────────────────────────────────────────────────────────


@router.get("/reports", response_model=ReportHistoryResponse)
async def get_report_history():
    """
    List all generated reports.

    Returns a list of report files with filename, format, size,
    creation date, and report ID.
    """
    reports = list_reports()
    return ReportHistoryResponse(success=True, reports=reports)


# ─── Download Report ──────────────────────────────────────────────────────────────


@router.get("/reports/{filename}/download")
async def download_report(filename: str):
    """
    Download a generated report file by filename.

    The file is served as an attachment with the appropriate
    content type (application/pdf or application/vnd.openxmlformats-officedocument.wordprocessingml.document).
    """
    filepath = get_report_path(filename)
    if not filepath:
        raise HTTPException(status_code=404, detail=f"Report file '{filename}' not found.")

    # Determine media type
    if filename.endswith(".pdf"):
        media_type = "application/pdf"
    elif filename.endswith(".docx"):
        media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    else:
        media_type = "application/octet-stream"

    return FileResponse(
        path=filepath,
        filename=filename,
        media_type=media_type,
    )


# ─── Delete Report ────────────────────────────────────────────────────────────────


@router.delete("/reports/{filename}", response_model=ReportDeleteResponse)
async def remove_report(filename: str):
    """
    Delete a generated report file by filename.

    Returns success status and message.
    """
    deleted = delete_report(filename)
    if not deleted:
        raise HTTPException(
            status_code=404,
            detail=f"Report file '{filename}' not found or could not be deleted.",
        )

    return ReportDeleteResponse(
        success=True,
        message=f"Report '{filename}' deleted successfully.",
    )
