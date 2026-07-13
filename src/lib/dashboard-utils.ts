/**
 * Dashboard utility functions for the Executive Dashboard & Analytics module.
 *
 * These functions compute analytics from comparison and AI analysis results
 * without making any API calls — pure data transformations.
 */

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface RiskDistribution {
  High: number;
  Medium: number;
  Low: number;
}

export interface DepartmentImpact {
  department: string;
  count: number;
  percentage: number;
}

export interface ChangeCategory {
  category: string;
  count: number;
  sections: string[];
}

export interface UrgencyDistribution {
  Immediate: number;
  'Within 30 days': number;
  Future: number;
}

export interface ComplianceScoreResult {
  score: number; // 0-100
  level: 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
  color: string; // tailwind color class
  explanation: string;
}

export interface ExecutiveInsight {
  label: string;
  value: string;
  icon: string; // icon key for rendering
  severity?: 'high' | 'medium' | 'low' | 'info';
}

export interface DashboardFilter {
  type: 'none' | 'risk' | 'department' | 'changeType' | 'urgency' | 'category';
  value: string;
}

export interface DashboardData {
  totalChanges: number;
  addedSections: number;
  removedSections: number;
  modifiedSections: number;
  overallRisk: string;
  affectedDepartments: string[];
  complianceChecklistCount: number;
  riskDistribution: RiskDistribution;
  departmentImpacts: DepartmentImpact[];
  changeCategories: ChangeCategory[];
  urgencyDistribution: UrgencyDistribution;
  complianceScore: ComplianceScoreResult;
  executiveInsights: ExecutiveInsight[];
}

// ─── Category Detection ──────────────────────────────────────────────────────────

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Compensation: [
    'wage', 'salary', 'pay', 'compensation', 'remuneration', 'bonus',
    'overtime pay', 'da', 'dearness allowance', 'hra', 'pf', 'provident fund',
    'esi', 'gratuity', 'minimum wage',
  ],
  'Working Hours': [
    'working hours', 'work hours', 'overtime', 'shift', 'hours of work',
    'daily hours', 'weekly hours', 'rest period', 'break',
  ],
  'Leave Policies': [
    'leave', 'casual leave', 'sick leave', 'annual leave', 'maternity',
    'paternity', 'earned leave', 'holiday', 'vacation', 'absence',
  ],
  Benefits: [
    'benefit', 'allowance', 'medical', 'insurance', 'welfare', 'transport',
    'housing', 'education', 'training allowance',
  ],
  Safety: [
    'safety', 'health', 'hazard', 'accident', 'injury', 'occupational',
    'protective', 'emergency', 'first aid', 'ppe',
  ],
  Contracts: [
    'contract', 'agreement', 'employment', 'appointment', 'termination',
    'notice', 'separation', 'retrenchment', 'dismissal', 'probation',
  ],
  Compliance: [
    'compliance', 'regulation', 'filing', 'return', 'record', 'register',
    'inspection', 'penalty', 'fine', 'violation', 'audit',
  ],
};

/**
 * Classify a section into a change category based on keywords.
 */
function classifySection(sectionName: string, oldText: string, newText: string): string {
  const combined = `${sectionName} ${oldText} ${newText}`.toLowerCase();

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const keyword of keywords) {
      if (combined.includes(keyword)) {
        return category;
      }
    }
  }

  return 'Other';
}

// ─── Computation Functions ──────────────────────────────────────────────────────

export function computeRiskDistribution(
  changes: { risk: string }[]
): RiskDistribution {
  const dist: RiskDistribution = { High: 0, Medium: 0, Low: 0 };

  for (const change of changes) {
    const risk = change.risk || 'Medium';
    if (risk in dist) {
      dist[risk as keyof RiskDistribution]++;
    } else {
      dist.Medium++;
    }
  }

  return dist;
}

export function computeDepartmentImpact(
  changes: { impact: string; section: string }[],
  departments: string[]
): DepartmentImpact[] {
  const knownDepts = new Set(departments.map((d) => d.toLowerCase()));
  const deptCounts: Record<string, number> = {};

  // Initialize all known departments with 0
  for (const dept of departments) {
    deptCounts[dept] = 0;
  }

  // Count changes that mention each department
  for (const change of changes) {
    const text = `${change.impact} ${change.section}`.toLowerCase();
    let matched = false;

    for (const dept of departments) {
      if (text.includes(dept.toLowerCase())) {
        deptCounts[dept] = (deptCounts[dept] || 0) + 1;
        matched = true;
      }
    }

    if (!matched) {
      deptCounts['Other'] = (deptCounts['Other'] || 0) + 1;
    }
  }

  const total = changes.length || 1;

  return Object.entries(deptCounts)
    .filter(([, count]) => count > 0 || knownDepts.has(([Object.keys(deptCounts).find(k => deptCounts[k] > 0)] || [''])[0]?.toLowerCase() || ''))
    .map(([department, count]) => ({
      department,
      count,
      percentage: Math.round((count / total) * 100),
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeChangeCategories(
  changes: { section: string; old_text: string; new_text: string; type: string }[]
): ChangeCategory[] {
  const categoryMap: Record<string, { count: number; sections: Set<string> }> = {};

  // Only classify non-unchanged changes
  const relevantChanges = changes.filter((c) => c.type !== 'Unchanged');

  for (const change of relevantChanges) {
    const category = classifySection(change.section, change.old_text, change.new_text);

    if (!categoryMap[category]) {
      categoryMap[category] = { count: 0, sections: new Set() };
    }

    categoryMap[category].count++;
    categoryMap[category].sections.add(change.section);
  }

  return Object.entries(categoryMap)
    .map(([category, data]) => ({
      category,
      count: data.count,
      sections: Array.from(data.sections),
    }))
    .sort((a, b) => b.count - a.count);
}

export function computeUrgencyDistribution(
  changes: { urgency: string }[]
): UrgencyDistribution {
  const dist: UrgencyDistribution = { Immediate: 0, 'Within 30 days': 0, Future: 0 };

  for (const change of changes) {
    const urgency = change.urgency || 'Within 30 days';
    if (urgency in dist) {
      dist[urgency as keyof UrgencyDistribution]++;
    } else {
      dist['Within 30 days']++;
    }
  }

  return dist;
}

export function computeComplianceScore(
  riskDist: RiskDistribution,
  urgencyDist: UrgencyDistribution,
  totalChanges: number,
  checklistCount: number
): ComplianceScoreResult {
  if (totalChanges === 0) {
    return {
      score: 100,
      level: 'excellent',
      color: 'text-emerald-600 dark:text-emerald-400',
      explanation: 'No changes detected. Full compliance.',
    };
  }

  // Base score starts at 100
  let score = 100;

  // Deductions for risk levels
  score -= riskDist.High * 15; // Each high-risk item: -15
  score -= riskDist.Medium * 8; // Each medium-risk item: -8
  score -= riskDist.Low * 3; // Each low-risk item: -3

  // Deductions for urgency
  score -= urgencyDist.Immediate * 10; // Each immediate item: -10
  score -= urgencyDist['Within 30 days'] * 4; // Each within-30-days item: -4

  // Bonus for having a checklist (up to +10)
  const checklistBonus = Math.min(checklistCount, 10);
  score += checklistBonus;

  // Clamp to 0-100
  score = Math.max(0, Math.min(100, Math.round(score)));

  let level: ComplianceScoreResult['level'];
  let color: string;
  let explanation: string;

  if (score >= 85) {
    level = 'excellent';
    color = 'text-emerald-600 dark:text-emerald-400';
    explanation =
      'Low overall risk. Most changes are minor or have clear compliance paths. Continue monitoring and complete the recommended checklist items.';
  } else if (score >= 70) {
    level = 'good';
    color = 'text-teal-600 dark:text-teal-400';
    explanation =
      'Moderate risk level. Several changes require attention within 30 days. Prioritize high-risk and immediate items on the checklist.';
  } else if (score >= 50) {
    level = 'fair';
    color = 'text-amber-600 dark:text-amber-400';
    explanation =
      'Significant compliance gaps. Multiple high-risk changes detected that need immediate action. Review all urgent items and begin implementing recommended actions.';
  } else if (score >= 30) {
    level = 'poor';
    color = 'text-orange-600 dark:text-orange-400';
    explanation =
      'High compliance risk. Many high-urgency and high-risk changes detected. Immediate organizational action required across multiple departments.';
  } else {
    level = 'critical';
    color = 'text-red-600 dark:text-red-400';
    explanation =
      'Critical compliance risk. Extensive high-impact changes require urgent organizational response. All departments must take immediate action.';
  }

  return { score, level, color, explanation };
}

export function computeExecutiveInsights(
  compareResult: {
    summary: { added: number; removed: number; modified: number; unchanged: number } | null;
    changes: { type: string; section: string; old_text: string; new_text: string }[] | null;
  },
  analyzeResult: {
    overall_risk: string | null;
    affected_departments: string[] | null;
    changes: { section: string; risk: string; urgency: string; explanation: string; impact: string }[] | null;
    compliance_checklist: string[] | null;
  }
): ExecutiveInsight[] {
  const insights: ExecutiveInsight[] = [];
  const aiChanges = analyzeResult.changes || [];
  const summary = compareResult.summary;

  // 1. Top 5 most important changes (highest risk first, then by urgency)
  const riskOrder: Record<string, number> = { High: 3, Medium: 2, Low: 1 };
  const urgencyOrder: Record<string, number> = { Immediate: 3, 'Within 30 days': 2, Future: 1 };

  const sortedChanges = [...aiChanges].sort((a, b) => {
    const riskDiff = (riskOrder[b.risk] || 0) - (riskOrder[a.risk] || 0);
    if (riskDiff !== 0) return riskDiff;
    return (urgencyOrder[b.urgency] || 0) - (urgencyOrder[a.urgency] || 0);
  });

  const topChanges = sortedChanges.slice(0, 5);
  insights.push({
    label: 'Top Important Changes',
    value: topChanges.map((c) => c.section).join(', ') || 'None',
    icon: 'AlertTriangle',
    severity: topChanges.some((c) => c.risk === 'High') ? 'high' : 'medium',
  });

  // 2. Highest business risk
  const highRiskCount = aiChanges.filter((c) => c.risk === 'High').length;
  insights.push({
    label: 'Highest Business Risks',
    value: highRiskCount > 0 ? `${highRiskCount} high-risk change${highRiskCount > 1 ? 's' : ''} detected` : 'No high-risk changes',
    icon: 'ShieldAlert',
    severity: highRiskCount > 0 ? 'high' : 'low',
  });

  // 3. Most affected department
  const departments = analyzeResult.affected_departments || [];
  insights.push({
    label: 'Most Affected Department',
    value: departments.length > 0 ? departments[0] : 'Not specified',
    icon: 'Building2',
    severity: 'info',
  });

  // 4. Most urgent action
  const immediateItems = aiChanges.filter((c) => c.urgency === 'Immediate');
  insights.push({
    label: 'Most Urgent Action',
    value: immediateItems.length > 0 ? `${immediateItems.length} change${immediateItems.length > 1 ? 's' : ''} require immediate action` : 'No immediate actions required',
    icon: 'Clock',
    severity: immediateItems.length > 0 ? 'high' : 'low',
  });

  // 5. Estimated compliance workload
  const totalActions = aiChanges.reduce(
    (sum, c) => sum + (c as { recommended_actions?: string[] }).recommended_actions?.length || 0,
    0
  );
  const checklistItems = analyzeResult.compliance_checklist?.length || 0;
  const totalWorkload = totalActions + checklistItems;

  let workloadLabel: string;
  let workloadSeverity: ExecutiveInsight['severity'];

  if (totalWorkload <= 5) {
    workloadLabel = `Low workload — ${totalWorkload} action items`;
    workloadSeverity = 'low';
  } else if (totalWorkload <= 15) {
    workloadLabel = `Moderate workload — ${totalWorkload} action items`;
    workloadSeverity = 'medium';
  } else {
    workloadLabel = `Heavy workload — ${totalWorkload} action items`;
    workloadSeverity = 'high';
  }

  insights.push({
    label: 'Estimated Compliance Workload',
    value: workloadLabel,
    icon: 'ListChecks',
    severity: workloadSeverity,
  });

  return insights;
}

/**
 * Compute the full dashboard data from comparison and analysis results.
 */
export function computeDashboardData(
  compareResult: {
    summary: { added: number; removed: number; modified: number; unchanged: number } | null;
    changes: { type: string; section: string; old_text: string; new_text: string }[] | null;
  } | null,
  analyzeResult: {
    overall_risk: string | null;
    overall_summary: string | null;
    affected_departments: string[] | null;
    changes: { section: string; explanation: string; impact: string; risk: string; urgency: string; recommended_actions: string[] }[] | null;
    compliance_checklist: string[] | null;
  } | null
): DashboardData | null {
  if (!compareResult?.summary || !compareResult?.changes) return null;

  const summary = compareResult.summary;
  const changes = compareResult.changes;
  const aiChanges = analyzeResult?.changes || [];

  const riskDistribution = computeRiskDistribution(aiChanges);
  const urgencyDistribution = computeUrgencyDistribution(aiChanges);
  const departments = analyzeResult?.affected_departments || [];
  const departmentImpacts = computeDepartmentImpact(aiChanges, departments.length > 0 ? departments : ['HR', 'Payroll', 'Legal', 'Finance', 'Operations']);
  const changeCategories = computeChangeCategories(changes);
  const complianceScore = computeComplianceScore(
    riskDistribution,
    urgencyDistribution,
    changes.filter((c) => c.type !== 'Unchanged').length,
    analyzeResult?.compliance_checklist?.length || 0
  );
  const executiveInsights = computeExecutiveInsights(compareResult, analyzeResult || {
    overall_risk: null,
    affected_departments: null,
    changes: null,
    compliance_checklist: null,
  });

  return {
    totalChanges: summary.added + summary.removed + summary.modified,
    addedSections: summary.added,
    removedSections: summary.removed,
    modifiedSections: summary.modified,
    overallRisk: analyzeResult?.overall_risk || 'Medium',
    affectedDepartments: departments,
    complianceChecklistCount: analyzeResult?.compliance_checklist?.length || 0,
    riskDistribution,
    departmentImpacts,
    changeCategories,
    urgencyDistribution,
    complianceScore,
    executiveInsights,
  };
}
