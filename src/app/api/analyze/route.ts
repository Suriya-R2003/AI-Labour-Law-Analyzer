import { NextRequest, NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';
import ZAI from 'z-ai-web-dev-sdk';

/**
 * POST /api/analyze
 *
 * AI-powered compliance analysis of detected document changes.
 *
 * Architecture:
 *   Frontend → Next.js API Route → GLM (z-ai-web-dev-sdk) → Response
 *
 * This route:
 * 1. Receives comparison results (summary + changes) in JSON body
 * 2. Sends ONLY the comparison JSON to GLM — never full PDF text
 * 3. GLM analyzes each change and generates compliance insights
 * 4. Returns structured analysis with risk, urgency, and recommendations
 *
 * If GLM is unavailable, the route returns a graceful degradation response.
 * The comparison engine remains fully functional without AI.
 *
 * Security: API keys are handled by the z-ai-web-dev-sdk internally.
 * No keys are exposed in code or client-side requests.
 */

// ─── Types ────────────────────────────────────────────────────────────────────────

interface ComparisonSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
}

interface ChangeEntry {
  type: string;
  section: string;
  old_text: string;
  new_text: string;
}

interface AnalyzeRequest {
  summary: ComparisonSummary | null;
  changes: ChangeEntry[] | null;
}

interface AIChangeAnalysis {
  section: string;
  explanation: string;
  impact: string;
  risk: string;
  urgency: string;
  recommended_actions: string[];
}

interface AnalyzeResponse {
  success: boolean;
  overall_summary: string | null;
  overall_risk: string | null;
  affected_departments: string[] | null;
  changes: AIChangeAnalysis[] | null;
  compliance_checklist: string[] | null;
  error: string | null;
}

// ─── Prompt Template Loading ──────────────────────────────────────────────────────

const PROJECT_ROOT = join(process.cwd());
const PROMPT_TEMPLATE_PATH = join(PROJECT_ROOT, 'prompts', 'labour_analysis_prompt.txt');

async function loadPromptTemplate(): Promise<string> {
  try {
    return await readFile(PROMPT_TEMPLATE_PATH, 'utf-8');
  } catch {
    throw new Error('Prompt template not found. Ensure prompts/labour_analysis_prompt.txt exists.');
  }
}

// ─── Prepare Analysis Input ───────────────────────────────────────────────────────

function prepareAnalysisInput(comparisonData: AnalyzeRequest): string {
  // Extract only the changes for analysis — never send full PDF text
  const changesForAnalysis = (comparisonData.changes || []).map((change) => ({
    type: change.type,
    section: change.section,
    old_text: change.old_text,
    new_text: change.new_text,
  }));

  return JSON.stringify(
    {
      summary: comparisonData.summary || {},
      changes: changesForAnalysis,
    },
    null,
    2
  );
}

// ─── Response Validation ──────────────────────────────────────────────────────────

function validateAnalysisStructure(raw: unknown): AnalyzeResponse | null {
  if (!raw || typeof raw !== 'object') return null;

  const analysis = raw as Record<string, unknown>;

  const validRisks = new Set(['High', 'Medium', 'Low']);
  const validUrgencies = new Set(['Immediate', 'Within 30 days', 'Future']);

  const overallRisk = String(analysis.overall_risk || 'Medium');
  const departments = Array.isArray(analysis.affected_departments)
    ? (analysis.affected_departments as string[])
    : [];
  const checklist = Array.isArray(analysis.compliance_checklist)
    ? (analysis.compliance_checklist as string[])
    : [];

  const rawChanges = Array.isArray(analysis.changes) ? analysis.changes : [];
  const validatedChanges: AIChangeAnalysis[] = [];

  for (const change of rawChanges) {
    if (!change || typeof change !== 'object') continue;
    const c = change as Record<string, unknown>;

    const risk = String(c.risk || 'Medium');
    const urgency = String(c.urgency || 'Within 30 days');

    validatedChanges.push({
      section: String(c.section || 'Unknown'),
      explanation: String(c.explanation || 'Explanation unavailable.'),
      impact: String(c.impact || 'Impact assessment unavailable.'),
      risk: validRisks.has(risk) ? risk : 'Medium',
      urgency: validUrgencies.has(urgency) ? urgency : 'Within 30 days',
      recommended_actions: Array.isArray(c.recommended_actions)
        ? (c.recommended_actions as string[])
        : [],
    });
  }

  return {
    success: true,
    overall_summary: String(analysis.overall_summary || 'Analysis summary unavailable.'),
    overall_risk: validRisks.has(overallRisk) ? overallRisk : 'Medium',
    affected_departments: departments,
    changes: validatedChanges,
    compliance_checklist: checklist,
    error: null,
  };
}

// ─── Graceful Degradation Response ────────────────────────────────────────────────

function gracefulDegradation(error: string): AnalyzeResponse {
  return {
    success: false,
    overall_summary: null,
    overall_risk: null,
    affected_departments: null,
    changes: null,
    compliance_checklist: null,
    error: `AI analysis unavailable. ${error} Document comparison is still available.`,
  };
}

// ─── API Route Handler ────────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body: AnalyzeRequest = await request.json();

    // Validate input
    if (!body.changes || body.changes.length === 0) {
      return NextResponse.json(
        gracefulDegradation('No changes provided for analysis.'),
        { status: 400 }
      );
    }

    // Load prompt template
    let systemPrompt: string;
    try {
      systemPrompt = await loadPromptTemplate();
    } catch (err) {
      return NextResponse.json(
        gracefulDegradation((err as Error).message),
        { status: 500 }
      );
    }

    // Prepare the user message (comparison JSON only)
    const userMessage = prepareAnalysisInput(body);

    // Call GLM via z-ai-web-dev-sdk
    let rawContent: string | null = null;

    try {
      const zai = await ZAI.create();

      const completion = await zai.chat.completions.create({
        messages: [
          { role: 'assistant', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        thinking: { type: 'disabled' },
      });

      rawContent = completion.choices[0]?.message?.content || null;
    } catch (aiError) {
      console.error('GLM API error:', aiError);
      return NextResponse.json(
        gracefulDegradation(
          `The GLM service could not be reached. Error: ${(aiError as Error).message}`
        ),
        { status: 503 }
      );
    }

    if (!rawContent) {
      return NextResponse.json(
        gracefulDegradation('The GLM service returned an empty response.'),
        { status: 502 }
      );
    }

    // Parse the AI response
    let parsed: unknown = null;

    // Strip markdown code blocks if present
    let text = rawContent.trim();
    if (text.startsWith('```json')) text = text.slice(7);
    else if (text.startsWith('```')) text = text.slice(3);
    if (text.endsWith('```')) text = text.slice(0, -3);
    text = text.trim();

    try {
      parsed = JSON.parse(text);
    } catch {
      // Try to find JSON in the response
      const firstBrace = text.indexOf('{');
      const lastBrace = text.lastIndexOf('}');
      if (firstBrace !== -1 && lastBrace > firstBrace) {
        try {
          parsed = JSON.parse(text.slice(firstBrace, lastBrace + 1));
        } catch {
          // Give up parsing
        }
      }
    }

    if (!parsed) {
      return NextResponse.json(
        gracefulDegradation('AI returned an invalid response format.'),
        { status: 502 }
      );
    }

    // Validate the structure
    const validated = validateAnalysisStructure(parsed);
    if (!validated) {
      return NextResponse.json(
        gracefulDegradation('AI response structure was invalid.'),
        { status: 502 }
      );
    }

    return NextResponse.json(validated);
  } catch (error) {
    console.error('Analyze API error:', error);
    return NextResponse.json(
      gracefulDegradation(
        `An unexpected error occurred: ${(error as Error).message}`
      ),
      { status: 500 }
    );
  }
}
