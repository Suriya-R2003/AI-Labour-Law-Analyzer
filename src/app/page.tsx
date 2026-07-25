'use client';

import { useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Scale,
  FileText,
  Upload,
  AlertCircle,
  CheckCircle2,
  Shield,
  BookOpen,
  Zap,
  ArrowRight,
  FileBadge,
  Info,
  Loader2,
  ChevronDown,
  ChevronUp,
  FileSearch,
  Hash,
  Type,
  Eye,
  XCircle,
  Search,
  Download,
  Plus,
  Minus,
  RefreshCw,
  Filter,
  GitCompare,
  Brain,
  Clock,
  TrendingUp,
  AlertTriangle,
  ListChecks,
  Building2,
  Activity,
  FileOutput,
  Trash2,
  FileDown,
  History,
  FileUp,
  ClipboardList,
  LayoutDashboard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { DashboardSection } from '@/components/dashboard';
import { HistorySection } from '@/components/history-section';
import { AuditSection } from '@/components/audit-section';
import { DashboardStatistics } from '@/components/dashboard-statistics';
import {
  computeDashboardData,
  type DashboardFilter,
  type DashboardData,
} from '@/lib/dashboard-utils';

// ─── API Endpoints ──────────────────────────────────────────────────────────────────

const EXTRACT_API = '/api/extract';
const COMPARE_API = '/api/compare';
const ANALYZE_API = '/api/analyze';
const GENERATE_REPORT_API = '/api/generate-report';
const REPORTS_API = '/api/reports';
const SAVE_ANALYSIS_API = '/api/analysis/save';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface UploadedFile {
  file: File;
  name: string;
  size: number;
  uploadedAt: Date;
}

/** Matches the backend PDFExtractionResult model */
interface PDFExtractionResult {
  filename: string;
  pages: number;
  characters: number;
  text: string;
  success: boolean;
  error: string | null;
}

/** Matches the backend DocumentUploadResponse model */
interface DocumentUploadResponse {
  filename: string;
  size: number;
  saved_path: string;
  extraction: PDFExtractionResult;
}

/** Matches the backend UploadResponse model */
interface UploadResponse {
  success: boolean;
  message: string;
  old_document: DocumentUploadResponse | null;
  new_document: DocumentUploadResponse | null;
  error: string | null;
}

/** Matches the backend ComparisonSummary model */
interface ComparisonSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

/** Matches the backend ChangeEntry model */
interface ChangeEntry {
  type: string; // "Added" | "Removed" | "Modified" | "Unchanged"
  section: string;
  old_text: string;
  new_text: string;
}

/** Matches the backend CompareResponse model */
interface CompareResponse {
  success: boolean;
  summary: ComparisonSummary | null;
  changes: ChangeEntry[] | null;
  error: string | null;
}

/** AI analysis for a single change */
interface AIChangeAnalysis {
  section: string;
  explanation: string;
  impact: string;
  risk: string; // "High" | "Medium" | "Low"
  urgency: string; // "Immediate" | "Within 30 days" | "Future"
  recommended_actions: string[];
}

/** Matches the backend AnalyzeResponse model */
interface AnalyzeResponse {
  success: boolean;
  overall_summary: string | null;
  overall_risk: string | null;
  affected_departments: string[] | null;
  changes: AIChangeAnalysis[] | null;
  compliance_checklist: string[] | null;
  error: string | null;
}

/** Generated file info from report service */
interface GeneratedFile {
  format: string;
  filename: string;
  filepath: string;
  size: number;
}

/** Report generation response */
interface GenerateReportResponse {
  success: boolean;
  report_id: string;
  generated_at: string | null;
  company_name: string | null;
  files: GeneratedFile[];
  error: string | null;
}

/** Report history item */
interface ReportHistoryItem {
  filename: string;
  format: string;
  size: number;
  created_at: string;
  report_id: string;
}

// ─── Loading Step Configuration ───────────────────────────────────────────────────

const LOADING_STEPS = [
  { key: 'uploading', label: 'Uploading document...', icon: Upload },
  { key: 'validating', label: 'Validating PDF...', icon: FileSearch },
  { key: 'extracting', label: 'Extracting text...', icon: Type },
  { key: 'preparing', label: 'Preparing preview...', icon: Eye },
  { key: 'completed', label: 'Completed', icon: CheckCircle2 },
] as const;

type LoadingStepKey = (typeof LOADING_STEPS)[number]['key'];

/** AI analysis loading steps */
const AI_LOADING_STEPS = [
  { key: 'analyzing', label: 'Analyzing legal changes...', icon: Brain },
  { key: 'insights', label: 'Preparing compliance insights...', icon: Shield },
  { key: 'impact', label: 'Evaluating business impact...', icon: TrendingUp },
  { key: 'recommendations', label: 'Generating recommendations...', icon: ListChecks },
  { key: 'completed', label: 'Completed', icon: CheckCircle2 },
] as const;

type AILoadingStepKey = (typeof AI_LOADING_STEPS)[number]['key'];

/** Filter types for comparison results */
type ChangeFilter = 'all' | 'Added' | 'Removed' | 'Modified';

// ─── Constants ────────────────────────────────────────────────────────────────────

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const ACCEPTED_TYPE = 'application/pdf';
const PREVIEW_LENGTH = 1000;

const PROJECT_INFO = {
  version: '7.0',
  description:
    'Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.',
  features: [
    { icon: FileText, label: 'PDF Extraction', desc: 'Read and extract text from law PDFs' },
    { icon: GitCompare, label: 'Smart Comparison', desc: 'Detect additions, removals, modifications' },
    { icon: Brain, label: 'AI Compliance', desc: 'GLM-powered compliance analysis' },
    { icon: Shield, label: 'Risk Assessment', desc: 'Classify changes by risk and urgency' },
    { icon: Activity, label: 'Executive Dashboard', desc: 'Analytics, charts, and compliance score' },
    { icon: FileOutput, label: 'Report Generator', desc: 'PDF/DOCX compliance reports' },
    { icon: History, label: 'History & Audit', desc: 'Version tracking & audit trail' },
  ],
  techStack: ['Next.js 16', 'TypeScript', 'FastAPI', 'pdfplumber', 'GLM AI', 'Recharts', 'Prisma', 'SQLite'],
};

/** Change type badge color config */
const CHANGE_TYPE_CONFIG: Record<string, { bg: string; text: string; icon: typeof Plus }> = {
  Added: {
    bg: 'bg-emerald-100 dark:bg-emerald-900/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    icon: Plus,
  },
  Removed: {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    icon: Minus,
  },
  Modified: {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    text: 'text-amber-700 dark:text-amber-300',
    icon: RefreshCw,
  },
  Unchanged: {
    bg: 'bg-gray-100 dark:bg-gray-800/40',
    text: 'text-gray-600 dark:text-gray-400',
    icon: CheckCircle2,
  },
};

/** Risk level badge color config */
const RISK_CONFIG: Record<string, { bg: string; text: string; border: string; icon: typeof AlertTriangle }> = {
  High: {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    border: 'border-red-200 dark:border-red-800',
    icon: AlertTriangle,
  },
  Medium: {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
    icon: TrendingUp,
  },
  Low: {
    bg: 'bg-emerald-100 dark:bg-emerald-900/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2,
  },
};

/** Urgency badge config */
const URGENCY_CONFIG: Record<string, { bg: string; text: string; icon: typeof Clock }> = {
  Immediate: {
    bg: 'bg-red-100 dark:bg-red-900/40',
    text: 'text-red-700 dark:text-red-300',
    icon: Clock,
  },
  'Within 30 days': {
    bg: 'bg-amber-100 dark:bg-amber-900/40',
    text: 'text-amber-700 dark:text-amber-300',
    icon: Clock,
  },
  Future: {
    bg: 'bg-gray-100 dark:bg-gray-800/40',
    text: 'text-gray-600 dark:text-gray-400',
    icon: Clock,
  },
};

// ─── Helpers ───────────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Simulates advancing through loading steps with realistic timing */
function createLoadingSequence(
  onStepChange: (step: LoadingStepKey) => void
): { start: () => void; cancel: () => void } {
  let cancelled = false;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const start = () => {
    const stepDurations: [LoadingStepKey, number][] = [
      ['uploading', 800],
      ['validating', 600],
      ['extracting', 1200],
      ['preparing', 500],
      ['completed', 0],
    ];

    let delay = 0;
    for (const [step, duration] of stepDurations) {
      delay += duration;
      const timer = setTimeout(() => {
        if (!cancelled) onStepChange(step);
      }, delay);
      timers.push(timer);
    }
  };

  const cancel = () => {
    cancelled = true;
    timers.forEach(clearTimeout);
  };

  return { start, cancel };
}

/** Simulates advancing through AI analysis loading steps */
function createAILoadingSequence(
  onStepChange: (step: AILoadingStepKey) => void
): { start: () => void; cancel: () => void } {
  let cancelled = false;
  const timers: ReturnType<typeof setTimeout>[] = [];

  const start = () => {
    const stepDurations: [AILoadingStepKey, number][] = [
      ['analyzing', 2000],
      ['insights', 3000],
      ['impact', 2000],
      ['recommendations', 2000],
      ['completed', 0],
    ];

    let delay = 0;
    for (const [step, duration] of stepDurations) {
      delay += duration;
      const timer = setTimeout(() => {
        if (!cancelled) onStepChange(step);
      }, delay);
      timers.push(timer);
    }
  };

  const cancel = () => {
    cancelled = true;
    timers.forEach(clearTimeout);
  };

  return { start, cancel };
}

// ─── Sub-Components ────────────────────────────────────────────────────────────────

/** Single PDF upload drop-zone card */
function UploadZone({
  label,
  uploadedFile,
  onFileSelected,
  onClear,
  disabled,
}: {
  label: string;
  uploadedFile: UploadedFile | null;
  onFileSelected: (file: File) => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (disabled) return;
      const file = e.dataTransfer.files[0];
      if (file) onFileSelected(file);
    },
    [onFileSelected, disabled]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (!disabled) setIsDragOver(true);
    },
    [disabled]
  );

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  return (
    <Card
      className={`relative cursor-pointer border-2 border-dashed transition-all duration-300 hover:shadow-lg ${
        disabled ? 'opacity-60 pointer-events-none' : ''
      } ${
        uploadedFile
          ? 'border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20'
          : isDragOver
            ? 'border-teal-400 bg-teal-50/50 dark:bg-teal-950/20'
            : 'border-muted-foreground/25 hover:border-teal-400/60'
      }`}
      onClick={handleClick}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf"
        onChange={handleChange}
        className="hidden"
        aria-label={`Upload ${label}`}
        disabled={disabled}
      />

      <CardContent className="flex flex-col items-center justify-center gap-3 p-8 min-h-[220px]">
        <AnimatePresence mode="wait">
          {uploadedFile ? (
            <motion.div
              key="uploaded"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="flex flex-col items-center gap-3 text-center"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                  File Uploaded
                </p>
                <p className="mt-1 text-sm text-muted-foreground max-w-[200px] truncate">
                  {uploadedFile.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(uploadedFile.size)}
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="mt-1 text-destructive hover:text-destructive"
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!disabled) onClear();
                }}
              >
                Remove
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="flex flex-col items-center gap-3 text-center"
            >
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors ${
                  isDragOver
                    ? 'bg-teal-100 dark:bg-teal-900/40'
                    : 'bg-muted'
                }`}
              >
                <Upload
                  className={`h-7 w-7 transition-colors ${
                    isDragOver
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-muted-foreground'
                  }`}
                />
              </div>
              <div>
                <p className="font-semibold">{label}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Drag & drop or click to upload
                </p>
                <p className="text-xs text-muted-foreground">PDF files only (max 50 MB)</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </CardContent>
    </Card>
  );
}

/** Loading progress indicator with step-by-step status */
function LoadingIndicator({ currentStep }: { currentStep: LoadingStepKey }) {
  const currentIndex = LOADING_STEPS.findIndex((s) => s.key === currentStep);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="rounded-xl border bg-card p-6 shadow-sm"
    >
      <div className="flex items-center gap-3 mb-5">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
        <h3 className="font-semibold text-lg">Processing Documents</h3>
      </div>

      <div className="space-y-3">
        {LOADING_STEPS.map((step, index) => {
          const isCompleted = index < currentIndex;
          const isCurrent = index === currentIndex;
          const isPending = index > currentIndex;
          const isLastStep = step.key === 'completed';
          const StepIcon = step.icon;

          return (
            <div
              key={step.key}
              className={`flex items-center gap-3 transition-all duration-300 ${
                isPending ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {/* Step indicator circle */}
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  isCompleted
                    ? 'bg-emerald-100 dark:bg-emerald-900/40'
                    : isCurrent
                      ? 'bg-teal-100 dark:bg-teal-900/40'
                      : 'bg-muted'
                }`}
              >
                {isCompleted ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : isCurrent && isLastStep ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : isCurrent ? (
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
                ) : (
                  <StepIcon className="h-3.5 w-3.5 text-muted-foreground" />
                )}
              </div>

              {/* Step label */}
              <span
                className={`text-sm ${
                  isCurrent
                    ? 'font-semibold text-foreground'
                    : isCompleted
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-muted-foreground'
                }`}
              >
                {step.label}
              </span>

              {/* Connecting line (except last) */}
              {index < LOADING_STEPS.length - 1 && (
                <div className="flex-1" />
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

/** Expandable card showing extraction results for one document */
function ExtractionResultCard({
  title,
  doc,
  defaultOpen = true,
}: {
  title: string;
  doc: DocumentUploadResponse;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const extraction = doc.extraction;
  const isSuccessful = extraction.success;
  const previewText = extraction.text
    ? extraction.text.length > PREVIEW_LENGTH
      ? extraction.text.slice(0, PREVIEW_LENGTH) + '...'
      : extraction.text
    : '';

  return (
    <Card className="border shadow-sm overflow-hidden">
      {/* Header — always visible, clickable to toggle */}
      <div
        className="flex items-center justify-between p-4 sm:p-6 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${
              isSuccessful
                ? 'bg-emerald-100 dark:bg-emerald-900/40'
                : 'bg-destructive/10'
            }`}
          >
            {isSuccessful ? (
              <FileText className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive" />
            )}
          </div>
          <div>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-sm text-muted-foreground truncate max-w-[250px] sm:max-w-md">
              {doc.filename}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge
            variant={isSuccessful ? 'default' : 'destructive'}
            className={
              isSuccessful
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 hover:bg-emerald-100'
                : ''
            }
          >
            {isSuccessful ? 'Extracted' : 'Failed'}
          </Badge>
          {isOpen ? (
            <ChevronUp className="h-5 w-5 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Expandable content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="px-4 sm:px-6 pb-4 sm:pb-6">
              <Separator className="mb-4" />

              {isSuccessful ? (
                <>
                  {/* Stats row */}
                  <div className="grid grid-cols-3 gap-4 mb-4">
                    <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                      <FileText className="h-4 w-4 text-teal-600 dark:text-teal-400 mb-1" />
                      <span className="text-2xl font-bold">{extraction.pages}</span>
                      <span className="text-xs text-muted-foreground">Pages</span>
                    </div>
                    <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                      <Hash className="h-4 w-4 text-teal-600 dark:text-teal-400 mb-1" />
                      <span className="text-2xl font-bold">
                        {extraction.characters.toLocaleString()}
                      </span>
                      <span className="text-xs text-muted-foreground">Characters</span>
                    </div>
                    <div className="flex flex-col items-center p-3 rounded-lg bg-muted/50">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mb-1" />
                      <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        OK
                      </span>
                      <span className="text-xs text-muted-foreground">Status</span>
                    </div>
                  </div>

                  {/* Text preview */}
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Eye className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-muted-foreground">
                        Text Preview
                      </span>
                      <Badge variant="outline" className="text-xs">
                        First {PREVIEW_LENGTH.toLocaleString()} characters
                      </Badge>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-4 max-h-64 overflow-y-auto">
                      <pre className="text-sm whitespace-pre-wrap font-mono leading-relaxed text-foreground">
                        {previewText}
                      </pre>
                    </div>
                  </div>
                </>
              ) : (
                /* Error state */
                <div className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/5 p-4">
                  <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-destructive">Extraction Failed</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {extraction.error || 'An unknown error occurred during text extraction.'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/** Sidebar showing project information */
function Sidebar() {
  return (
    <aside className="hidden lg:flex flex-col w-72 border-r bg-muted/30 p-6 gap-6">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-600 text-white">
          <Scale className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-bold text-sm leading-tight">Labour Law</h2>
          <p className="text-xs text-muted-foreground">Change Analyzer</p>
        </div>
      </div>

      <Separator />

      {/* Description */}
      <p className="text-sm text-muted-foreground leading-relaxed">
        {PROJECT_INFO.description}
      </p>

      <Separator />

      {/* Features */}
      <div className="flex flex-col gap-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Key Features
        </h3>
        {PROJECT_INFO.features.map((feat) => (
          <div key={feat.label} className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-teal-100 dark:bg-teal-900/30">
              <feat.icon className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
            <div>
              <p className="text-sm font-medium">{feat.label}</p>
              <p className="text-xs text-muted-foreground">{feat.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <Separator />

      {/* Tech Stack */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Tech Stack
        </h3>
        <div className="flex flex-wrap gap-2">
          {PROJECT_INFO.techStack.map((tech) => (
            <Badge key={tech} variant="secondary" className="text-xs">
              {tech}
            </Badge>
          ))}
        </div>
      </div>

      {/* Spacer pushes version to bottom */}
      <div className="mt-auto">
        <Separator className="mb-4" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileBadge className="h-3.5 w-3.5" />
          <span>Version {PROJECT_INFO.version}</span>
        </div>
      </div>
    </aside>
  );
}

// ─── Comparison Sub-Components ────────────────────────────────────────────────────

/** Summary stat card for a single change type */
function SummaryStatCard({
  count,
  label,
  config,
}: {
  count: number;
  label: string;
  config: (typeof CHANGE_TYPE_CONFIG)[string];
}) {
  const Icon = config.icon;
  return (
    <div className={`flex flex-col items-center p-4 rounded-lg ${config.bg}`}>
      <Icon className={`h-5 w-5 ${config.text} mb-1`} />
      <span className={`text-2xl font-bold ${config.text}`}>{count}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

/** Single expandable change card showing old vs new text */
function ChangeCard({ change, defaultOpen = false }: { change: ChangeEntry; defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const config = CHANGE_TYPE_CONFIG[change.type] || CHANGE_TYPE_CONFIG.Unchanged;
  const TypeIcon = config.icon;

  return (
    <Card className="border shadow-sm overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${config.bg}`}>
            <TypeIcon className={`h-4 w-4 ${config.text}`} />
          </div>
          <div className="min-w-0">
            <p className="font-medium truncate">{change.section}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-2">
          <Badge className={`${config.bg} ${config.text} hover:${config.bg} border-0 text-xs font-semibold`}>
            {change.type}
          </Badge>
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </div>

      {/* Expandable content */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <div className="px-4 pb-4">
              <Separator className="mb-4" />

              {/* Old text (not shown for Added) */}
              {change.type !== 'Added' && (
                <div className="mb-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 border-0 text-xs">
                      Old Text
                    </Badge>
                  </div>
                  <div className="rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20 p-3 max-h-48 overflow-y-auto">
                    <pre className="text-sm whitespace-pre-wrap font-mono leading-relaxed text-foreground">
                      {change.old_text || '(empty)'}
                    </pre>
                  </div>
                </div>
              )}

              {/* New text (not shown for Removed) */}
              {change.type !== 'Removed' && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 border-0 text-xs">
                      New Text
                    </Badge>
                  </div>
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 max-h-48 overflow-y-auto">
                    <pre className="text-sm whitespace-pre-wrap font-mono leading-relaxed text-foreground">
                      {change.new_text || '(empty)'}
                    </pre>
                  </div>
                </div>
              )}

              {/* Unchanged — just show the text */}
              {change.type === 'Unchanged' && change.old_text === change.new_text && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge className="bg-gray-100 text-gray-600 dark:bg-gray-800/40 dark:text-gray-400 border-0 text-xs">
                      Text
                    </Badge>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-3 max-h-48 overflow-y-auto">
                    <pre className="text-sm whitespace-pre-wrap font-mono leading-relaxed text-foreground">
                      {change.new_text || '(empty)'}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const [oldFile, setOldFile] = useState<UploadedFile | null>(null);
  const [newFile, setNewFile] = useState<UploadedFile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Loading & extraction results state
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState<LoadingStepKey>('uploading');
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);

  // Comparison state
  const [isComparing, setIsComparing] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareResponse | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  // AI analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiLoadingStep, setAILoadingStep] = useState<AILoadingStepKey>('analyzing');
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResponse | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ChangeFilter>('all');

  // Dashboard filter state (interactive filtering from dashboard clicks)
  const [dashboardFilter, setDashboardFilter] = useState<DashboardFilter>({ type: 'none', value: '' });

  // Phase 7: Active tab state (Analyzer / History / Audit)
  const [activeTab, setActiveTab] = useState<'analyzer' | 'history' | 'audit'>('analyzer');

  // Report generation state
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportCompanyName, setReportCompanyName] = useState('Organization');
  const [reportFormat, setReportFormat] = useState<'pdf' | 'docx' | 'both'>('both');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Compute dashboard data from comparison + AI analysis
  const dashboardData = useMemo<DashboardData | null>(
    () => computeDashboardData(compareResult, analyzeResult),
    [compareResult, analyzeResult]
  );

  const bothUploaded = !!(oldFile && newFile);

  /** Validate and set an uploaded file */
  const handleFileUpload = useCallback(
    (slot: 'old' | 'new') => (file: File) => {
      setErrorMsg(null);
      // Clear previous results when files change
      setUploadResult(null);
      setCompareResult(null);
      setCompareError(null);
      setAnalyzeResult(null);
      setAnalyzeError(null);
      setDashboardFilter({ type: 'none', value: '' });

      // Validate type
      if (file.type !== ACCEPTED_TYPE && !file.name.toLowerCase().endsWith('.pdf')) {
        setErrorMsg('Only PDF files are accepted. Please upload a valid PDF document.');
        return;
      }

      // Validate size
      if (file.size > MAX_FILE_SIZE) {
        setErrorMsg(`File size exceeds the 50 MB limit. Your file is ${formatFileSize(file.size)}.`);
        return;
      }

      const uploaded: UploadedFile = {
        file,
        name: file.name,
        size: file.size,
        uploadedAt: new Date(),
      };

      if (slot === 'old') setOldFile(uploaded);
      else setNewFile(uploaded);
    },
    []
  );

  /** Run comparison after successful extraction */
  const handleCompare = useCallback(async (oldText: string, newText: string) => {
    setIsComparing(true);
    setCompareError(null);

    try {
      const response = await fetch(COMPARE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ old_text: oldText, new_text: newText }),
      });

      const data: CompareResponse = await response.json();

      if (!response.ok) {
        setCompareError(data.error || `Server error: ${response.status}`);
        return;
      }

      if (data.success) {
        setCompareResult(data);
        // Auto-trigger AI analysis after comparison succeeds
        if (data.changes && data.changes.length > 0) {
          // Don't await — let it run in the background
          handleAIAnalysis(data);
        }
      } else {
        setCompareError(data.error || 'Comparison completed with errors.');
        if (data.summary || data.changes) {
          setCompareResult(data);
        }
      }
    } catch (err) {
      setCompareError(
        `Failed to compare documents. Error: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setIsComparing(false);
    }
  }, []);

  /** Run AI compliance analysis after comparison succeeds */
  const handleAIAnalysis = useCallback(async (comparisonData: CompareResponse) => {
    if (!comparisonData.changes || comparisonData.changes.length === 0) return;

    setIsAnalyzing(true);
    setAnalyzeError(null);
    setAILoadingStep('analyzing');

    const aiLoader = createAILoadingSequence(setAILoadingStep);
    aiLoader.start();

    try {
      const response = await fetch(ANALYZE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          summary: comparisonData.summary,
          changes: comparisonData.changes,
        }),
      });

      const data: AnalyzeResponse = await response.json();

      if (!response.ok) {
        setAnalyzeError(data.error || `AI analysis failed: ${response.status}`);
        aiLoader.cancel();
        setIsAnalyzing(false);
        return;
      }

      if (data.success) {
        // Wait for the loading animation to finish
        await new Promise((resolve) => setTimeout(resolve, 1000));
        setAnalyzeResult(data);
        loadReportHistory();

        // Phase 7: Auto-save analysis to database for history tracking
        try {
          const dashboardData = computeDashboardData(compareResult, data);
          await fetch(SAVE_ANALYSIS_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              companyName: reportCompanyName,
              oldDocumentName: uploadResult?.old_document?.filename || oldFile?.name || 'Unknown',
              newDocumentName: uploadResult?.new_document?.filename || newFile?.name || 'Unknown',
              oldDocumentPages: uploadResult?.old_document?.extraction?.pages || 0,
              newDocumentPages: uploadResult?.new_document?.extraction?.pages || 0,
              comparisonSummary: compareResult?.summary || null,
              aiSummary: data.overall_summary || '',
              complianceScore: dashboardData?.complianceScore?.score || 0,
              overallRisk: data.overall_risk || 'Medium',
              affectedDepartments: data.affected_departments || [],
              checklist: data.compliance_checklist || [],
              dashboardMetrics: dashboardData || {},
              documents: uploadResult ? [
                {
                  label: 'old',
                  originalName: uploadResult.old_document?.filename || oldFile?.name || '',
                  filePath: uploadResult.old_document?.saved_path || '',
                  fileSize: uploadResult.old_document?.size || 0,
                  pageCount: uploadResult.old_document?.extraction?.pages || 0,
                },
                {
                  label: 'new',
                  originalName: uploadResult.new_document?.filename || newFile?.name || '',
                  filePath: uploadResult.new_document?.saved_path || '',
                  fileSize: uploadResult.new_document?.size || 0,
                  pageCount: uploadResult.new_document?.extraction?.pages || 0,
                },
              ] : [],
            }),
          });
        } catch (saveErr) {
          console.error('Failed to auto-save analysis:', saveErr);
          // Non-critical — analysis still works even if save fails
        }
      } else {
        setAnalyzeError(data.error || 'AI analysis completed with errors.');
        if (data.overall_summary || data.changes) {
          setAnalyzeResult(data);
        }
      }
    } catch (err) {
      setAnalyzeError(
        `AI analysis unavailable. ${err instanceof Error ? err.message : 'Unknown error'}. Document comparison is still available.`
      );
    } finally {
      aiLoader.cancel();
      setIsAnalyzing(false);
    }
  }, []);

  /** Send both PDFs to the backend for extraction, then auto-compare */
  const handleAnalyze = useCallback(async () => {
    if (!oldFile || !newFile) return;

    setErrorMsg(null);
    setUploadResult(null);
    setCompareResult(null);
    setCompareError(null);
    setAnalyzeResult(null);
    setAnalyzeError(null);
    setIsLoading(true);

    // Start the loading step animation
    const loader = createLoadingSequence(setLoadingStep);
    loader.start();

    try {
      // Build multipart form data
      const formData = new FormData();
      formData.append('old_document', oldFile.file, oldFile.name);
      formData.append('new_document', newFile.file, newFile.name);

      // Call the Next.js API proxy which forwards to the FastAPI backend
      const response = await fetch(EXTRACT_API, {
        method: 'POST',
        body: formData,
      });

      const data: UploadResponse = await response.json();

      if (!response.ok) {
        setErrorMsg(
          data.error || `Server error: ${response.status} ${response.statusText}`
        );
        loader.cancel();
        setLoadingStep('uploading');
        setIsLoading(false);
        return;
      }

      // Wait briefly for the loading animation to complete its final step
      await new Promise((resolve) => setTimeout(resolve, 800));

      // Set extraction result
      if (data.success) {
        setUploadResult(data);

        // Auto-trigger comparison if both extractions succeeded
        const oldText = data.old_document?.extraction?.text || '';
        const newText = data.new_document?.extraction?.text || '';
        if (oldText && newText) {
          // Run comparison after extraction
          setIsLoading(false);
          loader.cancel();
          await handleCompare(oldText, newText);
          return;
        }
      } else {
        setErrorMsg(data.error || 'Upload completed with errors.');
        if (data.old_document || data.new_document) {
          setUploadResult(data);
        }
      }
    } catch (err) {
      setErrorMsg(
        `Failed to connect to the backend server. Please ensure the service is running. Error: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
      loader.cancel();
      setLoadingStep('uploading');
    } finally {
      loader.cancel();
      setIsLoading(false);
    }
  }, [oldFile, newFile, handleCompare]);

  /** Reset everything for a new analysis */
  const handleReset = useCallback(() => {
    setOldFile(null);
    setNewFile(null);
    setUploadResult(null);
    setCompareResult(null);
    setCompareError(null);
    setAnalyzeResult(null);
    setAnalyzeError(null);
    setSearchQuery('');
    setActiveFilter('all');
    setDashboardFilter({ type: 'none', value: '' });
    setErrorMsg(null);
    setLoadingStep('uploading');
    setReportError(null);
    setIsGeneratingReport(false);
    setReportHistory([]);
  }, []);

  /** Download comparison JSON */
  const handleExportJSON = useCallback(() => {
    if (!compareResult) return;

    const exportData = {
      summary: compareResult.summary,
      changes: compareResult.changes,
      exportedAt: new Date().toISOString(),
      version: PROJECT_INFO.version,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `comparison-results-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [compareResult]);

  /** Export dashboard data as JSON */
  const handleExportDashboard = useCallback(() => {
    if (!dashboardData) return;

    const exportData = {
      dashboard: dashboardData,
      comparison: compareResult
        ? { summary: compareResult.summary, changes: compareResult.changes }
        : null,
      aiAnalysis: analyzeResult
        ? {
            overall_summary: analyzeResult.overall_summary,
            overall_risk: analyzeResult.overall_risk,
            affected_departments: analyzeResult.affected_departments,
            changes: analyzeResult.changes,
            compliance_checklist: analyzeResult.compliance_checklist,
          }
        : null,
      exportedAt: new Date().toISOString(),
      version: PROJECT_INFO.version,
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard-analytics-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [dashboardData, compareResult, analyzeResult]);

  /** Generate compliance report */
  const handleGenerateReport = useCallback(async () => {
    if (!compareResult || !analyzeResult) return;

    setIsGeneratingReport(true);
    setReportError(null);

    try {
      const response = await fetch(GENERATE_REPORT_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: reportCompanyName,
          format: reportFormat,
          compare_data: {
            summary: compareResult.summary,
            changes: compareResult.changes,
          },
          analyze_data: {
            overall_summary: analyzeResult.overall_summary,
            overall_risk: analyzeResult.overall_risk,
            affected_departments: analyzeResult.affected_departments,
            changes: analyzeResult.changes,
            compliance_checklist: analyzeResult.compliance_checklist,
          },
        }),
      });

      const data: GenerateReportResponse = await response.json();

      if (!response.ok || !data.success) {
        setReportError(data.error || 'Report generation failed.');
        return;
      }

      // Auto-download generated files
      if (data.files && data.files.length > 0) {
        for (const file of data.files) {
          try {
            const downloadUrl = `${REPORTS_API}?download=${encodeURIComponent(file.filename)}`;
            const downloadResponse = await fetch(downloadUrl);
            if (downloadResponse.ok) {
              const blob = await downloadResponse.blob();
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = file.filename;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }
          } catch (dlErr) {
            console.error('Download error:', dlErr);
          }
        }
      }

      // Refresh report history
      loadReportHistory();
    } catch (err) {
      setReportError(
        `Report generation failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setIsGeneratingReport(false);
    }
  }, [compareResult, analyzeResult, reportCompanyName, reportFormat]);

  /** Load report history */
  const loadReportHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const response = await fetch(REPORTS_API);
      const data = await response.json();
      if (data.success) {
        setReportHistory(data.reports || []);
      }
    } catch (err) {
      console.error('Failed to load report history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  /** Delete a report */
  const handleDeleteReport = useCallback(async (filename: string) => {
    try {
      const response = await fetch(`${REPORTS_API}?filename=${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        setReportHistory((prev) => prev.filter((r) => r.filename !== filename));
      }
    } catch (err) {
      console.error('Failed to delete report:', err);
    }
  }, []);

  /** Download a report */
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

  // Determine if we have results to show
  const hasResults = uploadResult !== null;
  const hasOldResult = uploadResult?.old_document !== null;
  const hasNewResult = uploadResult?.new_document !== null;
  const hasComparison = compareResult !== null;
  const hasAIAnalysis = analyzeResult !== null;

  // Filter and search the comparison changes
  const filteredChanges = useMemo(() => {
    if (!compareResult?.changes) return [];

    let changes = compareResult.changes;

    // Apply type filter (from the filter buttons)
    if (activeFilter !== 'all') {
      changes = changes.filter((c) => c.type === activeFilter);
    }

    // Apply dashboard interactive filter
    if (dashboardFilter.type !== 'none' && dashboardFilter.value) {
      const aiChangesBySection = new Map<string, AIChangeAnalysis>();
      if (analyzeResult?.changes) {
        for (const ac of analyzeResult.changes) {
          aiChangesBySection.set(ac.section, ac);
        }
      }

      switch (dashboardFilter.type) {
        case 'risk': {
          // Filter changes whose AI analysis has the selected risk level
          const matchingSections = new Set<string>();
          for (const ac of analyzeResult?.changes || []) {
            if (ac.risk === dashboardFilter.value) matchingSections.add(ac.section);
          }
          changes = changes.filter((c) => matchingSections.has(c.section));
          break;
        }
        case 'department': {
          // Filter changes whose AI analysis mentions the selected department
          const matchingSections = new Set<string>();
          for (const ac of analyzeResult?.changes || []) {
            if (ac.impact.toLowerCase().includes(dashboardFilter.value.toLowerCase())) {
              matchingSections.add(ac.section);
            }
          }
          changes = changes.filter((c) => matchingSections.has(c.section));
          break;
        }
        case 'changeType': {
          if (dashboardFilter.value === 'all') {
            // Show only changed (non-unchanged) sections
            changes = changes.filter((c) => c.type !== 'Unchanged');
          } else {
            changes = changes.filter((c) => c.type === dashboardFilter.value);
          }
          break;
        }
        case 'urgency': {
          const matchingSections = new Set<string>();
          for (const ac of analyzeResult?.changes || []) {
            if (ac.urgency === dashboardFilter.value) matchingSections.add(ac.section);
          }
          changes = changes.filter((c) => matchingSections.has(c.section));
          break;
        }
        case 'category': {
          // Use the same category classification logic
          changes = changes.filter((c) => {
            const combined = `${c.section} ${c.old_text} ${c.new_text}`.toLowerCase();
            const categoryKeywords: Record<string, string[]> = {
              Compensation: ['wage', 'salary', 'pay', 'compensation', 'remuneration', 'bonus', 'overtime pay', 'da', 'dearness allowance', 'hra', 'pf', 'provident fund', 'esi', 'gratuity', 'minimum wage'],
              'Working Hours': ['working hours', 'work hours', 'overtime', 'shift', 'hours of work', 'daily hours', 'weekly hours', 'rest period', 'break'],
              'Leave Policies': ['leave', 'casual leave', 'sick leave', 'annual leave', 'maternity', 'paternity', 'earned leave', 'holiday', 'vacation', 'absence'],
              Benefits: ['benefit', 'allowance', 'medical', 'insurance', 'welfare', 'transport', 'housing', 'education', 'training allowance'],
              Safety: ['safety', 'health', 'hazard', 'accident', 'injury', 'occupational', 'protective', 'emergency', 'first aid', 'ppe'],
              Contracts: ['contract', 'agreement', 'employment', 'appointment', 'termination', 'notice', 'separation', 'retrenchment', 'dismissal', 'probation'],
              Compliance: ['compliance', 'regulation', 'filing', 'return', 'record', 'register', 'inspection', 'penalty', 'fine', 'violation', 'audit'],
            };
            const keywords = categoryKeywords[dashboardFilter.value];
            if (!keywords) return true;
            return keywords.some((kw) => combined.includes(kw));
          });
          break;
        }
      }
    }

    // Apply search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      changes = changes.filter(
        (c) =>
          c.section.toLowerCase().includes(query) ||
          c.old_text.toLowerCase().includes(query) ||
          c.new_text.toLowerCase().includes(query)
      );
    }

    return changes;
  }, [compareResult, activeFilter, searchQuery, dashboardFilter, analyzeResult]);

  // Filter button options
  const filterOptions: { key: ChangeFilter; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: compareResult?.changes?.length || 0 },
    { key: 'Added', label: 'Added', count: compareResult?.summary?.added || 0 },
    { key: 'Removed', label: 'Removed', count: compareResult?.summary?.removed || 0 },
    { key: 'Modified', label: 'Modified', count: compareResult?.summary?.modified || 0 },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex flex-1">
        {/* Sidebar — desktop only */}
        <Sidebar />

        {/* Main content area */}
        <main className="flex-1 flex flex-col">
          {/* ── Phase 7: Tab Navigation ───────────────────────────────── */}
          <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b px-6 sm:px-12 py-3">
            <div className="flex items-center gap-2">
              <Button
                variant={activeTab === 'analyzer' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('analyzer')}
                className={activeTab === 'analyzer' ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
              >
                <Scale className="h-4 w-4 mr-1" />
                Analyzer
              </Button>
              <Button
                variant={activeTab === 'history' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('history')}
                className={activeTab === 'history' ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
              >
                <History className="h-4 w-4 mr-1" />
                History
              </Button>
              <Button
                variant={activeTab === 'audit' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setActiveTab('audit')}
                className={activeTab === 'audit' ? 'bg-teal-600 hover:bg-teal-700 text-white' : ''}
              >
                <ClipboardList className="h-4 w-4 mr-1" />
                Audit Trail
              </Button>
            </div>
          </div>

          {/* ── History Tab Content ────────────────────────────────────── */}
          {activeTab === 'history' && (
            <section className="px-6 sm:px-12 py-8">
              <HistorySection onError={(msg) => setErrorMsg(msg)} />
            </section>
          )}

          {/* ── Audit Tab Content ────────────────────────────────────── */}
          {activeTab === 'audit' && (
            <section className="px-6 sm:px-12 py-8">
              <AuditSection onError={(msg) => setErrorMsg(msg)} />
            </section>
          )}

          {/* ── Analyzer Tab Content (existing functionality) ────────── */}
          {activeTab === 'analyzer' && (
          <>
          {/* ── Hero Section ────────────────────────────────────────────── */}
          <section className="relative overflow-hidden">
            {/* Background gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-teal-600/10 via-transparent to-amber-500/10 pointer-events-none" />

            {/* Hero illustration */}
            <div className="relative w-full h-48 sm:h-56 md:h-64 overflow-hidden">
              <img
                src="/hero-illustration.png"
                alt="AI Labour Law Change Analyzer illustration"
                className="w-full h-full object-cover opacity-30"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            </div>

            {/* Hero text overlaid */}
            <div className="relative -mt-20 sm:-mt-28 px-6 sm:px-12 pb-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="max-w-2xl"
              >
                <Badge variant="secondary" className="mb-4">
                  <Zap className="mr-1 h-3 w-3" />
                  AI-Powered Analysis
                </Badge>
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground">
                  AI Labour Law
                  <br />
                  <span className="text-teal-600 dark:text-teal-400">Change Analyzer</span>
                </h1>
                <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                  Automatically compare labour law documents, detect amendments, and generate
                  compliance summaries using AI.
                </p>
              </motion.div>
            </div>
          </section>

          {/* ── Upload Section ──────────────────────────────────────────── */}
          <section className="px-6 sm:px-12 py-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="flex items-center gap-2 mb-6">
                <BookOpen className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h2 className="text-xl font-semibold">Upload Documents</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <UploadZone
                  label="Upload Old Labour Law"
                  uploadedFile={oldFile}
                  onFileSelected={handleFileUpload('old')}
                  onClear={() => {
                    setOldFile(null);
                    setUploadResult(null);
                    setCompareResult(null);
                  }}
                  disabled={isLoading || isComparing || isAnalyzing}
                />
                <UploadZone
                  label="Upload New Labour Law"
                  uploadedFile={newFile}
                  onFileSelected={handleFileUpload('new')}
                  onClear={() => {
                    setNewFile(null);
                    setUploadResult(null);
                    setCompareResult(null);
                  }}
                  disabled={isLoading || isComparing || isAnalyzing}
                />
              </div>

              {/* Error message */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {errorMsg}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Upload status hint */}
              {!hasResults && !isLoading && (
                <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <Info className="h-4 w-4" />
                  <span>
                    {bothUploaded
                      ? 'Both documents uploaded — ready to analyze!'
                      : 'Upload both the old and new labour law PDFs to enable analysis.'}
                  </span>
                </div>
              )}
            </motion.div>
          </section>

          {/* ── Analyze Button ──────────────────────────────────────────── */}
          <section className="px-6 sm:px-12 py-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.4 }}
              className="flex flex-col sm:flex-row items-center gap-4"
            >
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div>
                      <Button
                        size="lg"
                        disabled={!bothUploaded || isLoading || isComparing}
                        onClick={handleAnalyze}
                        className="gap-2 px-8 text-base font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                      >
                        {isLoading || isComparing ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            {isLoading ? 'Extracting...' : 'Comparing...'}
                          </>
                        ) : (
                          <>
                            <Scale className="h-5 w-5" />
                            Analyze Changes
                            <ArrowRight className="h-4 w-4" />
                          </>
                        )}
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isLoading || isComparing
                      ? 'Processing your documents...'
                      : bothUploaded
                        ? 'Click to extract and compare documents'
                        : 'Upload both PDF documents to enable analysis'}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {(hasResults || hasComparison) && (
                <Button
                  variant="outline"
                  size="lg"
                  onClick={handleReset}
                  className="gap-2"
                >
                  <Upload className="h-4 w-4" />
                  New Analysis
                </Button>
              )}

              {!bothUploaded && !isLoading && !hasResults && (
                <p className="text-sm text-muted-foreground">
                  Upload both documents to enable the Analyze button.
                </p>
              )}
            </motion.div>
          </section>

          {/* ── Loading Indicator ───────────────────────────────────────── */}
          <AnimatePresence>
            {isLoading && (
              <section className="px-6 sm:px-12 py-4">
                <LoadingIndicator currentStep={loadingStep} />
              </section>
            )}
          </AnimatePresence>

          {/* ── Comparison Loading Indicator ─────────────────────────────── */}
          <AnimatePresence>
            {isComparing && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="px-6 sm:px-12 py-4"
              >
                <div className="rounded-xl border bg-card p-6 shadow-sm">
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
                    <div>
                      <h3 className="font-semibold">Comparing Documents</h3>
                      <p className="text-sm text-muted-foreground">
                        Detecting additions, removals, and modifications between documents...
                      </p>
                    </div>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Extraction Results ──────────────────────────────────────── */}
          <AnimatePresence>
            {hasResults && !isLoading && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
                className="px-6 sm:px-12 py-4"
              >
                <div className="flex items-center gap-2 mb-6">
                  <FileSearch className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  <h2 className="text-xl font-semibold">Extraction Results</h2>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Old document results */}
                  {hasOldResult && uploadResult.old_document && (
                    <ExtractionResultCard
                      title="Old Labour Law"
                      doc={uploadResult.old_document}
                      defaultOpen={!hasComparison}
                    />
                  )}

                  {/* New document results */}
                  {hasNewResult && uploadResult.new_document && (
                    <ExtractionResultCard
                      title="New Labour Law"
                      doc={uploadResult.new_document}
                      defaultOpen={!hasComparison}
                    />
                  )}
                </div>

                {/* Extraction success message */}
                {uploadResult.success && !hasComparison && !isComparing && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="mt-6 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30 px-4 py-3"
                  >
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <div>
                      <p className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Text Extraction Complete
                      </p>
                      <p className="text-sm text-emerald-600 dark:text-emerald-400">
                        Both documents have been successfully processed. Comparison and AI analysis are running...
                      </p>
                    </div>
                  </motion.div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Comparison Error ─────────────────────────────────────────── */}
          <AnimatePresence>
            {compareError && !isComparing && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="px-6 sm:px-12 py-4"
              >
                <div className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/5 p-4">
                  <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-destructive">Comparison Failed</p>
                    <p className="text-sm text-muted-foreground mt-1">{compareError}</p>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Comparison Results ───────────────────────────────────────── */}
          <AnimatePresence>
            {hasComparison && !isComparing && compareResult?.summary && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
                className="px-6 sm:px-12 py-6"
              >
                {/* Section header */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <GitCompare className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    <h2 className="text-xl font-semibold">Comparison Results</h2>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportJSON}
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export JSON
                  </Button>
                </div>

                {/* Summary stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                  <SummaryStatCard
                    count={compareResult.summary.added}
                    label="Added Sections"
                    config={CHANGE_TYPE_CONFIG.Added}
                  />
                  <SummaryStatCard
                    count={compareResult.summary.removed}
                    label="Removed Sections"
                    config={CHANGE_TYPE_CONFIG.Removed}
                  />
                  <SummaryStatCard
                    count={compareResult.summary.modified}
                    label="Modified Sections"
                    config={CHANGE_TYPE_CONFIG.Modified}
                  />
                  <SummaryStatCard
                    count={compareResult.summary.unchanged}
                    label="Unchanged Sections"
                    config={CHANGE_TYPE_CONFIG.Unchanged}
                  />
                </div>

                {/* Search & Filter bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-6">
                  {/* Search input */}
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Search sections... (e.g. Minimum Wage, Overtime, Leave, PF, ESI)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-4"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Filter buttons */}
                  <div className="flex items-center gap-1.5">
                    <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                    {filterOptions.map((opt) => (
                      <Button
                        key={opt.key}
                        variant={activeFilter === opt.key ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => setActiveFilter(opt.key)}
                        className={`gap-1 text-xs ${
                          activeFilter === opt.key
                            ? 'bg-teal-600 hover:bg-teal-700 text-white'
                            : ''
                        }`}
                      >
                        {opt.label}
                        <Badge
                          variant="secondary"
                          className="ml-1 h-5 min-w-[20px] flex items-center justify-center text-[10px] px-1"
                        >
                          {opt.count}
                        </Badge>
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Changes list */}
                {filteredChanges.length > 0 ? (
                  <div className="space-y-3 max-h-[800px] overflow-y-auto pr-1">
                    {filteredChanges.map((change, index) => (
                      <motion.div
                        key={`${change.section}-${change.type}-${index}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(index * 0.03, 0.5) }}
                      >
                        <ChangeCard
                          change={change}
                          defaultOpen={change.type === 'Modified' || change.type === 'Added' || change.type === 'Removed'}
                        />
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <FileSearch className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                    <p className="text-lg font-medium text-muted-foreground">No changes found</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {searchQuery
                        ? 'Try a different search term or adjust the filters.'
                        : 'The documents appear to be identical, or no changes match the current filter.'}
                    </p>
                  </div>
                )}
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── AI Analysis Loading ────────────────────────────────────── */}
          <AnimatePresence>
            {isAnalyzing && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="px-6 sm:px-12 py-6"
              >
                <div className="rounded-xl border bg-card p-6 shadow-sm">
                  <div className="flex items-center gap-3 mb-5">
                    <Brain className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                    <h3 className="font-semibold text-lg">AI Compliance Analysis</h3>
                  </div>
                  <div className="space-y-3">
                    {AI_LOADING_STEPS.map((step, index) => {
                      const currentIndex = AI_LOADING_STEPS.findIndex((s) => s.key === aiLoadingStep);
                      const isCompleted = index < currentIndex;
                      const isCurrent = index === currentIndex;
                      const isPending = index > currentIndex;
                      const isLastStep = step.key === 'completed';
                      const StepIcon = step.icon;

                      return (
                        <div
                          key={step.key}
                          className={`flex items-center gap-3 transition-all duration-300 ${
                            isPending ? 'opacity-40' : 'opacity-100'
                          }`}
                        >
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                              isCompleted
                                ? 'bg-emerald-100 dark:bg-emerald-900/40'
                                : isCurrent
                                  ? 'bg-teal-100 dark:bg-teal-900/40'
                                  : 'bg-muted'
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : isCurrent && isLastStep ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : isCurrent ? (
                              <Loader2 className="h-4 w-4 animate-spin text-teal-600 dark:text-teal-400" />
                            ) : (
                              <StepIcon className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </div>
                          <span
                            className={`text-sm ${
                              isCurrent
                                ? 'font-semibold text-foreground'
                                : isCompleted
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-muted-foreground'
                            }`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── AI Analysis Error ─────────────────────────────────────── */}
          <AnimatePresence>
            {analyzeError && !isAnalyzing && (
              <motion.section
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="px-6 sm:px-12 py-4"
              >
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30 p-4">
                  <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-700 dark:text-amber-300">AI Analysis Unavailable</p>
                    <p className="text-sm text-amber-600 dark:text-amber-400 mt-1">{analyzeError}</p>
                  </div>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Dashboard Statistics (Phase 7) ─────────────────────────────── */}
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="px-6 sm:px-12 py-6"
          >
            <DashboardStatistics />
          </motion.section>

          {/* ── Executive Dashboard ───────────────────────────────────────── */}
          <AnimatePresence>
            {hasAIAnalysis && !isAnalyzing && analyzeResult?.success && dashboardData && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
                className="px-6 sm:px-12 py-6"
              >
                <DashboardSection
                  data={dashboardData}
                  dashboardFilter={dashboardFilter}
                  onFilterChange={setDashboardFilter}
                  onExportDashboard={handleExportDashboard}
                />
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── Generate Report ────────────────────────────────────────────── */}
          {hasAIAnalysis && !isAnalyzing && analyzeResult?.success && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="px-6 sm:px-12 py-6"
            >
              <div className="flex items-center gap-2 mb-6">
                <FileOutput className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                <h2 className="text-xl font-semibold">Generate Compliance Report</h2>
              </div>

              <Card className="border shadow-sm">
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Company Name */}
                    <div>
                      <label className="text-sm font-medium text-muted-foreground mb-2 block">
                        Company Name
                      </label>
                      <Input
                        type="text"
                        value={reportCompanyName}
                        onChange={(e) => setReportCompanyName(e.target.value)}
                        placeholder="Enter company name"
                        className="w-full"
                      />
                    </div>

                    {/* Format Selection */}
                    <div>
                      <label className="text-sm font-medium text-muted-foreground mb-2 block">
                        Report Format
                      </label>
                      <div className="flex gap-2">
                        {[
                          { value: 'pdf', label: 'PDF', icon: FileText },
                          { value: 'docx', label: 'DOCX', icon: FileDown },
                          { value: 'both', label: 'Both', icon: FileOutput },
                        ].map((opt) => (
                          <Button
                            key={opt.value}
                            variant={reportFormat === opt.value ? 'default' : 'outline'}
                            size="sm"
                            onClick={() => setReportFormat(opt.value as 'pdf' | 'docx' | 'both')}
                            className={`gap-1.5 ${
                              reportFormat === opt.value
                                ? 'bg-teal-600 hover:bg-teal-700 text-white'
                                : ''
                            }`}
                          >
                            <opt.icon className="h-3.5 w-3.5" />
                            {opt.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {/* Generate Button */}
                    <div className="flex flex-col justify-end">
                      <Button
                        size="lg"
                        disabled={isGeneratingReport || !compareResult || !analyzeResult}
                        onClick={handleGenerateReport}
                        className="gap-2 bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50 w-full"
                      >
                        {isGeneratingReport ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <FileOutput className="h-5 w-5" />
                            Generate Report
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {/* Report generation progress */}
                  {isGeneratingReport && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-4"
                    >
                      <div className="flex items-center gap-3 p-3 rounded-lg bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                        <Loader2 className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
                        <div>
                          <p className="text-sm font-medium text-teal-700 dark:text-teal-300">
                            Generating compliance report...
                          </p>
                          <p className="text-xs text-teal-600 dark:text-teal-400">
                            Rendering charts, building document, and preparing download. This may take a moment.
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Report generation error */}
                  {reportError && !isGeneratingReport && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-4"
                    >
                      <div className="flex items-start gap-3 rounded-lg border border-destructive/50 bg-destructive/5 p-4">
                        <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-destructive">Report Generation Failed</p>
                          <p className="text-sm text-muted-foreground mt-1">{reportError}</p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </CardContent>
              </Card>
            </motion.section>
          )}

          {/* ── Report History ──────────────────────────────────────────────── */}
          {hasAIAnalysis && !isAnalyzing && analyzeResult?.success && (
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="px-6 sm:px-12 py-2"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  <h2 className="text-lg font-semibold">Report History</h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadReportHistory}
                  disabled={isLoadingHistory}
                  className="gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingHistory ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
              </div>

              {reportHistory.length > 0 ? (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {reportHistory.map((report) => (
                    <div
                      key={report.filename}
                      className="flex items-center justify-between p-3 rounded-lg border bg-card hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          report.format === 'pdf'
                            ? 'bg-red-100 dark:bg-red-900/40'
                            : 'bg-blue-100 dark:bg-blue-900/40'
                        }`}>
                          {report.format === 'pdf' ? (
                            <FileText className="h-4 w-4 text-red-600 dark:text-red-400" />
                          ) : (
                            <FileDown className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{report.filename}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(report.created_at).toLocaleDateString('en-US', {
                              year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                            })}
                            {' \u00b7 '}
                            {formatFileSize(report.size)}
                            {' \u00b7 '}
                            <Badge variant="outline" className="text-[10px] px-1 py-0 ml-1">
                              {report.format.toUpperCase()}
                            </Badge>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 ml-2">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDownloadReport(report.filename)}
                                className="h-8 w-8 p-0"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Download</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDeleteReport(report.filename)}
                                className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Delete</TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 rounded-lg border border-dashed">
                  <History className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No reports generated yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Generate your first compliance report above.
                  </p>
                </div>
              )}
            </motion.section>
          )}

          {/* ── AI Compliance Analysis Results ────────────────────────── */}
          <AnimatePresence>
            {hasAIAnalysis && !isAnalyzing && analyzeResult?.success && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.5 }}
                className="px-6 sm:px-12 py-6"
              >
                {/* Section header */}
                <div className="flex items-center gap-2 mb-6">
                  <Brain className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                  <h2 className="text-xl font-semibold">Detailed AI Analysis</h2>
                </div>

                {/* Executive Summary Card */}
                <Card className="border shadow-sm mb-6">
                  <CardContent className="p-6">
                    <div className="flex items-start gap-4">
                      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                        RISK_CONFIG[analyzeResult.overall_risk || 'Medium']?.bg || RISK_CONFIG.Medium.bg
                      }`}>
                        {(() => {
                          const RiskIcon = RISK_CONFIG[analyzeResult.overall_risk || 'Medium']?.icon || AlertTriangle;
                          return <RiskIcon className={`h-6 w-6 ${RISK_CONFIG[analyzeResult.overall_risk || 'Medium']?.text || ''}`} />;
                        })()}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-semibold">Executive Summary</h3>
                          <Badge className={`${RISK_CONFIG[analyzeResult.overall_risk || 'Medium']?.bg || ''} ${RISK_CONFIG[analyzeResult.overall_risk || 'Medium']?.text || ''} border-0 font-semibold`}>
                            {analyzeResult.overall_risk || 'Medium'} Risk
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {analyzeResult.overall_summary}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Affected Departments & Compliance Checklist */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  {/* Affected Departments */}
                  <Card className="border shadow-sm">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <Building2 className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                        <h3 className="font-semibold">Affected Departments</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(analyzeResult.affected_departments || []).map((dept) => (
                          <button
                            key={dept}
                            onClick={() => {
                              if (dashboardFilter.type === 'department' && dashboardFilter.value === dept) {
                                setDashboardFilter({ type: 'none', value: '' });
                              } else {
                                setDashboardFilter({ type: 'department', value: dept });
                              }
                            }}
                            className={`inline-flex items-center rounded-full px-3 py-1 text-sm transition-all ${
                              dashboardFilter.type === 'department' && dashboardFilter.value === dept
                                ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300 ring-2 ring-teal-500'
                                : 'bg-secondary text-secondary-foreground hover:bg-teal-100 hover:text-teal-700 dark:hover:bg-teal-900/40 dark:hover:text-teal-300'
                            }`}
                          >
                            {dept}
                          </button>
                        ))}
                        {(!analyzeResult.affected_departments || analyzeResult.affected_departments.length === 0) && (
                          <p className="text-sm text-muted-foreground">No specific departments identified.</p>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Compliance Checklist */}
                  <Card className="border shadow-sm">
                    <CardContent className="p-6">
                      <div className="flex items-center gap-2 mb-4">
                        <ListChecks className="h-5 w-5 text-teal-600 dark:text-teal-400" />
                        <h3 className="font-semibold">Compliance Checklist</h3>
                        <Badge variant="outline" className="text-xs ml-auto">
                          {(analyzeResult.compliance_checklist || []).length} items
                        </Badge>
                      </div>
                      <ul className="space-y-2 max-h-64 overflow-y-auto">
                        {(analyzeResult.compliance_checklist || []).map((item, index) => (
                          <li key={index} className="flex items-start gap-2 text-sm">
                            <span className="text-muted-foreground shrink-0">{item.startsWith('☐') ? '' : '☐'}</span>
                            <span>{item.startsWith('☐') ? item.slice(1).trim() : item}</span>
                          </li>
                        ))}
                        {(!analyzeResult.compliance_checklist || analyzeResult.compliance_checklist.length === 0) && (
                          <li className="text-sm text-muted-foreground">No checklist items generated.</li>
                        )}
                      </ul>
                    </CardContent>
                  </Card>
                </div>

                {/* AI Analysis Cards for Each Change */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base">Change-by-Change Analysis</h3>
                    {dashboardFilter.type !== 'none' && (
                      <div className="flex items-center gap-2 text-sm text-teal-600 dark:text-teal-400">
                        <Activity className="h-3.5 w-3.5" />
                        <span>Filtered by {dashboardFilter.type}: {dashboardFilter.value}</span>
                        <button
                          onClick={() => setDashboardFilter({ type: 'none', value: '' })}
                          className="text-xs hover:underline"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                  {(analyzeResult.changes || []).map((analysis, index) => {
                    const riskConf = RISK_CONFIG[analysis.risk] || RISK_CONFIG.Medium;
                    const urgencyConf = URGENCY_CONFIG[analysis.urgency] || URGENCY_CONFIG['Within 30 days'];
                    const RiskIcon = riskConf.icon;
                    const UrgencyIcon = urgencyConf.icon;

                    return (
                      <motion.div
                        key={`${analysis.section}-${index}`}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(index * 0.05, 0.5) }}
                      >
                        <Card className={`border shadow-sm overflow-hidden ${riskConf.border}`}>
                          <CardContent className="p-5">
                            {/* Section name + badges */}
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="font-semibold text-base">{analysis.section}</h4>
                              <div className="flex items-center gap-2">
                                <Badge className={`${urgencyConf.bg} ${urgencyConf.text} border-0 text-xs font-semibold gap-1`}>
                                  <UrgencyIcon className="h-3 w-3" />
                                  {analysis.urgency}
                                </Badge>
                                <Badge className={`${riskConf.bg} ${riskConf.text} border-0 text-xs font-semibold gap-1`}>
                                  <RiskIcon className="h-3 w-3" />
                                  {analysis.risk}
                                </Badge>
                              </div>
                            </div>

                            {/* Explanation */}
                            <div className="mb-3">
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Explanation</p>
                              <p className="text-sm leading-relaxed">{analysis.explanation}</p>
                            </div>

                            {/* Business Impact */}
                            <div className="mb-3">
                              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Business Impact</p>
                              <p className="text-sm leading-relaxed">{analysis.impact}</p>
                            </div>

                            {/* Recommended Actions */}
                            {analysis.recommended_actions.length > 0 && (
                              <div>
                                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Recommended Actions</p>
                                <div className="flex flex-wrap gap-2">
                                  {analysis.recommended_actions.map((action, actionIdx) => (
                                    <Badge key={actionIdx} variant="outline" className="text-xs py-1 px-2">
                                      {action}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* ── How It Works ────────────────────────────────────────────── */}
          {!hasResults && !isLoading && !isComparing && !isAnalyzing && (
            <section className="px-6 sm:px-12 py-8">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.5 }}
              >
                <h2 className="text-xl font-semibold mb-6">How It Works</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  {[
                    {
                      step: '1',
                      title: 'Upload PDFs',
                      desc: 'Upload the old and new versions of your labour law document.',
                      icon: Upload,
                    },
                    {
                      step: '2',
                      title: 'Compare & Analyze',
                      desc: 'Our engine detects every change, then GLM AI analyzes compliance impact and risk.',
                      icon: Brain,
                    },
                    {
                      step: '3',
                      title: 'Dashboard & Act',
                      desc: 'Explore interactive charts, compliance score, and export analytics as JSON.',
                      icon: Activity,
                    },
                  ].map((item) => (
                    <Card key={item.step} className="border bg-card">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900/30 text-teal-700 dark:text-teal-300 font-bold text-sm">
                            {item.step}
                          </div>
                          <h3 className="font-semibold">{item.title}</h3>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {item.desc}
                        </p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </motion.div>
            </section>
          )}

          {/* Spacer pushes footer to bottom when content is short */}
          <div className="flex-1" />

          {/* ── Footer ──────────────────────────────────────────────────── */}
          <footer className="mt-auto border-t bg-muted/30 px-6 sm:px-12 py-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4" />
                <span>AI Labour Law Change Analyzer</span>
              </div>
              <span>Version {PROJECT_INFO.version}</span>
            </div>
          </footer>
          </>
          )}
        </main>
      </div>
    </div>
  );
}
