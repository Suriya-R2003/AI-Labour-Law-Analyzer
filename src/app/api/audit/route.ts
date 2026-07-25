import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface AuditEntry {
  id: string;
  timestamp: string;
  event: string;
  user: string;
  details: string;
  analysisId: string;
}

interface AuditResponse {
  success: boolean;
  entries: AuditEntry[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
}

// ─── GET Handler ──────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '20', 10)));
    const event = searchParams.get('event') || '';

    // ── 1. Build where clause ───────────────────────────────────────────────────
    const where: { event?: string } = {};

    if (event.trim() !== '') {
      where.event = event.trim();
    }

    // ── 2. Get total count ──────────────────────────────────────────────────────
    const total = await db.auditLog.count({ where });

    // ── 3. Order by timestamp desc, paginate with skip/take ─────────────────────
    const skip = (page - 1) * limit;

    const auditLogs = await db.auditLog.findMany({
      where,
      orderBy: {
        timestamp: 'desc',
      },
      skip,
      take: limit,
    });

    // ── 4. Return audit entries with total count ────────────────────────────────
    const entries: AuditEntry[] = auditLogs.map((log) => ({
      id: log.id,
      timestamp: log.timestamp.toISOString(),
      event: log.event,
      user: log.user,
      details: log.details,
      analysisId: log.analysisId,
    }));

    return NextResponse.json({
      success: true,
      entries,
      total,
      page,
      limit,
      error: null,
    } as AuditResponse);
  } catch (error) {
    console.error('Audit API error:', error);
    return NextResponse.json(
      {
        success: false,
        entries: [],
        total: 0,
        page: 1,
        limit: 20,
        error: `An unexpected error occurred: ${(error as Error).message}`,
      } as AuditResponse,
      { status: 500 }
    );
  }
}
