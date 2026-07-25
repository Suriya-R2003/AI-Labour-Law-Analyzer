import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { join } from 'path';
import { readFile, stat } from 'fs/promises';
import { existsSync } from 'fs';

const execFileAsync = promisify(execFile);

/**
 * Reports API Route
 *
 * Handles report history listing, downloading, and deletion.
 *
 * GET  /api/reports          — List all generated reports
 * GET  /api/reports?download=filename — Download a specific report
 * DELETE /api/reports?filename=xxx    — Delete a specific report
 */

// ─── Constants ────────────────────────────────────────────────────────────────────

const PROJECT_ROOT = join(process.cwd());
const PYTHON_PATH = join(PROJECT_ROOT, 'backend', '.venv', 'bin', 'python3');
const REPORT_SERVICE_PATH = join(PROJECT_ROOT, 'backend', 'services', 'report_service.py');
const REPORTS_DIR = join(PROJECT_ROOT, 'data', 'reports');

// ─── Types ────────────────────────────────────────────────────────────────────────

interface ReportHistoryItem {
  filename: string;
  format: string;
  size: number;
  created_at: string;
  report_id: string;
}

interface ReportHistoryResponse {
  success: boolean;
  reports: ReportHistoryItem[];
}

// ─── GET Handler ──────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const downloadFilename = searchParams.get('download');

  // Download a specific report file
  if (downloadFilename) {
    const filepath = join(REPORTS_DIR, downloadFilename);

    // Security: ensure the file is in the reports directory
    if (!filepath.startsWith(REPORTS_DIR)) {
      return NextResponse.json(
        { success: false, error: 'Invalid file path.' },
        { status: 400 }
      );
    }

    if (!existsSync(filepath)) {
      return NextResponse.json(
        { success: false, error: 'Report file not found.' },
        { status: 404 }
      );
    }

    try {
      const fileBuffer = await readFile(filepath);
      const fileStat = await stat(filepath);

      // Determine content type
      let contentType = 'application/octet-stream';
      if (downloadFilename.endsWith('.pdf')) {
        contentType = 'application/pdf';
      } else if (downloadFilename.endsWith('.docx')) {
        contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      }

      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${downloadFilename}"`,
          'Content-Length': fileStat.size.toString(),
        },
      });
    } catch (error) {
      return NextResponse.json(
        { success: false, error: 'Failed to read report file.' },
        { status: 500 }
      );
    }
  }

  // List all reports
  try {
    const { stdout } = await execFileAsync(PYTHON_PATH, [
      REPORT_SERVICE_PATH,
      'list',
    ], {
      timeout: 10000,
    });

    const result: ReportHistoryResponse = JSON.parse(stdout.trim());
    return NextResponse.json(result);
  } catch (error) {
    console.error('List Reports API error:', error);
    return NextResponse.json(
      { success: false, reports: [], error: 'Failed to list reports.' },
      { status: 500 }
    );
  }
}

// ─── DELETE Handler ───────────────────────────────────────────────────────────────

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const filename = searchParams.get('filename');

  if (!filename) {
    return NextResponse.json(
      { success: false, message: 'Filename is required.' },
      { status: 400 }
    );
  }

  try {
    const { stdout } = await execFileAsync(PYTHON_PATH, [
      REPORT_SERVICE_PATH,
      'delete',
      filename,
    ], {
      timeout: 10000,
    });

    const result = JSON.parse(stdout.trim());
    if (!result.success) {
      return NextResponse.json(result, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('Delete Report API error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to delete report.' },
      { status: 500 }
    );
  }
}
