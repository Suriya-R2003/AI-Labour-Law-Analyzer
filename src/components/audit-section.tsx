'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ClipboardList,
  Clock,
  Loader2,
  FileText,
  Download,
  Trash2,
  CheckCircle2,
  Shield,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

// ─── API Endpoint ────────────────────────────────────────────────────────────

const AUDIT_API = '/api/audit';

// ─── Types ───────────────────────────────────────────────────────────────────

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

// ─── Event Badge Config ──────────────────────────────────────────────────────

const EVENT_CONFIG: Record<string, { bg: string; text: string; icon: typeof Clock }> = {
  'Analysis Created': {
    bg: 'bg-teal-100 dark:bg-teal-900/40',
    text: 'text-teal-700 dark:text-teal-300',
    icon: CheckCircle2,
  },
  'Report Generated': {
    bg: 'bg-emerald-100 dark:bg-emerald-900/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: FileText,
  },
  'Report Downloaded': {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    text: 'text-amber-700 dark:text-amber-300',
    icon: Download,
  },
  'Report Deleted': {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    icon: Trash2,
  },
  'Analysis Deleted': {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    icon: Trash2,
  },
};

const DEFAULT_EVENT_CONFIG = {
  bg: 'bg-gray-100 dark:bg-gray-800/40',
  text: 'text-gray-700 dark:text-gray-300',
  icon: Clock,
};

// ─── Main Component ──────────────────────────────────────────────────────────

interface AuditSectionProps {
  onError?: (msg: string) => void;
}

export function AuditSection({ onError }: AuditSectionProps) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [eventFilter, setEventFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);

  const loadAudit = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (eventFilter) params.set('event', eventFilter);

      const response = await fetch(`${AUDIT_API}?${params}`);
      const data: AuditResponse = await response.json();

      if (data.success) {
        setEntries(data.entries);
        setTotal(data.total);
      } else {
        onError?.(data.error || 'Failed to load audit trail');
      }
    } catch (err) {
      onError?.(`Failed to load audit trail: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, eventFilter, onError]);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const totalPages = Math.ceil(total / limit);

  const eventFilters = [
    { key: '', label: 'All Events' },
    { key: 'Analysis Created', label: 'Analysis Created' },
    { key: 'Report Generated', label: 'Report Generated' },
    { key: 'Report Downloaded', label: 'Report Downloaded' },
    { key: 'Report Deleted', label: 'Report Deleted' },
    { key: 'Analysis Deleted', label: 'Analysis Deleted' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <ClipboardList className="h-5 w-5 text-teal-600 dark:text-teal-400" />
        <h2 className="text-xl font-semibold">Audit Trail</h2>
        <Badge variant="secondary" className="text-xs">{total} events</Badge>
      </div>

      {/* Event Filter Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        {eventFilters.map((filter) => (
          <Button
            key={filter.key}
            variant={eventFilter === filter.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => { setEventFilter(filter.key); setPage(1); }}
            className={eventFilter === filter.key ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
          >
            {filter.label}
          </Button>
        ))}
      </div>

      {/* Entries */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-teal-600 dark:text-teal-400" />
          <span className="ml-3 text-muted-foreground">Loading audit trail...</span>
        </div>
      ) : entries.length === 0 ? (
        <Card className="border shadow-sm">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ClipboardList className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="font-semibold text-muted-foreground">No audit events found</p>
            <p className="text-sm text-muted-foreground mt-1">
              {eventFilter ? 'Try a different filter.' : 'Audit events will appear after analyses are created.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          <AnimatePresence>
            {entries.map((entry, idx) => {
              const config = EVENT_CONFIG[entry.event] || DEFAULT_EVENT_CONFIG;
              const EventIcon = config.icon;

              return (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  transition={{ duration: 0.2, delay: idx * 0.03 }}
                >
                  <Card className="border shadow-sm overflow-hidden">
                    <div className="flex items-center gap-3 p-3 sm:p-4">
                      {/* Event Icon */}
                      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${config.bg}`}>
                        <EventIcon className={`h-4 w-4 ${config.text}`} />
                      </div>

                      {/* Event Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge className={`${config.bg} ${config.text} border-0 text-xs font-semibold`}>
                            {entry.event}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            by {entry.user}
                          </Badge>
                        </div>
                        {entry.details && (
                          <p className="text-sm text-muted-foreground mt-1 truncate">{entry.details}</p>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div className="flex items-center gap-1 shrink-0 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{new Date(entry.timestamp).toLocaleString()}</span>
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
