"""
Analyze Route
=============
FastAPI route for AI-powered compliance analysis in the AI Labour Law Change Analyzer.

This endpoint:
1. Receives comparison results (summary + changes)
2. Sends ONLY the comparison JSON to GLM for analysis (never full PDF text)
3. Returns structured compliance analysis with risk, urgency, and recommendations

Uses the GLM AI model via the z-ai CLI for intelligent compliance analysis.
If GLM is unavailable, the endpoint returns a graceful degradation response.
"""

from fastapi import APIRouter

from ..models import AnalyzeRequest, AnalyzeResponse
from ..services.glm_service import run_compliance_analysis

# ─── Router Setup ─────────────────────────────────────────────────────────────────

router = APIRouter(prefix="", tags=["analyze"])


# ─── Endpoint ─────────────────────────────────────────────────────────────────────


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_changes(request: AnalyzeRequest):
    """
    Analyze detected document changes using GLM AI for compliance insights.

    This endpoint:
    1. Receives the comparison results (summary and detected changes)
    2. Sends ONLY the comparison JSON to GLM — never the full PDF text
    3. GLM analyzes each change and generates:
       - Plain English explanation
       - Business impact assessment
       - Risk level (High / Medium / Low)
       - Urgency classification (Immediate / Within 30 days / Future)
       - Recommended actions
    4. Returns structured compliance analysis with executive summary and checklist

    If GLM is unavailable, the endpoint returns a graceful error response.
    Document comparison remains fully functional without AI.

    Returns:
        AnalyzeResponse with compliance analysis results.
    """
    # Convert request to dict for the GLM service
    comparison_data = {
        "summary": request.summary.model_dump() if request.summary else {},
        "changes": [change.model_dump() for change in (request.changes or [])],
    }

    # Run the compliance analysis
    result = run_compliance_analysis(comparison_data)

    return AnalyzeResponse(
        success=result.get("success", False),
        overall_summary=result.get("overall_summary"),
        overall_risk=result.get("overall_risk"),
        affected_departments=result.get("affected_departments"),
        changes=result.get("changes"),
        compliance_checklist=result.get("compliance_checklist"),
        error=result.get("error"),
    )
