import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface RiskDistribution {
  High: number;
  Medium: number;
  Low: number;
}

interface RecentActivityItem {
  id: string;
  timestamp: string;
  event: string;
  user: string;
  details: string;
}

interface DashboardStatistics {
  totalAnalyses: number;
  companiesAnalyzed: number;
  averageComplianceScore: number;
  mostCommonRisk: string;
  riskDistribution: RiskDistribution;
  analysesThisMonth: number;
  recentActivity: RecentActivityItem[];
}

interface DashboardStatisticsResponse {
  success: boolean;
  statistics: DashboardStatistics;
  error: string | null;
}

// ─── GET Handler ──────────────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  try {
    // 1. Get total analyses count
    const totalAnalyses = await db.complianceAnalysis.count();

    // 2. Get unique companies count
    const companiesAnalyzed = await db.company.count();

    // 3. Get average compliance score — fetch all analyses and calculate
    const allAnalyses = await db.complianceAnalysis.findMany({
      select: { complianceScore: true },
    });

    const averageComplianceScore =
      allAnalyses.length > 0
        ? Math.round(
            allAnalyses.reduce((sum, a) => sum + a.complianceScore, 0) /
              allAnalyses.length
          )
        : 0;

    // 4. Get most common risk level — group by overallRisk and find most frequent
    const riskGroups = await db.complianceAnalysis.groupBy({
      by: ['overallRisk'],
      _count: { overallRisk: true },
    });

    let mostCommonRisk = 'Medium';
    if (riskGroups.length > 0) {
      const sorted = riskGroups.sort(
        (a, b) => b._count.overallRisk - a._count.overallRisk
      );
      mostCommonRisk = sorted[0].overallRisk;
    }

    // 5. Get recent activity — last 10 audit log entries ordered by timestamp desc
    const recentLogs = await db.auditLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: 10,
      select: {
        id: true,
        timestamp: true,
        event: true,
        user: true,
        details: true,
      },
    });

    const recentActivity: RecentActivityItem[] = recentLogs.map((log) => ({
      id: log.id,
      timestamp: log.timestamp.toISOString(),
      event: log.event,
      user: log.user,
      details: log.details,
    }));

    // 6. Get risk distribution — count of High/Medium/Low risk analyses
    const riskDistribution: RiskDistribution = { High: 0, Medium: 0, Low: 0 };

    for (const group of riskGroups) {
      const risk = group.overallRisk as keyof RiskDistribution;
      if (risk in riskDistribution) {
        riskDistribution[risk] = group._count.overallRisk;
      }
    }

    // 7. Get analyses this month — count created in current month
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const analysesThisMonth = await db.complianceAnalysis.count({
      where: {
        createdAt: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
    });

    // Build response
    const statistics: DashboardStatistics = {
      totalAnalyses,
      companiesAnalyzed,
      averageComplianceScore,
      mostCommonRisk,
      riskDistribution,
      analysesThisMonth,
      recentActivity,
    };

    const response: DashboardStatisticsResponse = {
      success: true,
      statistics,
      error: null,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Dashboard Statistics API error:', error);

    const response: DashboardStatisticsResponse = {
      success: false,
      statistics: {
        totalAnalyses: 0,
        companiesAnalyzed: 0,
        averageComplianceScore: 0,
        mostCommonRisk: 'Medium',
        riskDistribution: { High: 0, Medium: 0, Low: 0 },
        analysesThisMonth: 0,
        recentActivity: [],
      },
      error: 'Failed to fetch dashboard statistics.',
    };

    return NextResponse.json(response, { status: 500 });
  }
}
