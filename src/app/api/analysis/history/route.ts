import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface HistoryAnalysisItem {
  id: string;
  companyName: string;
  createdAt: string;
  complianceScore: number;
  overallRisk: string;
  version: number;
  reportCount: number;
}

interface HistoryResponse {
  success: boolean;
  analyses: HistoryAnalysisItem[];
  total: number;
  page: number;
  limit: number;
  error: string | null;
}

// ─── Risk Priority Map ─────────────────────────────────────────────────────────────

const RISK_PRIORITY: Record<string, number> = {
  High: 3,
  Medium: 2,
  Low: 1,
};

// ─── GET Handler ──────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const search = searchParams.get('search') || '';
    const sort = searchParams.get('sort') || 'newest';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '10', 10)));

    // ── 1. Build where clause ───────────────────────────────────────────────────
    // SQLite doesn't support `mode: "insensitive"` — use plain `contains`
    // which is case-insensitive by default in SQLite
    const where: { companyName?: { contains: string } } = {};

    if (search.trim() !== '') {
      where.companyName = {
        contains: search.trim(),
      };
    }

    // ── 2. Get total count ──────────────────────────────────────────────────────
    const total = await db.complianceAnalysis.count({ where });

    // ── 3. Fetch analyses ───────────────────────────────────────────────────────
    // For highestRisk sort, we fetch all matching records and sort in JS,
    // since Prisma doesn't support CASE-based ordering for SQLite.
    if (sort === 'highestRisk') {
      const allAnalyses = await db.complianceAnalysis.findMany({
        where,
        include: {
          reports: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });

      // Sort by risk priority (High > Medium > Low), then by createdAt desc
      const sorted = allAnalyses.sort((a, b) => {
        const riskDiff = (RISK_PRIORITY[b.overallRisk] || 0) - (RISK_PRIORITY[a.overallRisk] || 0);
        if (riskDiff !== 0) return riskDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

      // Apply pagination manually
      const skip = (page - 1) * limit;
      const paginated = sorted.slice(skip, skip + limit);

      const analyses: HistoryAnalysisItem[] = paginated.map((a) => ({
        id: a.id,
        companyName: a.companyName,
        createdAt: a.createdAt.toISOString(),
        complianceScore: a.complianceScore,
        overallRisk: a.overallRisk,
        version: a.version,
        reportCount: a.reports.length,
      }));

      return NextResponse.json({
        success: true,
        analyses,
        total,
        page,
        limit,
        error: null,
      } as HistoryResponse);
    }

    // ── 4. Standard sort (newest / oldest) ──────────────────────────────────────
    const orderBy: { createdAt: 'desc' | 'asc' } =
      sort === 'oldest' ? { createdAt: 'asc' } : { createdAt: 'desc' };

    const skip = (page - 1) * limit;

    const analyses = await db.complianceAnalysis.findMany({
      where,
      include: {
        reports: true,
      },
      orderBy,
      skip,
      take: limit,
    });

    const result: HistoryAnalysisItem[] = analyses.map((a) => ({
      id: a.id,
      companyName: a.companyName,
      createdAt: a.createdAt.toISOString(),
      complianceScore: a.complianceScore,
      overallRisk: a.overallRisk,
      version: a.version,
      reportCount: a.reports.length,
    }));

    return NextResponse.json({
      success: true,
      analyses: result,
      total,
      page,
      limit,
      error: null,
    } as HistoryResponse);
  } catch (error) {
    console.error('History API error:', error);
    return NextResponse.json(
      {
        success: false,
        analyses: [],
        total: 0,
        page: 1,
        limit: 10,
        error: `An unexpected error occurred: ${(error as Error).message}`,
      } as HistoryResponse,
      { status: 500 }
    );
  }
}
