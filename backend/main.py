"""
FastAPI Backend — AI Labour Law Change Analyzer
================================================
Main entry point for the Python backend service.

This FastAPI application handles:
- PDF file uploads (old and new labour law documents)
- PDF text extraction using pdfplumber
- Structured JSON responses for the Next.js frontend

The backend runs on port 3001 and communicates with the
Next.js frontend through the Caddy gateway.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import CORS_ORIGINS, HOST, PORT
from .routes.upload import router as upload_router
from .routes.compare import router as compare_router
from .routes.analyze import router as analyze_router
from .routes.report import router as report_router

# ─── Application Setup ───────────────────────────────────────────────────────────

app = FastAPI(
    title="AI Labour Law Change Analyzer",
    description=(
        "Backend API for uploading, extracting, and comparing "
        "labour law documents using AI-powered analysis."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ─── CORS Middleware ──────────────────────────────────────────────────────────────
# Allow the Next.js frontend to communicate with this backend.

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Register Routes ──────────────────────────────────────────────────────────────

app.include_router(upload_router)
app.include_router(compare_router)
app.include_router(analyze_router)
app.include_router(report_router)


# ─── Health Check ─────────────────────────────────────────────────────────────────


@app.get("/health")
async def health_check():
    """Health check endpoint to verify the backend is running."""
    return {
        "status": "healthy",
        "service": "AI Labour Law Change Analyzer",
        "version": "1.0.0",
    }


# ─── Root Endpoint ────────────────────────────────────────────────────────────────


@app.get("/")
async def root():
    """Root endpoint with service information."""
    return {
        "service": "AI Labour Law Change Analyzer",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
        "endpoints": {
            "upload": "POST /upload",
            "compare": "POST /compare",
            "analyze": "POST /analyze",
            "generate-report": "POST /generate-report",
            "reports": "GET /reports",
        },
    }
