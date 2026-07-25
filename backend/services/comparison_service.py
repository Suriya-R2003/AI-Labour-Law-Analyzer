"""
Comparison Service
==================
Core service for document comparison in the AI Labour Law Change Analyzer.

This module wraps the comparer utility to provide structured comparison
results through the FastAPI backend.

The comparison engine uses a three-stage approach:
  1. Split documents into logical sections
  2. Normalize text for consistent comparison
  3. Use difflib.SequenceMatcher to detect and categorize changes

No AI is used — all comparison is algorithmic using Python's difflib.
"""

import sys
from pathlib import Path

from ..models import CompareResponse, ComparisonSummary, ChangeEntry

# Add the project root to sys.path so we can import utils.comparer
_PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

from utils.comparer import compare_documents


# ─── Core Comparison Function ─────────────────────────────────────────────────────


def run_comparison(old_text: str, new_text: str) -> CompareResponse:
    """
    Run document comparison and return structured results.

    This function:
    1. Validates that both texts are provided
    2. Calls the comparer module for three-stage comparison
    3. Wraps results in Pydantic models for the API response

    Args:
        old_text: Full text content of the old labour law document.
        new_text: Full text content of the new labour law document.

    Returns:
        CompareResponse with summary and detected changes.
    """
    # ── Validate inputs ──────────────────────────────────────────────────────
    if not old_text and not new_text:
        return CompareResponse(
            success=False,
            summary=None,
            changes=None,
            error="Both documents are empty. No comparison possible.",
        )

    # ── Run comparison ───────────────────────────────────────────────────────
    try:
        result = compare_documents(old_text, new_text)
    except Exception as e:
        return CompareResponse(
            success=False,
            summary=None,
            changes=None,
            error=f"Comparison failed: {str(e)}",
        )

    # ── Check for comparison errors ──────────────────────────────────────────
    if result.get('error') and not result.get('changes'):
        return CompareResponse(
            success=False,
            summary=None,
            changes=None,
            error=result['error'],
        )

    # ── Build structured response ────────────────────────────────────────────
    summary_data = result.get('summary', {})
    changes_data = result.get('changes', [])

    summary = ComparisonSummary(
        added=summary_data.get('added', 0),
        removed=summary_data.get('removed', 0),
        modified=summary_data.get('modified', 0),
        unchanged=summary_data.get('unchanged', 0),
    )

    changes = [
        ChangeEntry(
            type=change.get('type', 'Unchanged'),
            section=change.get('section', 'Unknown'),
            old_text=change.get('old_text', ''),
            new_text=change.get('new_text', ''),
        )
        for change in changes_data
    ]

    return CompareResponse(
        success=True,
        summary=summary,
        changes=changes,
        error=None,
    )
