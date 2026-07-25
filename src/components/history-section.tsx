'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  History,
  Search,
  Trash2,
  Eye,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertCircle,
  Building2,
  Shield,
  FileText,
  ArrowUpDown,
  XCircle,
  CheckCircle2,
  Clock,
  Download,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';

// ─── API Endpoint ────────────────────────────────────────────────────────────

const ANALYSIS_HISTORY_API = '/api/analysis/history';
const ANALYSIS_DETAIL_API = '/api/analysis';
const REPORTS_API = '/api/reports';

// ─── Types ───────────────────────────────────────────────────────────────────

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

interface AnalysisDetail {
  id: string;
  companyName: string;
  version: number;
  uploadTimestamp: string;
  createdAt: string;
  oldDocumentName: string;
  newDocumentName: string;
  oldDocumentPages: number;
  newDocumentPages: number;
  comparisonSummary: { added: number; removed: number; modified: number; unchanged: number } | null;
  aiSummary: string;
  complianceScore: number;
  overallRisk: string;
  affectedDepartments: string[];
  checklist: string[];
  dashboardMetrics: Record<string, unknown>;
  documents: { id: string; label: string; originalName: string; filePath: string; fileSize: number; pageCount: number }[];
  reports: { id: string; reportId: string; format: string; filename: string; filePath: string; fileSize: number; createdAt: string }[];
  auditLogs: { id: string; timestamp: string; event: string; user: string; details: string }[];
}

type SortOption = 'newest' | 'oldest' | 'highestRisk';

// ─── Risk Badge Config ───────────────────────────────────────────────────────

const RISK_CONFIG: Record<string, { bg: string; text: string; icon: typeof Shield }> = {
  High: {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    icon: Shield,
  },
  Medium: {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    text: 'text-amber-700 dark:text-amber-300',
    icon: Shield,
  },
  Low: {
    bg: 'bg-emerald-100 dark:bg-emerald-900/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: CheckCircle2,
  },
};

// ─── Score Level Config ──────────────────────────────────────────────────────

function getScoreConfig(score: number) {
  if (score >= 85) return { level: 'Excellent', bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-700 dark:text-emerald-300' };
  if (score >= 70) return { level: 'Good', bg: 'bg-teal-100 dark:bg-teal-900/40', text: 'text-teal-700 dark:text-teal-300' };
  if (score >= 50) return { level: 'Fair', bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-700 dark:text-amber-300' };
  if (score >= 30) return { level: 'Poor', bg: 'bg-orange-100 dark:bg-orange-900/40', text: 'text-orange-700 dark:text-orange-300' };
  return { level: 'Critical', bg: 'bg-red-100 dark:bg-red-900/40', text: 'text-red-700 dark:text-red-300' };
}

// ─── Main Component ──────────────────────────────────────────────────────────

interface HistorySectionProps {
  onError?: (msg: string) => void;
}

export function HistorySection({ onError }: HistorySectionProps) {
  const [analyses, setAnalyses] = useState<HistoryAnalysisItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('newest');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState<AnalysisDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Load history
  const loadHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sort,
        search: search.trim(),
      });
      const response = await fetch(`${ANALYSIS_HISTORY_API}?${params}`);
      const data: HistoryResponse = await response.json();

      if (data.success) {
        setAnalyses(data.analyses);
        setTotal(data.total);
      } else {
        onError?.(data.error || 'Failed to load history');
      }
    } catch (err) {
      onError?.(`Failed to load history: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, sort, search, onError]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // View analysis detail
  const handleViewDetail = useCallback(async (id: string) => {
    setIsLoadingDetail(true);
    try {
      const response = await fetch(`${ANALYSIS_DETAIL_API}/${id}`);
      const data = await response.json();
      if (data.success) {
        setSelectedAnalysis(data.analysis);
      } else {
        onError?.(data.error || 'Failed to load analysis detail');
      }
    } catch (err) {
      onError?.(`Failed to load detail: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoadingDetail(false);
    }
  }, [onError]);

  // Delete analysis
  const handleDelete = useCallback(async (id: string) => {
    setDeletingId(id);
    try {
      const response = await fetch(`${ANALYSIS_DETAIL_API}/${id}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) {
        setAnalyses((prev) => prev.filter((a) => a.id !== id));
        setTotal((prev) => prev - 1);
        if (selectedAnalysis?.id === id) setSelectedAnalysis(null);
      } else {
        onError?.(data.error || 'Failed to delete analysis');
      }
    } catch (err) {
      onError?.(`Failed to delete: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setDeletingId(null);
    }
  }, [selectedAnalysis, onError]);

  // Download report from detail view
  const handleDownloadReport = useCallback(async (filename: string) => {
    try {
      const downloadUrl = `${REPORTS_API}?download=${encodeURIComponent(filename)}`;
      const response = await fetch(downloadUrl);
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Download failed:', err);
    }
  }, []);

  const totalPages = Math.ceil(total / limit);
  const riskConfig = RISK_CONFIG['Medium']; // default
  const sortOptions: { key: SortOption; label: string }[] = [
    { key: 'newest', label: 'Newest' },
    { key: 'oldest', label: 'Oldest' },
    { key: 'highestRisk', label: 'Highest Risk' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <History className="h-5 w-5 text-teal-600 dark:text-teal-400" />
        <h2 className="text-xl font-semibold">Analysis History</h2>
        <Badge variant="secondary" className="text-xs">{total} analyses</Badge>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by company name..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
          {sortOptions.map((opt) => (
            <Button
              key={opt.key}
              variant={sort === opt.key ? 'default' : 'outline'}
              size="sm"
              onClick={() => { setSort(opt.key); setPage(1); }}
              className={sort === opt.key ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Analysis Detail View */}
      <AnimatePresence>
        {selectedAnalysis && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="border shadow-sm overflow-hidden">
              <div className="p-4 sm:p-6">
                {/* Detail Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-100 dark:bg-teal-900/30">
                      <FileText className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{selectedAnalysis.companyName}</h3>
                      <p className="text-sm text-muted-foreground">
                        Version {selectedAnalysis.version} — {new Date(selectedAnalysis.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setSelectedAnalysis(null)}>
                    <XCircle className="h-4 w-4 mr-1" /> Close
                  </Button>
                </div>

                <Separator className="mb-4" />

                {/* Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
                  <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                    <Shield className="h-4 w-4 text-muted-foreground mb-1" />
                    <span className="text-xl font-bold">{selectedAnalysis.complianceScore}</span>
                    <span className="text-xs text-muted-foreground">Score</span>
                  </div>
                  <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                    {(() => {
                      const rc = RISK_CONFIG[selectedAnalysis.overallRisk] || riskConfig;
                      return <rc.icon className={`h-4 w-4 ${rc.text} mb-1`} />;
                    })()}
                    <span className={`text-xl font-bold ${(() => { const c = RISK_CONFIG[selectedAnalysis.overallRisk] || riskConfig; return c.text; })()}`}>
                      {selectedAnalysis.overallRisk}
                    </span>
                    <span className="text-xs text-muted-foreground">Risk</span>
                  </div>
                  <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                    <Building2 className="h-4 w-4 text-muted-foreground mb-1" />
                    <span className="text-xl font-bold">{selectedAnalysis.affectedDepartments?.length || 0}</span>
                    <span className="text-xs text-muted-foreground">Departments</span>
                  </div>
                  <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                    <FileText className="h-4 w-4 text-muted-foreground mb-1" />
                    <span className="text-xl font-bold">{selectedAnalysis.reportCount}</span>
                    <span className="text-xs text-muted-foreground">Reports</span>
                  </div>
                </div>

                {/* AI Summary */}
                {selectedAnalysis.aiSummary && (
                  <div className="mb-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">AI Summary</p>
                    <p className="text-sm leading-relaxed bg-muted/30 rounded-lg p-3">{selectedAnalysis.aiSummary}</p>
                  </div>
                )}

                {/* Documents */}
                {selectedAnalysis.documents && selectedAnalysis.documents.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Uploaded Documents</p>
                    <div className="space-y-2">
                      {selectedAnalysis.documents.map((doc) => (
                        <div key={doc.id} className="flex items-center gap-3 p-2 rounded-lg bg-muted/30 text-sm">
                          <Badge variant="outline" className="text-xs">{doc.label === 'old' ? 'Old' : 'New'}</Badge>
                          <span className="truncate">{doc.originalName}</span>
                          <Badge variant="secondary" className="text-xs">{doc.pageCount} pages</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Reports */}
                {selectedAnalysis.reports && selectedAnalysis.reports.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Generated Reports</p>
                    <div className="space-y-2">
                      {selectedAnalysis.reports.map((report) => (
                        <div key={report.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                          <div className="flex items-center gap-3 text-sm">
                            <Badge variant="outline" className="text-xs">{report.format}</Badge>
                            <span className="truncate">{report.filename}</span>
                          </div>
                          <Button variant="ghost" size="sm" onClick={() => handleDownloadReport(report.filename)}>
                            <Download className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Checklist */}
                {selectedAnalysis.checklist && selectedAnalysis.checklist.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Compliance Checklist</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedAnalysis.checklist.map((item, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs py-1 px-2">
                          {item}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Audit Trail */}
                {selectedAnalysis.auditLogs && selectedAnalysis.auditLogs.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Audit Trail</p>
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {selectedAnalysis.auditLogs.map((log) => (
                        <div key={log.id} className="flex items-center gap-3 text-sm p-2 rounded-lg bg-muted/30">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">{new Date(log.timestamp).toLocaleString()}</span>
                          <Badge variant="secondary" className="text-xs">{log.event}</Badge>
                          {log.details && <span className="text-xs text-muted-foreground truncate">{log.details}</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Analysis List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600 dark:text-teal-400" />
          <span className="ml-3 text-muted-foreground">Loading history...</span>
        </div>
      ) : analyses.length === 0 ? (
        <Card className="border shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <History className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="font-semibold text-muted-foreground">No analyses found</p>
            <p className="text-sm text-muted-foreground mt-1">
              {search ? 'Try a different search term.' : 'Run an analysis to create your first history entry.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {analyses.map((analysis, idx) => {
              const rConfig = RISK_CONFIG[analysis.overallRisk] || riskConfig;
              const sConfig = getScoreConfig(analysis.complianceScore);

              return (
                <motion.div
                  key={analysis.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2, delay: idx * 0.05 }}
                >
                  <Card className="border shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                    <div className="flex items-center justify-between p-4 sm:p-5">
                      {/* Left: Company & Date */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${rConfig.bg}`}>
                          <Building2 className={`h-5 w-5 ${rConfig.text}`} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{analysis.companyName}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(analysis.createdAt).toLocaleDateString()} — Version {analysis.version}
                          </p>
                        </div>
                      </div>

                      {/* Right: Stats & Actions */}
                      <div className="flex items-center gap-3 shrink-0">
                        {/* Score */}
                        <Badge className={`${sConfig.bg} ${sConfig.text} border-0 text-xs font-semibold`}>
                          {analysis.complianceScore}
                        </Badge>

                        {/* Risk */}
                        <Badge className={`${rConfig.bg} ${rConfig.text} border-0 text-xs font-semibold`}>
                          {analysis.overallRisk}
                        </Badge>

                        {/* Reports */}
                        {analysis.reportCount > 0 && (
                          <Badge variant="outline" className="text-xs">
                            {analysis.reportCount} reports
                          </Badge>
                        )}

                        {/* Actions */}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleViewDetail(analysis.id)}
                          disabled={isLoadingDetail}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(analysis.id)}
                          disabled={deletingId === analysis.id}
                          className="text-destructive hover:text-destructive"
                        >
                          {deletingId === analysis.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1 || isLoading}
          >
            Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages || isLoading}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
