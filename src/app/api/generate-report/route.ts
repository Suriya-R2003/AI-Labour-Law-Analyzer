import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { join } from 'path';
import { tmpdir } from 'os';
import { writeFile, unlink, readFile } from 'fs/promises';
import { randomUUID } from 'crypto';
import { spawn } from 'child_process';

/**
 * POST /api/generate-report
 *
 * Generate professional compliance reports (PDF and/or DOCX).
 *
 * Architecture:
 *   Frontend → Next.js API Route → Python subprocess (report_service.py) → Response
 *
 * This route:
 * 1. Receives company name, format, comparison data, and AI analysis data
 * 2. Validates that required data is present
 * 3. Writes input JSON to a temp file
 * 4. Calls the Python report service via subprocess with the input piped via stdin
 * 5. Returns structured JSON with generated file information
 *
 * Reports are stored in data/reports/ and can be downloaded.
 */

// ─── Constants ────────────────────────────────────────────────────────────────────

const PROJECT_ROOT = join(process.cwd());
const PYTHON_PATH = join(PROJECT_ROOT, 'backend', '.venv', 'bin', 'python3');
const REPORT_SERVICE_PATH = join(PROJECT_ROOT, 'backend', 'services', 'report_service.py');

// ─── Types ────────────────────────────────────────────────────────────────────────

interface GenerateReportRequest {
  company_name: string;
  format: 'pdf' | 'docx' | 'both';
  compare_data: {
    summary: { added: number; removed: number; modified: number; unchanged: number } | null;
    changes: { type: string; section: string; old_text: string; new_text: string }[] | null;
  };
  analyze_data: {
    overall_summary: string | null;
    overall_risk: string | null;
    affected_departments: string[] | null;
    changes: { section: string; explanation: string; impact: string; risk: string; urgency: string; recommended_actions: string[] }[] | null;
    compliance_checklist: string[] | null;
  };
}

interface GeneratedFile {
  format: string;
  filename: string;
  filepath: string;
  size: number;
}

interface GenerateReportResponse {
  success: boolean;
  report_id: string;
  generated_at: string | null;
  company_name: string | null;
  files: GeneratedFile[];
  error: string | null;
}

/**
 * Run Python report service with input piped via stdin.
 * Uses spawn directly for reliable stdin piping.
 */
function runReportService(inputJson: string): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(PYTHON_PATH, [REPORT_SERVICE_PATH], {
      timeout: 120000,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on('close', (code: number | null) => {
      if (code !== 0) {
        const error = new Error(`Process exited with code ${code}: ${stderr}`);
        (error as Error & { stderr?: string }).stderr = stderr;
        reject(error);
      } else {
        resolve({ stdout, stderr });
      }
    });

    proc.on('error', (err: Error) => {
      reject(err);
    });

    // Write input to stdin
    proc.stdin.write(inputJson);
    proc.stdin.end();
  });
}

// ─── API Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: GenerateReportRequest = await request.json();

    // Validate format
    if (!['pdf', 'docx', 'both'].includes(body.format)) {
      return NextResponse.json(
        {
          success: false,
          report_id: '',
          generated_at: null,
          company_name: null,
          files: [],
          error: `Invalid format '${body.format}'. Must be 'pdf', 'docx', or 'both'.`,
        } satisfies GenerateReportResponse,
        { status: 400 }
      );
    }

    // Validate comparison data
    if (!body.compare_data || !body.compare_data.changes) {
      return NextResponse.json(
        {
          success: false,
          report_id: '',
          generated_at: null,
          company_name: null,
          files: [],
          error: 'Comparison data is required. Run document comparison first.',
        } satisfies GenerateReportResponse,
        { status: 400 }
      );
    }

    // Validate AI analysis data
    if (!body.analyze_data) {
      return NextResponse.json(
        {
          success: false,
          report_id: '',
          generated_at: null,
          company_name: null,
          files: [],
          error: 'AI analysis data is required. Run AI analysis first.',
        } satisfies GenerateReportResponse,
        { status: 400 }
      );
    }

    // Prepare input JSON
    const inputJson = JSON.stringify({
      company_name: body.company_name || 'Organization',
      format: body.format,
      compare_data: body.compare_data,
      analyze_data: body.analyze_data,
    });

    // Call Python report service via subprocess with stdin
    try {
      const { stdout, stderr } = await runReportService(inputJson);

      const result = JSON.parse(stdout.trim());

      if (!result.success) {
        return NextResponse.json(
          {
            ...result,
            files: result.files || [],
          } satisfies GenerateReportResponse,
          { status: 500 }
        );
      }

      return NextResponse.json(result satisfies GenerateReportResponse);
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
                report_id: '',
                generated_at: null,
                company_name: null,
                files: [],
                error: parsed.error,
              } satisfies GenerateReportResponse,
              { status: 500 }
            );
          }
        } catch {
          // Not JSON, fall through
        }
      }

      return NextResponse.json(
        {
          success: false,
          report_id: '',
          generated_at: null,
          company_name: null,
          files: [],
          error: `Report generation failed: ${err.message}`,
        } satisfies GenerateReportResponse,
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Generate Report API error:', error);
    return NextResponse.json(
      {
        success: false,
        report_id: '',
        generated_at: null,
        company_name: null,
        files: [],
        error: 'An unexpected error occurred during report generation.',
      } satisfies GenerateReportResponse,
      { status: 500 }
    );
  }
}
