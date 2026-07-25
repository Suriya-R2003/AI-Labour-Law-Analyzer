#!/usr/bin/env python3
"""
Start script for the AI Labour Law Change Analyzer FastAPI backend.

This script ensures the backend starts reliably with proper
working directory and virtual environment activation.
"""

import subprocess
import sys
import os
from pathlib import Path

# Set the project root as working directory
project_root = Path(__file__).resolve().parent
os.chdir(project_root)

# Use the virtual environment's Python
venv_python = project_root / "backend" / ".venv" / "bin" / "python"

if not venv_python.exists():
    print(f"Error: Virtual environment not found at {venv_python}")
    print("Please run: python3 -m venv backend/.venv && source backend/.venv/bin/activate && pip install -r backend/requirements.txt")
    sys.exit(1)

# Start uvicorn
subprocess.run(
    [
        str(venv_python),
        "-m",
        "uvicorn",
        "backend.main:app",
        "--host",
        "0.0.0.0",
        "--port",
        "3001",
    ],
    cwd=str(project_root),
)
