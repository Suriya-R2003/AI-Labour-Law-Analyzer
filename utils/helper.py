"""
Helper Utility
==============
Common helper functions for the AI Labour Law Change Analyzer.

This module provides:
- File path resolution
- Text preprocessing and cleaning
- Date/time formatting utilities
- Constants and configuration values

Phase 1: Stub implementation — minimal helpers only.
"""

import os
from pathlib import Path
from datetime import datetime


# ─── Project Paths ───────────────────────────────────────────────────────────────

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
REPORTS_DIR = DATA_DIR / "reports"
PROMPTS_DIR = PROJECT_ROOT / "prompts"
ASSETS_DIR = PROJECT_ROOT / "assets"


def ensure_directories() -> None:
    """
    Ensure all required project directories exist.
    Creates them if they don't.
    """
    for directory in [UPLOADS_DIR, REPORTS_DIR, PROMPTS_DIR, ASSETS_DIR]:
        directory.mkdir(parents=True, exist_ok=True)


def get_timestamp() -> str:
    """
    Get the current timestamp as a formatted string.

    Returns:
        Timestamp string in 'YYYY-MM-DD_HH-MM-SS' format.
    """
    return datetime.now().strftime("%Y-%m-%d_%H-%M-%S")


def sanitize_filename(filename: str) -> str:
    """
    Sanitize a filename by removing unsafe characters.

    Args:
        filename: Original filename string.

    Returns:
        Sanitized filename safe for filesystem use.
    """
    # Keep only alphanumeric, dots, dashes, and underscores
    safe_chars = set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-_")
    return "".join(c if c in safe_chars else "_" for c in filename)


def truncate_text(text: str, max_length: int = 500) -> str:
    """
    Truncate text to a maximum length with ellipsis.

    Args:
        text: The text to potentially truncate.
        max_length: Maximum character length.

    Returns:
        Truncated text with '...' appended if truncated.
    """
    if len(text) <= max_length:
        return text
    return text[:max_length] + "..."


# ─── Initialize directories on module load ────────────────────────────────────────
ensure_directories()
