import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface ComparisonSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

interface AnalysisDetailResponse {
  success: boolean;
  analysis: {
    id: string;
    version: number;
    uploadTimestamp: string;
    companyName: string;
    oldDocumentName: string;
    newDocumentName: string;
    oldDocumentPages: number;
    newDocumentPages: number;
    comparisonSummary: ComparisonSummary | null;
    aiSummary: string;
    complianceScore: number;
    overallRisk: string;
    affectedDepartments: string[];
    checklist: string[];
    dashboardMetrics: object | null;
    createdAt: string;
    updatedAt: string;
    documents: {
      id: string;
      label: string;
      originalName: string;
      filePath: string;
      fileSize: number;
      pageCount: number;
      createdAt: string;
    }[];
    reports: {
      id: string;
      reportId: string;
      format: string;
      filename: string;
      filePath: string;
      fileSize: number;
      createdAt: string;
    }[];
    auditLogs: {
      id: string;
      timestamp: string;
      event: string;
      user: string;
      details: string;
      createdAt: string;
    }[];
  } | null;
  error: string | null;
}

interface DeleteAnalysisResponse {
  success: boolean;
  error: string | null;
}

// ─── Helpers ───────────────────────────────────────────────────────────────────────

function safeJsonParse<T>(jsonStr: string, fallback: T): T {
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    return fallback;
  }
}

// ─── GET Handler ──────────────────────────────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const analysis = await db.complianceAnalysis.findUnique({
      where: { id },
      include: {
        documents: true,
        reports: true,
        auditLogs: {
          orderBy: { timestamp: 'desc' },
        },
      },
    });

    if (!analysis) {
      return NextResponse.json(
        { success: false, analysis: null, error: 'Analysis not found.' } as AnalysisDetailResponse,
        { status: 404 }
      );
    }

    // Parse JSON strings back to objects
    const comparisonSummary = safeJsonParse<ComparisonSummary | null>(
      analysis.comparisonSummaryJson,
      null
    );

    const affectedDepartments = safeJsonParse<string[]>(
      analysis.affectedDepartments,
      []
    );

    const checklist = safeJsonParse<string[]>(
      analysis.checklistJson,
      []
    );

    const dashboardMetrics = safeJsonParse<object | null>(
      analysis.dashboardMetricsJson,
      null
    );

    const result: AnalysisDetailResponse = {
      success: true,
      analysis: {
        id: analysis.id,
        version: analysis.version,
        uploadTimestamp: analysis.uploadTimestamp.toISOString(),
        companyName: analysis.companyName,
        oldDocumentName: analysis.oldDocumentName,
        newDocumentName: analysis.newDocumentName,
        oldDocumentPages: analysis.oldDocumentPages,
        newDocumentPages: analysis.newDocumentPages,
        comparisonSummary,
        aiSummary: analysis.aiSummary,
        complianceScore: analysis.complianceScore,
        overallRisk: analysis.overallRisk,
        affectedDepartments,
        checklist,
        dashboardMetrics,
        createdAt: analysis.createdAt.toISOString(),
        updatedAt: analysis.updatedAt.toISOString(),
        documents: analysis.documents.map((doc) => ({
          id: doc.id,
          label: doc.label,
          originalName: doc.originalName,
          filePath: doc.filePath,
          fileSize: doc.fileSize,
          pageCount: doc.pageCount,
          createdAt: doc.createdAt.toISOString(),
        })),
        reports: analysis.reports.map((rep) => ({
          id: rep.id,
          reportId: rep.reportId,
          format: rep.format,
          filename: rep.filename,
          filePath: rep.filePath,
          fileSize: rep.fileSize,
          createdAt: rep.createdAt.toISOString(),
        })),
        auditLogs: analysis.auditLogs.map((log) => ({
          id: log.id,
          timestamp: log.timestamp.toISOString(),
          event: log.event,
          user: log.user,
          details: log.details,
          createdAt: log.createdAt.toISOString(),
        })),
      },
      error: null,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('Get Analysis API error:', error);
    return NextResponse.json(
      {
        success: false,
        analysis: null,
        error: `An unexpected error occurred: ${(error as Error).message}`,
      } as AnalysisDetailResponse,
      { status: 500 }
    );
  }
}

// ─── DELETE Handler ───────────────────────────────────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check if the analysis exists
    const analysis = await db.complianceAnalysis.findUnique({
      where: { id },
    });

    if (!analysis) {
      return NextResponse.json(
        { success: false, error: 'Analysis not found.' } as DeleteAnalysisResponse,
        { status: 404 }
      );
    }

    // Delete the analysis — cascade will handle related records
    // (documents, reports, and auditLogs are all set with onDelete: Cascade)
    await db.complianceAnalysis.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      error: null,
    } as DeleteAnalysisResponse);
  } catch (error) {
    console.error('Delete Analysis API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: `An unexpected error occurred: ${(error as Error).message}`,
      } as DeleteAnalysisResponse,
      { status: 500 }
    );
  }
}
