import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { join } from 'path';
import { tmpdir } from 'os';
import { writeFile, unlink } from 'fs/promises';
import { randomUUID } from 'crypto';

const execFileAsync = promisify(execFile);

/**
 * POST /api/compare
 *
 * Compares two labour law document texts and returns detected changes.
 *
 * Architecture:
 *   Frontend → Next.js API Route → Python subprocess (difflib) → Response
 *
 * This route:
 * 1. Receives old_text and new_text in the request body
 * 2. Writes texts to temporary files
 * 3. Calls the Python comparer utility (utils/comparer.py)
 * 4. Returns structured JSON with comparison results
 *
 * The Python backend (utils/comparer.py) handles all comparison logic.
 * The frontend never performs document comparison.
 */

// ─── Constants ────────────────────────────────────────────────────────────────────

const PROJECT_ROOT = join(process.cwd());
const PYTHON_PATH = join(PROJECT_ROOT, 'backend', '.venv', 'bin', 'python3');
const COMPARER_PATH = join(PROJECT_ROOT, 'utils', 'comparer.py');

// ─── Types ────────────────────────────────────────────────────────────────────────

interface CompareRequest {
  old_text: string;
  new_text: string;
}

interface ComparisonSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

interface ChangeEntry {
  type: string;
  section: string;
  old_text: string;
  new_text: string;
}

interface CompareResponse {
  success: boolean;
  summary: ComparisonSummary | null;
  changes: ChangeEntry[] | null;
  error: string | null;
}

// ─── API Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: CompareRequest = await request.json();

    const { old_text, new_text } = body;

    // Validate that at least one text is provided
    if (!old_text && !new_text) {
      return NextResponse.json(
        {
          success: false,
          summary: null,
          changes: null,
          error: 'Both documents are empty. No comparison possible.',
        } satisfies CompareResponse,
        { status: 400 }
      );
    }

    // Write texts to temporary files for the Python subprocess
    const oldTempPath = join(tmpdir(), `old_${randomUUID()}.txt`);
    const newTempPath = join(tmpdir(), `new_${randomUUID()}.txt`);

    try {
      await writeFile(oldTempPath, old_text || '', 'utf-8');
      await writeFile(newTempPath, new_text || '', 'utf-8');
    } catch (writeErr) {
      return NextResponse.json(
        {
          success: false,
          summary: null,
          changes: null,
          error: `Failed to prepare comparison input: ${(writeErr as Error).message}`,
        } satisfies CompareResponse,
        { status: 500 }
      );
    }

    // Call the Python comparer utility
    let result: CompareResponse;
    try {
      const { stdout, stderr } = await execFileAsync(PYTHON_PATH, [
        COMPARER_PATH,
        '--old-file',
        oldTempPath,
        '--new-file',
        newTempPath,
      ], {
        timeout: 120000, // 2 minute timeout for large documents
        maxBuffer: 50 * 1024 * 1024, // 50 MB buffer
      });

      const parsed = JSON.parse(stdout.trim());
      result = {
        success: !parsed.error,
        summary: parsed.summary || null,
        changes: parsed.changes || null,
        error: parsed.error || null,
      };
    } catch (execErr) {
      const err = execErr as Error & { stderr?: string };

      // Try to parse error from stderr
      if (err.stderr) {
        try {
          const parsed = JSON.parse(err.stderr.trim());
          if (parsed.error) {
            return NextResponse.json(
              {
                success: false,
                summary: null,
                changes: null,
                error: parsed.error,
              } satisfies CompareResponse,
              { status: 400 }
            );
          }
        } catch {
          // Not JSON, fall through
        }
      }

      return NextResponse.json(
        {
          success: false,
          summary: null,
          changes: null,
          error: `Comparison failed: ${err.message}`,
        } satisfies CompareResponse,
        { status: 500 }
      );
    } finally {
      // Clean up temporary files
      try {
        await unlink(oldTempPath);
        await unlink(newTempPath);
      } catch {
        // Ignore cleanup errors
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Compare API error:', error);
    return NextResponse.json(
      {
        success: false,
        summary: null,
        changes: null,
        error: 'An unexpected error occurred during document comparison.',
      } satisfies CompareResponse,
      { status: 500 }
    );
  }
}
