"""
Compare Route
=============
FastAPI route for document comparison in the AI Labour Law Change Analyzer.

This endpoint:
1. Receives extracted text from both documents
2. Runs the comparison engine (utils/comparer.py)
3. Returns structured JSON with detected changes

The comparison is purely algorithmic (difflib) — no AI is used.
"""

from fastapi import APIRouter

from ..models import CompareRequest, CompareResponse
from ..services.comparison_service import run_comparison

# ─── Router Setup ─────────────────────────────────────────────────────────────────

router = APIRouter(prefix="", tags=["compare"])


# ─── Endpoint ─────────────────────────────────────────────────────────────────────


@router.post("/compare", response_model=CompareResponse)
async def compare_documents(request: CompareRequest):
    """
    Compare old and new labour law document texts and detect changes.

    This endpoint:
    1. Receives the full text of both documents (from prior extraction)
    2. Splits documents into logical sections
    3. Normalizes text for consistent comparison
    4. Uses difflib.SequenceMatcher to detect and categorize changes
    5. Returns structured JSON with summary and individual changes

    Change types:
    - **Added**: Section exists in new document but not in old
    - **Removed**: Section exists in old document but not in new
    - **Modified**: Section exists in both but content differs
    - **Unchanged**: Section exists in both with identical content

    No AI model is used in this comparison — it is purely algorithmic.

    Returns:
        CompareResponse with summary counts and list of detected changes.
    """
    return run_comparison(request.old_text, request.new_text)
