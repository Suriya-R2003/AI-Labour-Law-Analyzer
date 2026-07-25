'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Building2,
  Shield,
  TrendingUp,
  Activity,
  Clock,
  Loader2,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

// ─── API Endpoint ────────────────────────────────────────────────────────────

const DASHBOARD_STATS_API = '/api/dashboard/statistics';

// ─── Types ───────────────────────────────────────────────────────────────────

interface RecentActivity {
  id: string;
  timestamp: string;
  event: string;
  user: string;
  details: string;
}

interface DashboardStats {
  totalAnalyses: number;
  companiesAnalyzed: number;
  averageComplianceScore: number;
  mostCommonRisk: string;
  riskDistribution: { High: number; Medium: number; Low: number };
  analysesThisMonth: number;
  recentActivity: RecentActivity[];
}

// ─── Chart Colors ────────────────────────────────────────────────────────────

const RISK_COLORS = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#10b981',
};

const EVENT_ICONS: Record<string, string> = {
  'Analysis Created': '✓',
  'Report Generated': '📄',
  'Report Downloaded': '⬇',
  'Report Deleted': '🗑',
  'Analysis Deleted': '🗑',
};

// ─── Main Component ──────────────────────────────────────────────────────────

export function DashboardStatistics() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const loadStats = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(DASHBOARD_STATS_API);
      const data = await response.json();
      if (data.success) {
        setStats(data.statistics);
      }
    } catch (err) {
      console.error('Failed to load dashboard statistics:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Prepare risk pie chart data
  const riskChartData = stats?.riskDistribution
    ? [
        { name: 'High', value: stats.riskDistribution.High, color: RISK_COLORS.High },
        { name: 'Medium', value: stats.riskDistribution.Medium, color: RISK_COLORS.Medium },
        { name: 'Low', value: stats.riskDistribution.Low, color: RISK_COLORS.Low },
      ]
    : [];

  const riskConfig: Record<string, { bg: string; text: string }> = {
    High: { bg: 'bg-red-100 dark:bg-red-900/40', text: 'text-red-700 dark:text-red-300' },
    Medium: { bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300' },
    Low: { bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-700 dark:text-emerald-300' },
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
        <span className="ml-2 text-sm text-muted-foreground">Loading statistics...</span>
      </div>
    );
  }

  if (!stats) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="flex flex-col items-center justify-center py-8 text-center">
          <BarChart3 className="h-8 w-8 text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">No statistics available yet.</p>
          <p className="text-xs text-muted-foreground mt-1">Statistics will appear after analyses are created.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <BarChart3 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
        <h2 className="text-xl font-semibold">Dashboard Statistics</h2>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex flex-col items-center">
              <Activity className="h-5 w-5 text-teal-600 dark:text-teal-400 mb-2" />
              <span className="text-2xl font-bold">{stats.totalAnalyses}</span>
              <span className="text-xs text-muted-foreground">Total Analyses</span>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex flex-col items-center">
              <Building2 className="h-5 w-5 text-teal-600 dark:text-teal-400 mb-2" />
              <span className="text-2xl font-bold">{stats.companiesAnalyzed}</span>
              <span className="text-xs text-muted-foreground">Companies</span>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex flex-col items-center">
              <Shield className="h-5 w-5 text-teal-600 dark:text-teal-400 mb-2" />
              <span className="text-2xl font-bold">{stats.averageComplianceScore}</span>
              <span className="text-xs text-muted-foreground">Avg Score</span>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex flex-col items-center">
              {(() => {
                const rc = riskConfig[stats.mostCommonRisk] || riskConfig.Medium;
                return (
                  <>
                    <TrendingUp className={`h-5 w-5 ${rc.text} mb-2`} />
                    <Badge className={`${rc.bg} ${rc.text} border-0 font-bold text-lg`}>{stats.mostCommonRisk}</Badge>
                    <span className="text-xs text-muted-foreground mt-1">Most Common Risk</span>
                  </>
                );
              })()}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card className="border shadow-sm">
            <CardContent className="p-4 flex flex-col items-center">
              <Clock className="h-5 w-5 text-teal-600 dark:text-teal-400 mb-2" />
              <span className="text-2xl font-bold">{stats.analysesThisMonth}</span>
              <span className="text-xs text-muted-foreground">This Month</span>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Risk Distribution Chart */}
      {(stats.riskDistribution.High + stats.riskDistribution.Medium + stats.riskDistribution.Low) > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Pie Chart */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
            <Card className="border shadow-sm">
              <CardContent className="p-4">
                <h3 className="text-sm font-semibold mb-3">Risk Distribution</h3>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={riskChartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {riskChartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex items-center justify-center gap-4 mt-2">
                  {Object.entries(stats.riskDistribution).map(([risk, count]) => (
                    <div key={risk} className="flex items-center gap-1">
                      <div className={`h-3 w-3 rounded-full`} style={{ backgroundColor: RISK_COLORS[risk as keyof typeof RISK_COLORS] }} />
                      <span className="text-xs text-muted-foreground">{risk}: {count}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Recent Activity */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}>
            <Card className="border shadow-sm">
              <CardContent className="p-4">
                <h3 className="text-sm font-semibold mb-3">Recent Activity</h3>
                {stats.recentActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No recent activity</p>
                ) : (
                  <div className="space-y-2 max-h-[230px] overflow-y-auto">
                    {stats.recentActivity.map((activity) => {
                      const eventIcon = EVENT_ICONS[activity.event] || '•';
                      return (
                        <div key={activity.id} className="flex items-center gap-2 text-sm p-2 rounded-lg bg-muted/30">
                          <span className="text-xs">{eventIcon}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">{activity.event}</p>
                            {activity.details && (
                              <p className="text-xs text-muted-foreground truncate">{activity.details}</p>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground shrink-0">
                            {new Date(activity.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}
    </div>
  );
}
