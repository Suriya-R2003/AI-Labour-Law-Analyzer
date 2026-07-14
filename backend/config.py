"""
Backend Configuration
=====================
Central configuration for the AI Labour Law Change Analyzer FastAPI backend.

All environment-specific settings, constants, and shared configuration
values are defined here for easy maintenance and consistency.
"""

import os
from pathlib import Path

# ─── Project Paths ───────────────────────────────────────────────────────────────

# Backend root (where this config file lives)
BACKEND_DIR = Path(__file__).resolve().parent

# Project root (parent of backend/)
PROJECT_ROOT = BACKEND_DIR.parent

# Data directories
DATA_DIR = PROJECT_ROOT / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
REPORTS_DIR = DATA_DIR / "reports"

# Utility modules (shared Python utils at project root)
UTILS_DIR = PROJECT_ROOT / "utils"

# Prompts directory
PROMPTS_DIR = PROJECT_ROOT / "prompts"

# ─── Server Settings ─────────────────────────────────────────────────────────────

HOST = os.getenv("BACKEND_HOST", "0.0.0.0")
PORT = int(os.getenv("BACKEND_PORT", "3001"))

# ─── Upload Constraints ──────────────────────────────────────────────────────────

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB in bytes
MAX_FILE_SIZE_LABEL = "50 MB"
ACCEPTED_MIME_TYPE = "application/pdf"
ACCEPTED_EXTENSION = ".pdf"

# ─── CORS Settings ────────────────────────────────────────────────────────────────

# Allow requests from the Next.js frontend and the gateway
CORS_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
]

# ─── Ensure Data Directories Exist ───────────────────────────────────────────────


def ensure_directories() -> None:
    """Create required data directories if they don't already exist."""
    for directory in [UPLOADS_DIR, REPORTS_DIR]:
        directory.mkdir(parents=True, exist_ok=True)


# Initialize directories on module import
ensure_directories()
