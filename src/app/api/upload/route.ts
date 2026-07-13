import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/upload
 *
 * Handles PDF file uploads for the AI Labour Law Change Analyzer.
 *
 * Phase 1: Stub implementation — accepts files and returns a success response.
 * Phase 2: Will save files to data/uploads/ and trigger AI analysis.
 */

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const ACCEPTED_MIME = 'application/pdf';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    // ── Validate presence ──────────────────────────────────────────────────
    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided. Please upload a PDF file.' },
        { status: 400 }
      );
    }

    // ── Validate type ──────────────────────────────────────────────────────
    if (file.type !== ACCEPTED_MIME && !file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { success: false, error: 'Only PDF files are accepted.' },
        { status: 400 }
      );
    }

    // ── Validate size ──────────────────────────────────────────────────────
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: `File size exceeds the 50 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).` },
        { status: 400 }
      );
    }

    // ── Phase 1: Return success stub ───────────────────────────────────────
    // In Phase 2, we will:
    // 1. Save the file to data/uploads/
    // 2. Extract text from the PDF
    // 3. Compare documents using AI
    // 4. Generate a compliance report

    return NextResponse.json({
      success: true,
      message: 'File uploaded successfully. Analysis will be available in Phase 2.',
      file: {
        name: file.name,
        size: file.size,
        type: file.type,
      },
    });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred during file upload.' },
      { status: 500 }
    );
  }
}
