'use client';

import { useState, useCallback, useRef } from 'react';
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
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// ─── Types ────────────────────────────────────────────────────────────────────────

interface UploadedFile {
  file: File;
  name: string;
  size: number;
  uploadedAt: Date;
}

// ─── Constants ─────────────────────────────────────────────────────────────────────

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB
const ACCEPTED_TYPE = 'application/pdf';

const PROJECT_INFO = {
  version: '1.0',
  description:
    'Automatically compare labour law documents, detect amendments, and generate compliance summaries using AI.',
  features: [
    { icon: FileText, label: 'PDF Extraction', desc: 'Read and extract text from law PDFs' },
    { icon: Scale, label: 'Smart Comparison', desc: 'AI-powered diff between law versions' },
    { icon: Shield, label: 'Compliance Reports', desc: 'Generate actionable compliance summaries' },
    { icon: Zap, label: 'Impact Analysis', desc: 'Classify changes by severity level' },
  ],
  techStack: ['Next.js 16', 'TypeScript', 'Tailwind CSS', 'shadcn/ui', 'AI (LLM)'],
};

// ─── Helpers ───────────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Sub-Components ────────────────────────────────────────────────────────────────

/** Single PDF upload drop-zone card */
function UploadZone({
  label,
  uploadedFile,
  onFileSelected,
  onClear,
}: {
  label: string;
  uploadedFile: UploadedFile | null;
  onFileSelected: (file: File) => void;
  onClear: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) onFileSelected(file);
    },
    [onFileSelected]
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleClick = () => inputRef.current?.click();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    // Reset input so re-uploading the same file triggers change
    e.target.value = '';
  };

  return (
    <Card
      className={`relative cursor-pointer border-2 border-dashed transition-all duration-300 hover:shadow-lg ${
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
                onClick={(e) => {
                  e.stopPropagation();
                  onClear();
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

// ─── Main Page ─────────────────────────────────────────────────────────────────────

export default function Home() {
  const [oldFile, setOldFile] = useState<UploadedFile | null>(null);
  const [newFile, setNewFile] = useState<UploadedFile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bothUploaded = !!(oldFile && newFile);

  /** Validate and set an uploaded file */
  const handleFileUpload = useCallback(
    (slot: 'old' | 'new') => (file: File) => {
      setErrorMsg(null);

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

  const handleAnalyze = () => {
    // Phase 1: No analysis logic yet — button is disabled anyway
    // This will be implemented in Phase 2
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <div className="flex flex-1">
        {/* Sidebar — desktop only */}
        <Sidebar />

        {/* Main content area */}
        <main className="flex-1 flex flex-col">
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
                  onClear={() => setOldFile(null)}
                />
                <UploadZone
                  label="Upload New Labour Law"
                  uploadedFile={newFile}
                  onFileSelected={handleFileUpload('new')}
                  onClear={() => setNewFile(null)}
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
              <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                <Info className="h-4 w-4" />
                <span>
                  {bothUploaded
                    ? 'Both documents uploaded — ready to analyze!'
                    : 'Upload both the old and new labour law PDFs to enable analysis.'}
                </span>
              </div>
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
                        disabled={!bothUploaded}
                        onClick={handleAnalyze}
                        className="gap-2 px-8 text-base font-semibold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                      >
                        <Scale className="h-5 w-5" />
                        Analyze Changes
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    {bothUploaded
                      ? 'Click to start AI-powered comparison'
                      : 'Upload both PDF documents to enable analysis'}
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>

              {!bothUploaded && (
                <p className="text-sm text-muted-foreground">
                  Upload both documents to enable the Analyze button.
                </p>
              )}
            </motion.div>
          </section>

          {/* ── How It Works (placeholder for Phase 1) ─────────────────── */}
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
                    title: 'AI Analysis',
                    desc: 'Our AI compares both documents, detecting every addition, deletion, and modification.',
                    icon: Zap,
                  },
                  {
                    step: '3',
                    title: 'Compliance Report',
                    desc: 'Receive a detailed compliance report with impact levels and recommended actions.',
                    icon: Shield,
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
        </main>
      </div>
    </div>
  );
}
