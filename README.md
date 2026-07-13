# AI Labour Law Change Analyzer

> Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.

---

## Overview

The **AI Labour Law Change Analyzer** is a web application designed to help legal professionals, HR teams, and compliance officers quickly understand what has changed between two versions of a labour law document. By leveraging AI, it goes beyond simple text diffing — it understands the *semantic meaning* of legal amendments and categorizes them by compliance impact.

## Features

| Feature | Description | Phase |
|---|---|---|
| **PDF Upload** | Upload old and new labour law PDF documents | ✅ Phase 1 |
| **PDF Extraction** | Extract text content from uploaded PDFs | 🔜 Phase 2 |
| **AI Comparison** | Compare both documents using LLM-powered analysis | 🔜 Phase 2 |
| **Change Detection** | Identify additions, deletions, and modifications | 🔜 Phase 2 |
| **Impact Analysis** | Classify changes by severity (Critical / Moderate / Low) | 🔜 Phase 2 |
| **Compliance Report** | Generate detailed compliance summary reports | 🔜 Phase 3 |
| **Report Export** | Export reports as PDF, HTML, or Markdown | 🔜 Phase 3 |

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript 5
- **Styling**: Tailwind CSS 4 + shadcn/ui
- **Animations**: Framer Motion
- **AI**: z-ai-web-dev-sdk (LLM for analysis)
- **Database**: Prisma ORM (SQLite)
- **State**: Zustand + TanStack Query

## Project Structure

```
├── src/
│   ├── app/
│   │   ├── page.tsx          # Main homepage with upload UI
│   │   ├── layout.tsx        # Root layout with metadata
│   │   ├── globals.css       # Global styles
│   │   └── api/
│   │       └── upload/
│   │           └── route.ts  # File upload API endpoint
│   ├── components/ui/        # shadcn/ui components
│   ├── hooks/                # Custom React hooks
│   └── lib/                  # Utility functions
│
├── data/
│   ├── uploads/              # Uploaded PDF files
│   └── reports/              # Generated compliance reports
│
├── utils/
│   ├── pdf_reader.py         # PDF text extraction (stub)
│   ├── comparer.py           # Document comparison (stub)
│   ├── report_generator.py   # Report generation (stub)
│   └── helper.py             # Common helper functions
│
├── prompts/
│   └── labour_analysis_prompt.txt  # AI analysis prompt template
│
├── assets/
│   └── hero-illustration.png # Brand illustration
│
├── prisma/
│   └── schema.prisma         # Database schema
│
└── public/                   # Static assets
```

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- npm or bun package manager

### Installation

```bash
# Install dependencies
bun install

# Start development server
bun run dev
```

The application will be available at `http://localhost:3000`.

### Database Setup

```bash
# Push schema to SQLite database
bun run db:push
```

## Usage

1. **Upload Documents**: Upload the old (original) and new (amended) labour law PDFs using the drag-and-drop zones.
2. **Analyze**: Click the "Analyze Changes" button (enabled when both PDFs are uploaded).
3. **Review Report**: View the AI-generated compliance report with categorized changes and impact levels.

## Phase Status

### ✅ Phase 1 — Project Initialization (Current)
- [x] Project structure created
- [x] Beautiful Streamlit-style homepage built with Next.js
- [x] PDF upload zones with drag-and-drop
- [x] Analyze button (disabled until both PDFs uploaded)
- [x] Sidebar with project information
- [x] Footer with version number
- [x] API upload endpoint stub
- [x] Utility stubs for future modules
- [x] AI analysis prompt template

### 🔜 Phase 2 — Core Analysis
- [ ] PDF text extraction
- [ ] AI-powered document comparison
- [ ] Change detection and categorization
- [ ] Impact level classification

### 🔜 Phase 3 — Reporting
- [ ] Compliance report generation
- [ ] Report export (PDF/HTML/Markdown)
- [ ] Visual change highlighting
- [ ] Historical comparison tracking

## License

MIT

---

*Version 1.0 — AI Labour Law Change Analyzer*
