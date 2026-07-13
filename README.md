# AI Labour Law Change Analyzer

> Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.

---

## Overview

The **AI Labour Law Change Analyzer** is a web application designed to help legal professionals, HR teams, and compliance officers quickly understand what has changed between two versions of a labour law document. It uses a three-stage comparison engine to detect additions, removals, and modifications — and will soon leverage AI for semantic analysis.

## Features

| Feature | Description | Phase |
|---|---|---|
| **PDF Upload** | Upload old and new labour law PDF documents | ✅ Phase 1 |
| **PDF Extraction** | Extract text content from uploaded PDFs using pdfplumber | ✅ Phase 2 |
| **Extraction Results** | Display pages, character count, status, and text preview | ✅ Phase 2 |
| **Document Comparison** | Compare documents using difflib — detect additions, removals, modifications | ✅ Phase 3 |
| **Comparison Summary** | Visual summary of change counts (Added, Removed, Modified, Unchanged) | ✅ Phase 3 |
| **Search & Filter** | Search and filter comparison results by section name or change type | ✅ Phase 3 |
| **JSON Export** | Download comparison results as structured JSON | ✅ Phase 3 |
| **AI Comparison** | AI-powered semantic comparison using LLM | 🔜 Phase 4 |
| **Impact Analysis** | Classify changes by severity (Critical / Moderate / Low) | 🔜 Phase 4 |
| **Compliance Report** | Generate detailed compliance summary reports | 🔜 Phase 5 |
| **Report Export** | Export reports as PDF, HTML, or Markdown | 🔜 Phase 5 |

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
- **Comparison Engine**: difflib (Python standard library)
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
       │                     │
       │                     │      ┌─────────────────┐
       └────────────────────▶│─────▶│  Python Compare │
                             │      │  (difflib)      │
                             │      └─────────────────┘
                             │
                      /api/compare
```

**Data Flow:**
1. Frontend uploads PDFs via multipart form data
2. Next.js API route (`/api/extract`) receives the files
3. API route saves files to `data/uploads/`
4. API route calls Python `utils/pdf_reader.py` as a subprocess
5. Python extracts text using pdfplumber and returns JSON
6. Frontend automatically sends extracted texts to `/api/compare`
7. Next.js API route calls Python `utils/comparer.py` as a subprocess
8. Python compares documents using difflib and returns structured JSON
9. Frontend displays comparison summary, searchable change cards, and export options

**Alternative:** The FastAPI backend (`backend/`) can also be run as a standalone service on port 3001. See [Backend Setup](#backend-setup).

## Comparison Engine

### Algorithm

The comparison engine (`utils/comparer.py`) uses a three-stage approach:

#### Stage 1: Section Splitting
Documents are split into logical sections using:
- **Heading detection**: Numbered sections (1., 1.1., etc.), chapters, articles, rules, schedules
- **ALL CAPS headings**: Common in legal documents
- **Markdown headings**: # Title, ## Title
- **Fallback**: Paragraph-based splitting by blank lines if no headings are found

#### Stage 2: Text Normalization
- Collapse multiple spaces into single spaces (within lines)
- Collapse multiple blank lines into single blank lines
- Strip leading/trailing whitespace from each line
- Preserve punctuation, case, and document structure

#### Stage 3: Change Detection (difflib)
- Uses `difflib.SequenceMatcher` to compute similarity between sections
- **Greedy matching**: Assigns the most similar section pairs first
- **Combined similarity**: 40% title weight + 60% content weight
- **Classification**:
  - Matched sections with identical content → **Unchanged**
  - Matched sections with different content → **Modified**
  - Sections only in old document → **Removed**
  - Sections only in new document → **Added**

### JSON Structure

```json
{
  "summary": {
    "added": 5,
    "removed": 2,
    "modified": 8,
    "unchanged": 30
  },
  "changes": [
    {
      "type": "Modified",
      "section": "Minimum Wage",
      "old_text": "Minimum wage is ₹12,000",
      "new_text": "Minimum wage is ₹13,500"
    },
    {
      "type": "Added",
      "section": "Overtime Compensation",
      "old_text": "",
      "new_text": "Overtime shall be compensated at twice the regular rate."
    }
  ]
}
```

## API Endpoints

### POST /upload
Upload and extract text from both PDF documents.

**Request**: Multipart form data with `old_document` and `new_document` PDF files.

**Response**:
```json
{
  "success": true,
  "message": "Both documents uploaded and processed successfully.",
  "old_document": { "filename": "...", "size": ..., "extraction": { ... } },
  "new_document": { "filename": "...", "size": ..., "extraction": { ... } }
}
```

### POST /compare
Compare extracted texts from both documents.

**Request**:
```json
{
  "old_text": "Full text of old labour law...",
  "new_text": "Full text of new labour law..."
}
```

**Response**:
```json
{
  "success": true,
  "summary": { "added": 5, "removed": 2, "modified": 8, "unchanged": 30 },
  "changes": [ { "type": "Modified", "section": "...", "old_text": "...", "new_text": "..." } ]
}
```

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── page.tsx              # Main homepage with upload, extraction, & comparison UI
│   │   ├── layout.tsx            # Root layout with metadata
│   │   ├── globals.css           # Global styles
│   │   └── api/
│   │       ├── extract/
│   │       │   └── route.ts      # PDF upload & extraction API endpoint
│   │       └── compare/
│   │           └── route.ts      # Document comparison API endpoint
│   ├── components/ui/            # shadcn/ui components
│   ├── hooks/                    # Custom React hooks
│   └── lib/                      # Utility functions
│
├── backend/
│   ├── main.py                   # FastAPI application entry point
│   ├── config.py                 # Backend configuration & paths
│   ├── requirements.txt          # Python dependencies
│   ├── routes/
│   │   ├── upload.py             # Upload endpoint (standalone mode)
│   │   └── compare.py            # Compare endpoint (standalone mode)
│   ├── services/
│   │   ├── pdf_service.py        # PDF processing service
│   │   └── comparison_service.py # Document comparison service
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
│   ├── comparer.py               # Document comparison engine (difflib) + CLI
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

The Python backend is used for PDF text extraction and document comparison via subprocess calls from the Next.js API routes. No separate server needs to run — the API routes call Python directly.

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

## How It Works

1. **Upload Documents**: Upload the old (original) and new (amended) labour law PDFs using the drag-and-drop zones
2. **Extract Text**: Click "Analyze Changes" — PDFs are sent to the Python backend for text extraction using pdfplumber
3. **Compare Documents**: Extracted texts are automatically sent for comparison using the difflib engine
4. **Review Results**: View comparison summary (Added, Removed, Modified, Unchanged counts) and expandable change cards
5. **Search & Filter**: Search for specific sections (e.g., "Minimum Wage", "Overtime") and filter by change type
6. **Export**: Download comparison results as structured JSON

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

## Phase Status

### ✅ Phase 1 — Project Initialization
- [x] Project structure created
- [x] Beautiful homepage with upload UI and sidebar
- [x] PDF upload zones with drag-and-drop
- [x] Analyze button (disabled until both PDFs uploaded)
- [x] Footer with version number
- [x] AI analysis prompt template
- [x] Utility stubs for future modules

### ✅ Phase 2 — PDF Upload & Text Extraction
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

### ✅ Phase 3 — Document Comparison Engine
- [x] Comparison engine (`utils/comparer.py`) using difflib
- [x] Three-stage comparison: Section splitting → Normalization → difflib matching
- [x] Detect Added, Removed, Modified, and Unchanged sections
- [x] FastAPI `/compare` endpoint with Pydantic models
- [x] Next.js API route (`/api/compare`) calling Python subprocess
- [x] Automatic comparison after extraction completes
- [x] Comparison summary with colored stat cards
- [x] Expandable change cards with colored badges (Green/Red/Orange/Gray)
- [x] Search bar for filtering by section name or content
- [x] Filter buttons (All, Added, Removed, Modified)
- [x] JSON export for comparison results
- [x] Error handling for empty/different-length documents

### 🔜 Phase 4 — AI-Powered Analysis
- [ ] AI-powered semantic comparison using LLM
- [ ] Impact level classification (Critical / Moderate / Low)
- [ ] Visual change highlighting with diff view
- [ ] Compliance impact scoring

### 🔜 Phase 5 — Reporting
- [ ] Compliance report generation using ReportLab
- [ ] Report export (PDF/HTML/Markdown)
- [ ] Visual change highlighting
- [ ] Historical comparison tracking with SQLite database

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

*Version 3.0 — AI Labour Law Change Analyzer*
