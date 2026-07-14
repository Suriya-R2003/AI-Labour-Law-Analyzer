import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import { join } from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';

const execFileAsync = promisify(execFile);

/**
 * POST /api/extract
 *
 * Handles PDF upload and text extraction for the AI Labour Law Change Analyzer.
 *
 * Architecture:
 *   Frontend → Next.js API Route → Python subprocess (pdfplumber) → Response
 *
 * This route:
 * 1. Receives both PDF files via multipart form data
 * 2. Validates file type and size
 * 3. Saves files to data/uploads/ with sanitized filenames
 * 4. Calls the Python pdf_reader utility to extract text
 * 5. Returns structured JSON with extraction results
 *
 * The Python backend (utils/pdf_reader.py) handles all PDF processing.
 * The frontend never performs PDF extraction.
 */

// ─── Constants ────────────────────────────────────────────────────────────────────

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const PROJECT_ROOT = join(process.cwd());
const UPLOADS_DIR = join(PROJECT_ROOT, 'data', 'uploads');
const PYTHON_PATH = join(PROJECT_ROOT, 'backend', '.venv', 'bin', 'python3');
const PDF_READER_PATH = join(PROJECT_ROOT, 'utils', 'pdf_reader.py');

// ─── Helper Functions ─────────────────────────────────────────────────────────────

/**
 * Sanitize a filename to make it safe for the filesystem.
 */
function sanitizeFilename(filename: string): string {
  const name = filename.replace(/\.pdf$/i, '');
  const safeChars = name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const uniqueId = randomUUID().slice(0, 8);
  return `${safeChars}_${uniqueId}.pdf`;
}

/**
 * Validate a single uploaded file.
 */
function validateFile(file: File): string | null {
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    return 'Only PDF files are accepted. Please upload a .pdf file.';
  }
  if (file.size > MAX_FILE_SIZE) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    return `File size (${sizeMB} MB) exceeds the 50 MB limit.`;
  }
  if (file.size === 0) {
    return 'The uploaded file is empty (0 bytes).';
  }
  return null;
}

/**
 * Extract text from a PDF using the Python pdf_reader utility.
 *
 * Calls: python3 utils/pdf_reader.py <pdf_path>
 * Returns parsed JSON from the Python script.
 */
async function extractPdfText(pdfPath: string): Promise<{
  filename: string;
  pages: number;
  characters: number;
  text: string;
  success: boolean;
  error: string | null;
}> {
  try {
    const { stdout, stderr } = await execFileAsync(PYTHON_PATH, [
      PDF_READER_PATH,
      pdfPath,
    ], {
      timeout: 60000, // 60 second timeout
      maxBuffer: 50 * 1024 * 1024, // 50 MB buffer for large PDFs
    });

    const result = JSON.parse(stdout.trim());
    return result;
  } catch (error: unknown) {
    const err = error as Error & { stderr?: string };
    // Check if Python returned a JSON error on stderr
    if (err.stderr) {
      try {
        const parsed = JSON.parse(err.stderr.trim());
        if (parsed.error) {
          return {
            filename: '',
            pages: 0,
            characters: 0,
            text: '',
            success: false,
            error: parsed.error,
          };
        }
      } catch {
        // Not JSON, fall through
      }
    }

    return {
      filename: '',
      pages: 0,
      characters: 0,
      text: '',
      success: false,
      error: `PDF extraction failed: ${err.message}`,
    };
  }
}

/**
 * Process a single uploaded PDF: validate, save, and extract text.
 */
async function processUpload(
  file: File,
  label: string
): Promise<{
  success: boolean;
  data?: {
    filename: string;
    size: number;
    saved_path: string;
    extraction: Awaited<ReturnType<typeof extractPdfText>>;
  };
  error?: string;
}> {
  // Validate
  const validationError = validateFile(file);
  if (validationError) {
    return { success: false, error: `${label}: ${validationError}` };
  }

  // Save file
  const safeName = sanitizeFilename(file.name);
  const savePath = join(UPLOADS_DIR, safeName);

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(savePath, buffer);
  } catch (err) {
    return {
      success: false,
      error: `Failed to save ${label} document: ${(err as Error).message}`,
    };
  }

  // Extract text using Python
  const extraction = await extractPdfText(savePath);
  extraction.filename = extraction.filename || file.name;

  return {
    success: true,
    data: {
      filename: file.name,
      size: file.size,
      saved_path: savePath,
      extraction,
    },
  };
}

// ─── API Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // Ensure uploads directory exists
    if (!existsSync(UPLOADS_DIR)) {
      await mkdir(UPLOADS_DIR, { recursive: true });
    }

    const formData = await request.formData();

    const oldDoc = formData.get('old_document') as File | null;
    const newDoc = formData.get('new_document') as File | null;

    // Validate presence
    if (!oldDoc) {
      return NextResponse.json(
        { success: false, error: 'No old document file provided.' },
        { status: 400 }
      );
    }
    if (!newDoc) {
      return NextResponse.json(
        { success: false, error: 'No new document file provided.' },
        { status: 400 }
      );
    }

    // Process both documents
    const [oldResult, newResult] = await Promise.all([
      processUpload(oldDoc, 'Old document'),
      processUpload(newDoc, 'New document'),
    ]);

    // Build response
    const errors: string[] = [];
    if (!oldResult.success && oldResult.error) errors.push(oldResult.error);
    if (!newResult.success && newResult.error) errors.push(newResult.error);

    return NextResponse.json({
      success: errors.length === 0,
      message:
        errors.length === 0
          ? 'Both documents uploaded and processed successfully.'
          : 'Upload completed with errors.',
      old_document: oldResult.data || null,
      new_document: newResult.data || null,
      error: errors.length > 0 ? errors.join('; ') : null,
    });
  } catch (error) {
    console.error('Extract API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'An unexpected error occurred during document processing.',
      },
      { status: 500 }
    );
  }
}
