# AI Labour Law Change Analyzer

> Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.

---

## Overview

The **AI Labour Law Change Analyzer** is a web application designed to help legal professionals, HR teams, and compliance officers quickly understand what has changed between two versions of a labour law document. It uses a three-stage comparison engine to detect additions, removals, and modifications, then leverages GLM AI for compliance analysis with risk assessment, urgency classification, and actionable recommendations.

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
| **AI Compliance Analysis** | GLM-powered analysis of every detected change | ✅ Phase 4 |
| **Executive Summary** | AI-generated overview with overall risk level | ✅ Phase 4 |
| **Risk Assessment** | High/Medium/Low risk classification with reasoning | ✅ Phase 4 |
| **Urgency Classification** | Immediate / Within 30 days / Future prioritization | ✅ Phase 4 |
| **Business Impact** | Department-level impact analysis (HR, Payroll, Legal, etc.) | ✅ Phase 4 |
| **Recommended Actions** | Specific, actionable compliance recommendations | ✅ Phase 4 |
| **Compliance Checklist** | Generated actionable compliance checklist | ✅ Phase 4 |
| **Executive Dashboard** | KPI cards, charts, compliance score, executive insights | ✅ Phase 5 |
| **Risk Distribution Chart** | Interactive pie chart showing High/Medium/Low risk counts | ✅ Phase 5 |
| **Department Impact Chart** | Horizontal bar chart showing changes per department | ✅ Phase 5 |
| **Change Categories** | Group changes into Compensation, Working Hours, Leave, etc. | ✅ Phase 5 |
| **Urgency Timeline** | Visual breakdown of Immediate / Within 30 days / Future | ✅ Phase 5 |
| **Compliance Score** | Overall compliance readiness score (0-100%) with gauge | ✅ Phase 5 |
| **Executive Insights** | AI-generated highlights: top changes, risks, workload | ✅ Phase 5 |
| **Interactive Filtering** | Click KPI/dept/risk/chart to filter change list | ✅ Phase 5 |
| **Dashboard Export** | Export dashboard analytics as JSON | ✅ Phase 5 |
| **Compliance Report** | Generate detailed compliance summary reports | 🔜 Phase 6 |
| **Report Export** | Export reports as PDF, HTML, or Markdown | 🔜 Phase 6 |

## Tech Stack

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4 + shadcn/ui
- **Charts**: Recharts (interactive, animated)
- **Animations**: Framer Motion
- **Icons**: Lucide React

### Backend
- **Language**: Python 3.12+
- **Framework**: FastAPI
- **PDF Processing**: pdfplumber
- **Comparison Engine**: difflib (Python standard library)
- **Data Validation**: Pydantic v2

### AI
- **Model**: GLM (via z-ai-web-dev-sdk)
- **SDK**: z-ai-web-dev-sdk (Node.js, server-side only)
- **CLI**: z-ai (for Python backend subprocess calls)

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
       ├────────────────────▶│─────▶│  Python Compare │
       │                     │      │  (difflib)      │
       │                     │      └─────────────────┘
       │                     │
       │                     │      ┌─────────────────┐
       └────────────────────▶│─────▶│  GLM AI         │
                             │      │  (z-ai-web-dev- │
                             │      │   sdk)          │
                             │      └─────────────────┘
                             │
                      /api/extract
                      /api/compare
                      /api/analyze

┌─────────────────────────────────────────────────────────────────┐
│                     Executive Dashboard                          │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐   │
│  │ KPI Cards│ │Risk Chart│ │Dept Chart│ │ Compliance Score │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────────┘   │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────────┐   │
│  │Categories│ │Urgency   │ │Insights  │ │ Interactive      │   │
│  │Chart     │ │Timeline  │ │Panel     │ │ Filtering        │   │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

**Data Flow:**
1. Frontend uploads PDFs via multipart form data
2. Next.js API route (`/api/extract`) receives the files
3. API route calls Python `utils/pdf_reader.py` as a subprocess
4. Python extracts text using pdfplumber and returns JSON
5. Frontend automatically sends extracted texts to `/api/compare`
6. Next.js API route calls Python `utils/comparer.py` as a subprocess
7. Python compares documents using difflib and returns structured JSON
8. Frontend automatically sends comparison JSON to `/api/analyze`
9. Next.js API route calls GLM via z-ai-web-dev-sdk (server-side)
10. GLM analyzes each change and returns compliance insights
11. Frontend displays Executive Dashboard with KPI cards, charts, and compliance score
12. Interactive filtering: click any chart element or KPI card to filter the change list
13. Detailed AI analysis section shows per-change risk, urgency, and recommendations

## AI Workflow

### How AI Analysis Works

1. **Input**: Only the comparison JSON is sent to GLM — never the full PDF text
2. **Prompt**: Uses a carefully engineered prompt template (`prompts/labour_analysis_prompt.txt`)
3. **Processing**: GLM analyzes each detected change and generates:
   - Plain English explanation of what changed
   - Business impact assessment (which departments are affected)
   - Risk level (High / Medium / Low) with reasoning
   - Urgency classification (Immediate / Within 30 days / Future)
   - Specific recommended actions
4. **Output**: Structured JSON with overall summary and per-change analysis
5. **Validation**: Response is validated and parsed before returning to frontend

### Security
- API keys are handled internally by z-ai-web-dev-sdk — never exposed in code
- No secrets are hardcoded — SDK manages authentication automatically
- GLM only receives comparison data, never raw PDF content

### Graceful Degradation
If GLM is unavailable, the application continues to work:
- Document comparison remains fully functional
- A clear message indicates AI analysis is unavailable
- Users can still search, filter, and export comparison results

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

### POST /analyze
AI-powered compliance analysis of detected changes.

**Request**: The comparison results (summary + changes only — never full PDF text).
```json
{
  "summary": { "added": 5, "removed": 2, "modified": 8, "unchanged": 30 },
  "changes": [ { "type": "Modified", "section": "Minimum Wage", "old_text": "...", "new_text": "..." } ]
}
```

**Response**:
```json
{
  "success": true,
  "overall_summary": "The amendments introduce significant changes...",
  "overall_risk": "High",
  "affected_departments": ["HR", "Payroll", "Legal"],
  "changes": [
    {
      "section": "Minimum Wage",
      "explanation": "The statutory minimum wage has increased...",
      "impact": "Payroll budgets must be revised immediately...",
      "risk": "High",
      "urgency": "Immediate",
      "recommended_actions": [
        "Update payroll system with new minimum wage",
        "Review and adjust salary structures"
      ]
    }
  ],
  "compliance_checklist": [
    "Review amendment",
    "Update salary structure",
    "Inform payroll"
  ]
}
```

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
- **Classification**: Added, Removed, Modified, Unchanged

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── page.tsx              # Main homepage with upload, comparison, dashboard, & AI analysis UI
│   │   ├── layout.tsx            # Root layout with metadata
│   │   ├── globals.css           # Global styles
│   │   └── api/
│   │       ├── extract/
│   │       │   └── route.ts      # PDF upload & extraction API endpoint
│   │       ├── compare/
│   │       │   └── route.ts      # Document comparison API endpoint
│   │       └── analyze/
│   │           └── route.ts      # AI compliance analysis API endpoint (GLM)
│   ├── components/
│   │   ├── ui/                   # shadcn/ui components
│   │   └── dashboard.tsx         # Executive Dashboard components (KPI, charts, score, insights)
│   ├── lib/
│   │   └── dashboard-utils.ts    # Dashboard analytics computation (score, categories, insights)
│   ├── hooks/                    # Custom React hooks
│   └── lib/                      # Utility functions
│
├── backend/
│   ├── main.py                   # FastAPI application entry point
│   ├── config.py                 # Backend configuration & paths
│   ├── requirements.txt          # Python dependencies
│   ├── routes/
│   │   ├── upload.py             # Upload endpoint
│   │   ├── compare.py            # Compare endpoint
│   │   └── analyze.py            # AI analyze endpoint
│   ├── services/
│   │   ├── pdf_service.py        # PDF processing service
│   │   ├── comparison_service.py # Document comparison service
│   │   └── glm_service.py        # GLM AI compliance analysis service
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
│   └── labour_analysis_prompt.txt  # AI analysis prompt template for GLM
│
├── mini-services/
│   └── labour-law-api/           # Bun wrapper for FastAPI backend
│
├── assets/                       # Brand assets & screenshots
└── public/                       # Static assets
```

## Environment Variables

The z-ai-web-dev-sdk handles API key management internally. No environment variables need to be configured for GLM access — the SDK manages authentication automatically.

For the optional standalone FastAPI backend, the `z-ai` CLI tool must be available in the system PATH. This is included with the z-ai-web-dev-sdk installation.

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
4. **AI Analysis**: Comparison results are automatically sent to GLM for compliance analysis
5. **Executive Dashboard**: View KPI cards, risk distribution chart, department impact, change categories, urgency timeline, compliance score, and executive insights
6. **Interactive Filtering**: Click any KPI card, chart segment, department, or risk level to filter the detailed change list
7. **Detailed Analysis**: Review AI-powered explanations, business impacts, risk badges, urgency classifications, and recommended actions for each change
8. **Compliance Checklist**: Follow the generated checklist for compliance actions
9. **Export**: Download comparison results or dashboard analytics as structured JSON

## Executive Dashboard

### Dashboard Sections

1. **Executive KPI Cards** — Total Changes, Added, Removed, Modified, Overall Risk, Affected Departments, Checklist Items
2. **Risk Distribution** — Interactive pie chart (High/Medium/Low) with click-to-filter
3. **Department Impact** — Horizontal bar chart showing changes per department (HR, Payroll, Legal, Finance, Operations, Other)
4. **Change Categories** — Bar chart grouping changes into Compensation, Working Hours, Leave Policies, Benefits, Safety, Contracts, Compliance, Other
5. **Urgency Timeline** — Pie chart showing Immediate, Within 30 days, Future distribution
6. **Compliance Score** — Circular gauge (0-100%) with color-coded level (Excellent/Good/Fair/Poor/Critical) and explanation
7. **Executive Insights** — Top 5 changes, highest business risks, most affected department, most urgent action, estimated compliance workload
8. **Interactive Filtering** — Click any chart element, KPI card, or department badge to filter the change list

### Compliance Score Algorithm

The compliance readiness score is calculated as:
- Start at 100
- Each High-risk change: -15 points
- Each Medium-risk change: -8 points
- Each Low-risk change: -3 points
- Each Immediate urgency: -10 points
- Each "Within 30 days" urgency: -4 points
- Bonus: +1 per checklist item (up to +10)
- Clamped to 0-100

Score ranges:
- 85-100: Excellent (green) — Low overall risk
- 70-84: Good (teal) — Moderate risk
- 50-69: Fair (amber) — Significant gaps
- 30-49: Poor (orange) — High compliance risk
- 0-29: Critical (red) — Urgent response required

### Change Category Detection

Changes are automatically classified into categories based on keyword matching against section names and content:

| Category | Keywords |
|---|---|
| Compensation | wage, salary, pay, bonus, overtime pay, PF, ESI, gratuity, minimum wage |
| Working Hours | working hours, shift, overtime, rest period, break |
| Leave Policies | leave, maternity, paternity, holiday, vacation, absence |
| Benefits | benefit, allowance, medical, insurance, welfare |
| Safety | safety, health, hazard, accident, occupational, PPE |
| Contracts | contract, employment, termination, notice, probation |
| Compliance | compliance, regulation, filing, penalty, audit |
| Other | Anything not matching the above |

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

### ✅ Phase 4 — GLM AI Compliance Analysis
- [x] Reusable prompt template (`prompts/labour_analysis_prompt.txt`)
- [x] GLM service (`backend/services/glm_service.py`) via z-ai CLI
- [x] FastAPI `/analyze` endpoint with Pydantic models
- [x] Next.js API route (`/api/analyze`) using z-ai-web-dev-sdk
- [x] Automatic AI analysis after comparison completes
- [x] Executive summary with overall risk level badge
- [x] Affected departments display
- [x] AI compliance checklist
- [x] Per-change analysis cards with risk badges (Red/Yellow/Green)
- [x] Urgency badges (Immediate / Within 30 days / Future)
- [x] Recommended actions as badges
- [x] AI analysis loading experience (5-step animation)
- [x] Graceful degradation when GLM is unavailable
- [x] Security: API keys never exposed, managed by SDK

### ✅ Phase 5 — Executive Dashboard & Analytics
- [x] Executive KPI Cards (Total Changes, Added, Removed, Modified, Overall Risk, Departments, Checklist Items)
- [x] Risk Distribution interactive pie chart (High/Medium/Low)
- [x] Department Impact horizontal bar chart (HR, Payroll, Legal, Finance, Operations, Other)
- [x] Change Categories bar chart (Compensation, Working Hours, Leave, Benefits, Safety, Contracts, Compliance, Other)
- [x] Urgency Timeline pie chart (Immediate, Within 30 days, Future)
- [x] Compliance Score circular gauge (0-100%) with color-coded levels
- [x] Executive Insights panel (top changes, risks, departments, urgency, workload)
- [x] Interactive filtering from dashboard (click KPI/dept/risk/urgency/category to filter changes)
- [x] Dashboard JSON export
- [x] Charts use Recharts with animations
- [x] Responsive layout (mobile and desktop)
- [x] Dark/light theme support via existing theme system

### 🔜 Phase 6 — Reporting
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

*Version 5.0 — AI Labour Law Change Analyzer*
