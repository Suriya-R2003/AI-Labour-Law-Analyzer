import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface ComparisonSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

interface DocumentInput {
  label: string;
  originalName: string;
  filePath: string;
  fileSize: number;
  pageCount: number;
}

interface SaveAnalysisRequest {
  companyName: string;
  oldDocumentName: string;
  newDocumentName: string;
  oldDocumentPages: number;
  newDocumentPages: number;
  comparisonSummary: ComparisonSummary | null;
  aiSummary: string | null;
  complianceScore: number;
  overallRisk: string;
  affectedDepartments: string[] | null;
  checklist: string[] | null;
  dashboardMetrics: object | null;
  documents?: DocumentInput[];
}

interface SaveAnalysisResponse {
  success: boolean;
  analysisId: string;
  version: number;
  error: string | null;
}

// ─── POST Handler ─────────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: SaveAnalysisRequest = await request.json();

    // ── 1. Validate required fields ──────────────────────────────────────────────
    if (!body.companyName || body.companyName.trim() === '') {
      return NextResponse.json(
        { success: false, analysisId: '', version: 0, error: 'companyName is required.' } as SaveAnalysisResponse,
        { status: 400 }
      );
    }

    if (!body.overallRisk || body.overallRisk.trim() === '') {
      return NextResponse.json(
        { success: false, analysisId: '', version: 0, error: 'overallRisk is required.' } as SaveAnalysisResponse,
        { status: 400 }
      );
    }

    const validRisks = ['High', 'Medium', 'Low'];
    if (!validRisks.includes(body.overallRisk)) {
      return NextResponse.json(
        { success: false, analysisId: '', version: 0, error: `overallRisk must be one of: ${validRisks.join(', ')}` } as SaveAnalysisResponse,
        { status: 400 }
      );
    }

    // ── 2. Upsert Company (create if not exists) ─────────────────────────────────
    const company = await db.company.upsert({
      where: { name: body.companyName },
      update: { name: body.companyName },
      create: { name: body.companyName },
    });

    // ── 3. Calculate version: count existing analyses for this company + 1 ───────
    const existingCount = await db.complianceAnalysis.count({
      where: { companyName: body.companyName },
    });

    const version = existingCount + 1;

    // ── 4. Create ComplianceAnalysis record ──────────────────────────────────────
    // Convert arrays/objects to JSON strings for SQLite storage
    const comparisonSummaryJson = body.comparisonSummary
      ? JSON.stringify(body.comparisonSummary)
      : '{}';

    const affectedDepartmentsStr = body.affectedDepartments
      ? JSON.stringify(body.affectedDepartments)
      : '';

    const checklistJson = body.checklist
      ? JSON.stringify(body.checklist)
      : '[]';

    const dashboardMetricsJson = body.dashboardMetrics
      ? JSON.stringify(body.dashboardMetrics)
      : '{}';

    const analysis = await db.complianceAnalysis.create({
      data: {
        version,
        companyName: body.companyName,
        oldDocumentName: body.oldDocumentName || '',
        newDocumentName: body.newDocumentName || '',
        oldDocumentPages: body.oldDocumentPages || 0,
        newDocumentPages: body.newDocumentPages || 0,
        comparisonSummaryJson,
        aiSummary: body.aiSummary || '',
        complianceScore: body.complianceScore || 0,
        overallRisk: body.overallRisk,
        affectedDepartments: affectedDepartmentsStr,
        checklistJson,
        dashboardMetricsJson,
      },
    });

    // ── 5. Create UploadedDocument records if provided ───────────────────────────
    if (body.documents && body.documents.length > 0) {
      await db.uploadedDocument.createMany({
        data: body.documents.map((doc) => ({
          label: doc.label,
          originalName: doc.originalName,
          filePath: doc.filePath,
          fileSize: doc.fileSize || 0,
          pageCount: doc.pageCount || 0,
          analysisId: analysis.id,
        })),
      });
    }

    // ── 6. Create AuditLog entry ─────────────────────────────────────────────────
    await db.auditLog.create({
      data: {
        event: 'Analysis Created',
        user: 'system',
        details: `Analysis v${version} created for ${body.companyName}`,
        analysisId: analysis.id,
      },
    });

    // ── 7. Return the created analysis ───────────────────────────────────────────
    return NextResponse.json(
      {
        success: true,
        analysisId: analysis.id,
        version: analysis.version,
        error: null,
      } as SaveAnalysisResponse,
      { status: 201 }
    );
  } catch (error) {
    console.error('Save Analysis API error:', error);
    return NextResponse.json(
      {
        success: false,
        analysisId: '',
        version: 0,
        error: `An unexpected error occurred: ${(error as Error).message}`,
      } as SaveAnalysisResponse,
      { status: 500 }
    );
  }
}
