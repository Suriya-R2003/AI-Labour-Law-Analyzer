"""
GLM Service
===========
AI compliance analysis service using GLM (via z-ai CLI).

This module:
1. Receives comparison JSON from the comparison engine
2. Prepares a structured prompt using the labour analysis template
3. Calls GLM via the z-ai CLI subprocess
4. Validates and parses the AI response
5. Returns structured compliance analysis JSON

The GLM API is accessed through the z-ai CLI tool which wraps
the z-ai-web-dev-sdk. This approach ensures:
- API keys are never exposed in code (handled by the SDK)
- The Python backend can call GLM without JavaScript dependencies
- Consistent error handling and timeout management

No AI model is loaded directly — all inference is via the GLM API.
"""

import json
import subprocess
import sys
from pathlib import Path
from typing import Optional

# ─── Configuration ────────────────────────────────────────────────────────────────

# Path to the z-ai CLI tool
ZAI_CLI_PATH = "z-ai"

# Path to the prompt template
PROMPT_TEMPLATE_PATH = Path(__file__).resolve().parent.parent.parent / "prompts" / "labour_analysis_prompt.txt"

# Timeout for GLM API call (5 minutes for complex documents)
GLM_TIMEOUT = 300

# Maximum retries for transient failures
MAX_RETRIES = 2


# ─── Prompt Preparation ───────────────────────────────────────────────────────────


def load_prompt_template() -> str:
    """
    Load the labour analysis prompt template from the prompts directory.

    Returns:
        The prompt template string.
    """
    if not PROMPT_TEMPLATE_PATH.exists():
        raise FileNotFoundError(
            f"Prompt template not found: {PROMPT_TEMPLATE_PATH}"
        )
    return PROMPT_TEMPLATE_PATH.read_text(encoding="utf-8")


def prepare_analysis_prompt(comparison_json: dict) -> str:
    """
    Prepare the full prompt for GLM analysis.

    Combines the system prompt template with the comparison JSON data.

    Args:
        comparison_json: The comparison results from the comparison engine.
            Must contain 'summary' and 'changes' keys.

    Returns:
        The user message content (comparison data) to send to GLM.
    """
    # Extract only the changes for analysis — never send full PDF text
    changes_for_analysis = []
    for change in comparison_json.get("changes", []):
        changes_for_analysis.append({
            "type": change.get("type", "Unknown"),
            "section": change.get("section", "Unknown"),
            "old_text": change.get("old_text", ""),
            "new_text": change.get("new_text", ""),
        })

    # Build the input data with summary and changes
    input_data = {
        "summary": comparison_json.get("summary", {}),
        "changes": changes_for_analysis,
    }

    return json.dumps(input_data, indent=2)


# ─── GLM API Call ─────────────────────────────────────────────────────────────────


def call_glm(system_prompt: str, user_message: str) -> Optional[str]:
    """
    Call GLM via the z-ai CLI tool.

    Uses subprocess to invoke the z-ai chat command with:
    - System prompt: The labour analysis template
    - User message: The comparison JSON data

    Args:
        system_prompt: The system prompt template.
        user_message: The comparison data as JSON string.

    Returns:
        The GLM response text, or None if the call failed.
    """
    try:
        result = subprocess.run(
            [
                ZAI_CLI_PATH, "chat",
                "--prompt", user_message,
                "--system", system_prompt,
                "--output", "-",  # Write to stdout
            ],
            capture_output=True,
            text=True,
            timeout=GLM_TIMEOUT,
        )

        if result.returncode != 0:
            error_msg = result.stderr.strip() if result.stderr else "Unknown error"
            print(f"GLM CLI error: {error_msg}", file=sys.stderr)
            return None

        # Parse the JSON output from z-ai
        output = result.stdout.strip()
        if not output:
            return None

        # z-ai outputs JSON with the response in choices[0].message.content
        try:
            response_data = json.loads(output)
            content = response_data.get("choices", [{}])[0].get("message", {}).get("content", "")
            return content if content else None
        except (json.JSONDecodeError, IndexError, KeyError):
            # If JSON parsing fails, return the raw output
            return output if output else None

    except subprocess.TimeoutExpired:
        print("GLM API call timed out", file=sys.stderr)
        return None
    except FileNotFoundError:
        print("z-ai CLI not found. Ensure z-ai-web-dev-sdk is installed.", file=sys.stderr)
        return None
    except Exception as e:
        print(f"GLM API call failed: {str(e)}", file=sys.stderr)
        return None


# ─── Response Validation ──────────────────────────────────────────────────────────


def validate_and_parse_response(raw_response: str) -> Optional[dict]:
    """
    Validate and parse the GLM response into structured JSON.

    Handles common issues:
    - Response wrapped in markdown code blocks
    - Extra text before/after JSON
    - Malformed JSON

    Args:
        raw_response: The raw text response from GLM.

    Returns:
        Parsed dictionary with the analysis, or None if parsing failed.
    """
    if not raw_response:
        return None

    # Strip markdown code blocks if present
    text = raw_response.strip()
    if text.startswith("```json"):
        text = text[len("```json"):]
    if text.startswith("```"):
        text = text[len("```"):]
    if text.endswith("```"):
        text = text[:-len("```")]
    text = text.strip()

    # Try to parse as JSON
    try:
        parsed = json.loads(text)
        return parsed
    except json.JSONDecodeError:
        pass

    # Try to find JSON in the response (between first { and last })
    first_brace = text.find("{")
    last_brace = text.rfind("}")
    if first_brace != -1 and last_brace != -1 and last_brace > first_brace:
        try:
            parsed = json.loads(text[first_brace:last_brace + 1])
            return parsed
        except json.JSONDecodeError:
            pass

    return None


def validate_analysis_structure(analysis: dict) -> Optional[dict]:
    """
    Validate that the analysis has the expected structure and fix minor issues.

    Ensures all required fields exist and have the correct types.
    Provides sensible defaults for missing fields.

    Args:
        analysis: The parsed analysis dictionary.

    Returns:
        Validated analysis dictionary, or None if fundamentally invalid.
    """
    if not isinstance(analysis, dict):
        return None

    # Ensure required top-level fields exist
    validated = {
        "overall_summary": analysis.get("overall_summary", "Analysis summary unavailable."),
        "overall_risk": analysis.get("overall_risk", "Medium"),
        "affected_departments": analysis.get("affected_departments", []),
        "changes": [],
        "compliance_checklist": analysis.get("compliance_checklist", []),
    }

    # Validate overall_risk
    valid_risks = {"High", "Medium", "Low"}
    if validated["overall_risk"] not in valid_risks:
        validated["overall_risk"] = "Medium"

    # Validate affected_departments
    if not isinstance(validated["affected_departments"], list):
        validated["affected_departments"] = []

    # Validate changes
    raw_changes = analysis.get("changes", [])
    if isinstance(raw_changes, list):
        for change in raw_changes:
            if not isinstance(change, dict):
                continue

            validated_change = {
                "section": change.get("section", "Unknown"),
                "explanation": change.get("explanation", "Explanation unavailable."),
                "impact": change.get("impact", "Impact assessment unavailable."),
                "risk": change.get("risk", "Medium"),
                "urgency": change.get("urgency", "Within 30 days"),
                "recommended_actions": change.get("recommended_actions", []),
            }

            # Validate risk
            if validated_change["risk"] not in valid_risks:
                validated_change["risk"] = "Medium"

            # Validate urgency
            valid_urgencies = {"Immediate", "Within 30 days", "Future"}
            if validated_change["urgency"] not in valid_urgencies:
                validated_change["urgency"] = "Within 30 days"

            # Validate recommended_actions
            if not isinstance(validated_change["recommended_actions"], list):
                validated_change["recommended_actions"] = []

            validated["changes"].append(validated_change)

    # Validate compliance_checklist
    if not isinstance(validated["compliance_checklist"], list):
        validated["compliance_checklist"] = []

    return validated


# ─── Main Analysis Function ───────────────────────────────────────────────────────


def run_compliance_analysis(comparison_json: dict) -> dict:
    """
    Run AI compliance analysis on comparison results.

    This is the main entry point for the GLM service. It:
    1. Loads the prompt template
    2. Prepares the analysis prompt from comparison data
    3. Calls GLM via the z-ai CLI
    4. Validates and parses the response
    5. Returns structured compliance analysis

    If GLM is unavailable, returns a graceful degradation response.

    Args:
        comparison_json: The comparison results from the comparison engine.
            Must contain 'summary' and 'changes' keys.

    Returns:
        Dictionary with the compliance analysis results:
        {
            "success": bool,
            "overall_summary": str,
            "overall_risk": str,
            "affected_departments": list,
            "changes": list,
            "compliance_checklist": list,
            "error": str | None
        }
    """
    # ── Validate input ──────────────────────────────────────────────────────
    if not comparison_json or not comparison_json.get("changes"):
        return {
            "success": False,
            "overall_summary": "",
            "overall_risk": "Low",
            "affected_departments": [],
            "changes": [],
            "compliance_checklist": [],
            "error": "No changes provided for analysis. Comparison data is empty.",
        }

    # ── Load prompt template ────────────────────────────────────────────────
    try:
        system_prompt = load_prompt_template()
    except FileNotFoundError as e:
        return {
            "success": False,
            "overall_summary": "",
            "overall_risk": "Low",
            "affected_departments": [],
            "changes": [],
            "compliance_checklist": [],
            "error": f"Prompt template not found: {str(e)}",
        }

    # ── Prepare prompt ──────────────────────────────────────────────────────
    user_message = prepare_analysis_prompt(comparison_json)

    # ── Call GLM with retries ───────────────────────────────────────────────
    raw_response = None
    last_error = None

    for attempt in range(MAX_RETRIES + 1):
        raw_response = call_glm(system_prompt, user_message)
        if raw_response:
            break
        last_error = f"GLM API call failed (attempt {attempt + 1}/{MAX_RETRIES + 1})"

    if not raw_response:
        return {
            "success": False,
            "overall_summary": "",
            "overall_risk": "Low",
            "affected_departments": [],
            "changes": [],
            "compliance_checklist": [],
            "error": "AI analysis unavailable. The GLM service could not be reached. Document comparison is still available.",
        }

    # ── Validate and parse response ─────────────────────────────────────────
    parsed = validate_and_parse_response(raw_response)
    if not parsed:
        return {
            "success": False,
            "overall_summary": "",
            "overall_risk": "Low",
            "affected_departments": [],
            "changes": [],
            "compliance_checklist": [],
            "error": "AI returned an invalid response. Document comparison is still available.",
        }

    # ── Validate structure ──────────────────────────────────────────────────
    validated = validate_analysis_structure(parsed)
    if not validated:
        return {
            "success": False,
            "overall_summary": "",
            "overall_risk": "Low",
            "affected_departments": [],
            "changes": [],
            "compliance_checklist": [],
            "error": "AI response structure was invalid. Document comparison is still available.",
        }

    return {
        "success": True,
        "overall_summary": validated["overall_summary"],
        "overall_risk": validated["overall_risk"],
        "affected_departments": validated["affected_departments"],
        "changes": validated["changes"],
        "compliance_checklist": validated["compliance_checklist"],
        "error": None,
    }


# ─── CLI Interface ────────────────────────────────────────────────────────────────
# When called from command line, read comparison JSON from stdin and output analysis.
#
# Usage: echo '{"summary":...,"changes":[...]}' | python3 glm_service.py
# Output: JSON object written to stdout

if __name__ == "__main__":
    input_text = sys.stdin.read()
    try:
        comparison_data = json.loads(input_text)
    except json.JSONDecodeError as e:
        print(json.dumps({
            "success": False,
            "error": f"Invalid JSON input: {str(e)}",
        }))
        sys.exit(1)

    result = run_compliance_analysis(comparison_data)
    print(json.dumps(result))
