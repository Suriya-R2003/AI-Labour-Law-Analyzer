# AI Labour Law Change Analyzer

> Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.

---

## Overview

The **AI Labour Law Change Analyzer** is a web application designed to help legal professionals, HR teams, and compliance officers quickly understand what has changed between two versions of a labour law document. By leveraging AI, it goes beyond simple text diffing — it understands the *semantic meaning* of legal amendments and categorizes them by compliance impact.

## Features

| Feature | Description | Phase |
|---|---|---|
| **PDF Upload** | Upload old and new labour law PDF documents | ✅ Phase 1 |
| **PDF Extraction** | Extract text content from uploaded PDFs using pdfplumber | ✅ Phase 2 |
| **Extraction Results** | Display pages, character count, status, and text preview | ✅ Phase 2 |
| **AI Comparison** | Compare both documents using LLM-powered analysis | 🔜 Phase 3 |
| **Change Detection** | Identify additions, deletions, and modifications | 🔜 Phase 3 |
| **Impact Analysis** | Classify changes by severity (Critical / Moderate / Low) | 🔜 Phase 3 |
| **Compliance Report** | Generate detailed compliance summary reports | 🔜 Phase 4 |
| **Report Export** | Export reports as PDF, HTML, or Markdown | 🔜 Phase 4 |

## Tech Stack

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4 + shadcn/ui
- **Animations**: Framer Motion
- **Icons**: Lucide React

### Backend
- **Language**: Python 3.12+
- **Framework**: FastAPI
- **PDF Processing**: pdfplumber
- **Data Validation**: Pydantic v2

### AI (Future)
- **Model**: GLM (via z-ai-web-dev-sdk)

### Database (Future)
- **ORM**: Prisma
- **Database**: SQLite

## Architecture

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   Frontend   │─────▶│  Next.js API     │─────▶│  Python PDF     │
│  (React/TS)  │◀─────│  Route Proxy     │◀─────│  Extraction     │
│  Port 3000   │      │  /api/extract    │      │  (pdfplumber)   │
└─────────────┘      └──────────────────┘      └─────────────────┘
```

**Data Flow:**
1. Frontend uploads PDFs via multipart form data
2. Next.js API route (`/api/extract`) receives the files
3. API route saves files to `data/uploads/`
4. API route calls Python `utils/pdf_reader.py` as a subprocess
5. Python extracts text using pdfplumber and returns JSON
6. Frontend displays extraction results in expandable cards

**Alternative:** The FastAPI backend (`backend/`) can also be run as a standalone service on port 3001. See [Backend Setup](#backend-setup).

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── page.tsx              # Main homepage with upload UI & results
│   │   ├── layout.tsx            # Root layout with metadata
│   │   ├── globals.css           # Global styles
│   │   └── api/
│   │       └── extract/
│   │           └── route.ts      # PDF upload & extraction API endpoint
│   ├── components/ui/            # shadcn/ui components
│   ├── hooks/                    # Custom React hooks
│   └── lib/                      # Utility functions
│
├── backend/
│   ├── main.py                   # FastAPI application entry point
│   ├── config.py                 # Backend configuration & paths
│   ├── requirements.txt          # Python dependencies
│   ├── routes/
│   │   └── upload.py             # Upload endpoint (standalone mode)
│   ├── services/
│   │   └── pdf_service.py        # PDF processing service
│   ├── models/
│   │   └── __init__.py           # Pydantic data models
│   └── .venv/                    # Python virtual environment
│
├── data/
│   ├── uploads/                  # Uploaded PDF files
│   └── reports/                  # Generated compliance reports
│
├── utils/
│   ├── pdf_reader.py             # PDF text extraction (pdfplumber) + CLI
│   ├── comparer.py               # Document comparison (stub)
│   ├── report_generator.py       # Report generation (stub)
│   └── helper.py                 # Common helper functions
│
├── prompts/
│   └── labour_analysis_prompt.txt  # AI analysis prompt template
│
├── mini-services/
│   └── labour-law-api/           # Bun wrapper for FastAPI backend
│
├── assets/                       # Brand assets & screenshots
└── public/                       # Static assets
```

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- Python 3.12+
- pip

### Frontend Setup

```bash
# Install Node.js dependencies
bun install

# Start development server (port 3000)
bun run dev
```

### Backend Setup

The Python backend is used for PDF text extraction via subprocess calls from the Next.js API route. No separate server needs to run — the API route calls Python directly.

```bash
# Create virtual environment
python3 -m venv backend/.venv
source backend/.venv/bin/activate

# Install Python dependencies
pip install -r backend/requirements.txt
```

**Standalone FastAPI mode** (optional):
```bash
source backend/.venv/bin/activate
uvicorn backend.main:app --host 0.0.0.0 --port 3001
```
The FastAPI docs will be available at `http://localhost:3001/docs`.

### Database Setup (Future)

```bash
bun run db:push
```

## How Uploads Work

1. **User selects PDFs** using drag-and-drop upload zones (PDF only, max 50 MB each)
2. **Frontend validates** file type and size client-side
3. **Analyze button enables** when both old and new PDFs are uploaded
4. **On click**, frontend sends both files as multipart form data to `/api/extract`
5. **API route** saves files to `data/uploads/` with sanitized, unique filenames
6. **Python subprocess** (`utils/pdf_reader.py`) extracts text using pdfplumber
7. **JSON response** returned with extraction results for both documents
8. **Frontend displays** expandable cards with pages, characters, status, and text preview

## Supported PDF Files

| Type | Supported | Notes |
|---|---|---|
| Standard text PDF | ✅ | Fully supported |
| Multi-page PDF | ✅ | All pages extracted |
| Encrypted/Password-protected | ❌ | Returns clear error message |
| Scanned image PDF | ❌ | No selectable text — returns error |
| Corrupted/Damaged PDF | ❌ | Returns clear error message |
| Empty PDF (0 pages) | ❌ | Returns clear error message |
| Non-PDF file | ❌ | Rejected at validation |

## Usage

1. **Upload Documents**: Upload the old (original) and new (amended) labour law PDFs using the drag-and-drop zones.
2. **Analyze**: Click the "Analyze Changes" button (enabled when both PDFs are uploaded).
3. **Review Extraction**: View pages, character count, extraction status, and text preview in expandable cards.
4. **AI Comparison** (Phase 3): Compare documents using AI to detect changes.

## Phase Status

### ✅ Phase 1 — Project Initialization
- [x] Project structure created
- [x] Beautiful homepage with upload UI and sidebar
- [x] PDF upload zones with drag-and-drop
- [x] Analyze button (disabled until both PDFs uploaded)
- [x] Footer with version number
- [x] AI analysis prompt template
- [x] Utility stubs for future modules

### ✅ Phase 2 — PDF Upload & Text Extraction (Current)
- [x] FastAPI backend structure (main.py, routes/, services/, models/)
- [x] PDF text extraction using pdfplumber
- [x] CLI interface for Python pdf_reader.py
- [x] Next.js API route that calls Python subprocess
- [x] Comprehensive error handling (empty, corrupted, password-protected, scanned PDFs)
- [x] Structured JSON response with extraction results
- [x] Frontend connected to backend with loading experience
- [x] Expandable extraction result cards (pages, characters, status, preview)
- [x] Step-by-step loading animation
- [x] "New Analysis" button to reset and start over

### 🔜 Phase 3 — AI Comparison
- [ ] AI-powered document comparison using LLM
- [ ] Change detection and categorization
- [ ] Impact level classification (Critical / Moderate / Low)
- [ ] Visual change highlighting

### 🔜 Phase 4 — Reporting
- [ ] Compliance report generation
- [ ] Report export (PDF/HTML/Markdown)
- [ ] Visual change highlighting
- [ ] Historical comparison tracking

## Python Dependencies

```
fastapi>=0.100.0          # Web framework (for standalone backend)
uvicorn>=0.23.0           # ASGI server
python-multipart>=0.0.6   # Multipart form data parsing
pdfplumber>=0.10.0        # PDF text extraction
pydantic>=2.0.0           # Data validation
```

## License

MIT

---

*Version 2.0 — AI Labour Law Change Analyzer*
