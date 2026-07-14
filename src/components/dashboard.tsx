'use client';

import { motion } from 'framer-motion';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Shield,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Building2,
  ListChecks,
  Clock,
  Plus,
  Minus,
  RefreshCw,
  GitCompare,
  Brain,
  Download,
  Gauge,
  Lightbulb,
  Layers,
  ArrowUpRight,
  Activity,
  Info,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  type DashboardData,
  type DashboardFilter,
  type RiskDistribution,
  type DepartmentImpact,
  type ChangeCategory,
  type UrgencyDistribution,
  type ComplianceScoreResult,
  type ExecutiveInsight,
} from '@/lib/dashboard-utils';

// ─── Chart Colors ──────────────────────────────────────────────────────────────

const RISK_COLORS = {
  High: '#ef4444',
  Medium: '#f59e0b',
  Low: '#10b981',
};

const URGENCY_COLORS = {
  Immediate: '#ef4444',
  'Within 30 days': '#f59e0b',
  Future: '#6b7280',
};

const DEPARTMENT_COLORS = [
  '#0d9488', // teal
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // violet
  '#3b82f6', // blue
  '#6b7280', // gray
];

const CATEGORY_COLORS = [
  '#0d9488', '#f59e0b', '#ef4444', '#8b5cf6', '#3b82f6',
  '#10b981', '#ec4899', '#6b7280',
];

// ─── Recharts Custom Components ────────────────────────────────────────────────

/** Custom pie chart label */
function renderCustomLabel({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
  name,
}: {
  cx: number;
  cy: number;
  midAngle: number;
  innerRadius: number;
  outerRadius: number;
  percent: number;
  name: string;
}) {
  if (percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="white"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={12}
      fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

/** Custom tooltip for charts */
function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border bg-popover px-3 py-2 shadow-md text-sm">
      <p className="font-medium mb-1">{label || payload[0].name}</p>
      {payload.map((entry, index) => (
        <div key={index} className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-semibold">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

// ─── KPI Card ──────────────────────────────────────────────────────────────────

function KPICard({
  label,
  value,
  icon: Icon,
  color,
  filterType,
  filterValue,
  isActive,
  onClick,
}: {
  label: string;
  value: string | number;
  icon: React.ElementType;
  color: string;
  filterType?: DashboardFilter['type'];
  filterValue?: string;
  isActive?: boolean;
  onClick?: (type: DashboardFilter['type'], value: string) => void;
}) {
  const clickable = onClick && filterType && filterValue;

  return (
    <motion.div
      whileHover={clickable ? { scale: 1.03, y: -2 } : {}}
      whileTap={clickable ? { scale: 0.98 } : {}}
      className={`
        relative rounded-xl border p-4 shadow-sm transition-all duration-200
        ${clickable ? 'cursor-pointer hover:shadow-md' : ''}
        ${isActive ? 'ring-2 ring-teal-500 shadow-md' : ''}
      `}
      onClick={() => clickable && onClick(filterType!, filterValue!)}
    >
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${color}`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
        <div>
          <p className="text-2xl font-bold leading-none">{value}</p>
          <p className="text-xs text-muted-foreground mt-1">{label}</p>
        </div>
      </div>
      {clickable && (
        <ArrowUpRight className="absolute top-2 right-2 h-3.5 w-3.5 text-muted-foreground/50" />
      )}
    </motion.div>
  );
}

// ─── Risk Distribution Chart ──────────────────────────────────────────────────

function RiskDistributionChart({
  data,
  activeRisk,
  onRiskClick,
}: {
  data: RiskDistribution;
  activeRisk?: string;
  onRiskClick?: (risk: string) => void;
}) {
  const chartData = [
    { name: 'High', value: data.High, color: RISK_COLORS.High },
    { name: 'Medium', value: data.Medium, color: RISK_COLORS.Medium },
    { name: 'Low', value: data.Low, color: RISK_COLORS.Low },
  ].filter((d) => d.value > 0);

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        No risk data available
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={3}
            dataKey="value"
            labelLine={false}
            label={renderCustomLabel}
            animationBegin={0}
            animationDuration={800}
            onClick={(entry) => onRiskClick?.(entry.name)}
            style={{ cursor: onRiskClick ? 'pointer' : 'default' }}
          >
            {chartData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.color}
                opacity={activeRisk && activeRisk !== entry.name ? 0.4 : 1}
                className="transition-opacity duration-200"
              />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 mt-2">
        {chartData.map((entry) => (
          <button
            key={entry.name}
            onClick={() => onRiskClick?.(entry.name)}
            className={`flex items-center gap-1.5 text-xs font-medium transition-opacity ${
              activeRisk && activeRisk !== entry.name ? 'opacity-40' : 'opacity-100 hover:opacity-80'
            }`}
          >
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name} ({entry.value})
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Department Impact Chart ──────────────────────────────────────────────────

function DepartmentImpactChart({
  data,
  activeDepartment,
  onDepartmentClick,
}: {
  data: DepartmentImpact[];
  activeDepartment?: string;
  onDepartmentClick?: (dept: string) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        No department data available
      </div>
    );
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} layout="vertical" margin={{ left: 10, right: 20, top: 5, bottom: 5 }}>
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="department"
            width={80}
            tick={{ fontSize: 12 }}
          />
          <Tooltip content={<ChartTooltip />} />
          <Bar
            dataKey="count"
            name="Changes"
            radius={[0, 6, 6, 0]}
            animationDuration={800}
            onClick={(entry) => onDepartmentClick?.(entry.department)}
            style={{ cursor: onDepartmentClick ? 'pointer' : 'default' }}
          >
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={DEPARTMENT_COLORS[index % DEPARTMENT_COLORS.length]}
                opacity={activeDepartment && activeDepartment !== entry.department ? 0.35 : 1}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap gap-2 mt-3">
        {data.map((dept, index) => (
          <button
            key={dept.department}
            onClick={() => onDepartmentClick?.(dept.department)}
            className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium border transition-all ${
              activeDepartment === dept.department
                ? 'border-teal-500 bg-teal-50 dark:bg-teal-900/20 shadow-sm'
                : 'border-transparent hover:bg-muted/50'
            } ${activeDepartment && activeDepartment !== dept.department ? 'opacity-40' : ''}`}
          >
            <div
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: DEPARTMENT_COLORS[index % DEPARTMENT_COLORS.length] }}
            />
            {dept.department} ({dept.count})
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Change Categories Chart ──────────────────────────────────────────────────

function ChangeCategoriesChart({
  data,
  activeCategory,
  onCategoryClick,
}: {
  data: ChangeCategory[];
  activeCategory?: string;
  onCategoryClick?: (category: string) => void;
}) {
  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        No category data available
      </div>
    );
  }

  return (
    <div>
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ left: 0, right: 20, top: 5, bottom: 5 }}>
          <XAxis
            dataKey="category"
            tick={{ fontSize: 11 }}
            angle={-30}
            textAnchor="end"
            height={60}
          />
          <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip content={<ChartTooltip />} />
          <Bar
            dataKey="count"
            name="Changes"
            radius={[6, 6, 0, 0]}
            animationDuration={800}
            onClick={(entry) => onCategoryClick?.(entry.category)}
            style={{ cursor: onCategoryClick ? 'pointer' : 'default' }}
          >
            {data.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                opacity={activeCategory && activeCategory !== entry.category ? 0.35 : 1}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Urgency Timeline Chart ───────────────────────────────────────────────────

function UrgencyTimelineChart({
  data,
  activeUrgency,
  onUrgencyClick,
}: {
  data: UrgencyDistribution;
  activeUrgency?: string;
  onUrgencyClick?: (urgency: string) => void;
}) {
  const chartData = [
    { name: 'Immediate', value: data.Immediate, color: URGENCY_COLORS.Immediate },
    { name: 'Within 30 days', value: data['Within 30 days'], color: URGENCY_COLORS['Within 30 days'] },
    { name: 'Future', value: data.Future, color: URGENCY_COLORS.Future },
  ].filter((d) => d.value > 0);

  if (chartData.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground text-sm">
        No urgency data available
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center">
      <ResponsiveContainer width="100%" height={200}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={80}
            paddingAngle={3}
            dataKey="value"
            labelLine={false}
            label={renderCustomLabel}
            animationBegin={0}
            animationDuration={800}
            onClick={(entry) => onUrgencyClick?.(entry.name)}
            style={{ cursor: onUrgencyClick ? 'pointer' : 'default' }}
          >
            {chartData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.color}
                opacity={activeUrgency && activeUrgency !== entry.name ? 0.4 : 1}
              />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex items-center gap-4 mt-2">
        {chartData.map((entry) => (
          <button
            key={entry.name}
            onClick={() => onUrgencyClick?.(entry.name)}
            className={`flex items-center gap-1.5 text-xs font-medium transition-opacity ${
              activeUrgency && activeUrgency !== entry.name ? 'opacity-40' : 'opacity-100 hover:opacity-80'
            }`}
          >
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name} ({entry.value})
          </button>
        ))}
      </div>
    </div>
  );
}

// ─── Compliance Score Gauge ────────────────────────────────────────────────────

function ComplianceScoreGauge({ score }: { score: ComplianceScoreResult }) {
  // SVG circular gauge
  const radius = 70;
  const stroke = 10;
  const normalizedRadius = radius - stroke;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (score.score / 100) * circumference;

  const gaugeColor =
    score.level === 'excellent'
      ? '#10b981'
      : score.level === 'good'
        ? '#0d9488'
        : score.level === 'fair'
          ? '#f59e0b'
          : score.level === 'poor'
            ? '#f97316'
            : '#ef4444';

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg height={radius * 2} width={radius * 2} className="-rotate-90">
          {/* Background circle */}
          <circle
            stroke="currentColor"
            className="text-muted/30"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          {/* Progress circle */}
          <circle
            stroke={gaugeColor}
            fill="transparent"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
            style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
          />
        </svg>
        {/* Score text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-3xl font-bold ${score.color}`}>{score.score}%</span>
          <span className="text-xs text-muted-foreground">Readiness</span>
        </div>
      </div>
      <div className="mt-3 text-center">
        <Badge
          className={`text-xs font-semibold border-0 ${
            score.level === 'excellent'
              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
              : score.level === 'good'
                ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300'
                : score.level === 'fair'
                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                  : score.level === 'poor'
                    ? 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300'
                    : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
          }`}
        >
          {score.level.charAt(0).toUpperCase() + score.level.slice(1)}
        </Badge>
        <p className="text-xs text-muted-foreground mt-2 max-w-[260px] leading-relaxed">
          {score.explanation}
        </p>
      </div>
    </div>
  );
}

// ─── Executive Insights ────────────────────────────────────────────────────────

function ExecutiveInsightsPanel({ insights }: { insights: ExecutiveInsight[] }) {
  const severityStyles: Record<string, { bg: string; icon: React.ElementType }> = {
    high: { bg: 'bg-red-100 dark:bg-red-900/40', icon: AlertTriangle },
    medium: { bg: 'bg-amber-100 dark:bg-amber-900/40', icon: TrendingUp },
    low: { bg: 'bg-emerald-100 dark:bg-emerald-900/40', icon: CheckCircle2 },
    info: { bg: 'bg-teal-100 dark:bg-teal-900/40', icon: Info },
  };

  const iconMap: Record<string, React.ElementType> = {
    AlertTriangle,
    ShieldAlert: Shield,
    Building2,
    Clock,
    ListChecks,
    Lightbulb,
    Activity,
    Gauge,
  };

  return (
    <div className="space-y-3">
      {insights.map((insight, index) => {
        const style = severityStyles[insight.severity || 'info'] || severityStyles.info;
        const InsightIcon = iconMap[insight.icon] || Lightbulb;

        return (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: index * 0.08 }}
            className="flex items-start gap-3 p-3 rounded-lg border bg-card"
          >
            <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.bg}`}>
              <InsightIcon className={`h-4 w-4 ${
                insight.severity === 'high'
                  ? 'text-red-600 dark:text-red-400'
                  : insight.severity === 'medium'
                    ? 'text-amber-600 dark:text-amber-400'
                    : insight.severity === 'low'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-teal-600 dark:text-teal-400'
              }`} />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                {insight.label}
              </p>
              <p className="text-sm font-medium mt-0.5">{insight.value}</p>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

// ─── Main Dashboard Section ────────────────────────────────────────────────────

interface DashboardSectionProps {
  data: DashboardData;
  dashboardFilter: DashboardFilter;
  onFilterChange: (filter: DashboardFilter) => void;
  onExportDashboard: () => void;
}

export function DashboardSection({
  data,
  dashboardFilter,
  onFilterChange,
  onExportDashboard,
}: DashboardSectionProps) {
  const handleFilterClick = (type: DashboardFilter['type'], value: string) => {
    // Toggle: clicking same filter clears it
    if (dashboardFilter.type === type && dashboardFilter.value === value) {
      onFilterChange({ type: 'none', value: '' });
    } else {
      onFilterChange({ type, value });
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.5 }}
      className="space-y-6"
    >
      {/* Dashboard Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge className="h-5 w-5 text-teal-600 dark:text-teal-400" />
          <h2 className="text-xl font-semibold">Executive Dashboard</h2>
        </div>
        <div className="flex items-center gap-2">
          {dashboardFilter.type !== 'none' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onFilterChange({ type: 'none', value: '' })}
              className="text-xs gap-1"
            >
              Clear filter
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={onExportDashboard}
            className="gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export Dashboard
          </Button>
        </div>
      </div>

      {/* ── Section 1: Executive KPI Cards ──────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        <KPICard
          label="Total Changes"
          value={data.totalChanges}
          icon={GitCompare}
          color="bg-teal-600"
          filterType="changeType"
          filterValue="all"
          isActive={dashboardFilter.type === 'changeType' && dashboardFilter.value === 'all'}
          onClick={handleFilterClick}
        />
        <KPICard
          label="Added Sections"
          value={data.addedSections}
          icon={Plus}
          color="bg-emerald-600"
          filterType="changeType"
          filterValue="Added"
          isActive={dashboardFilter.type === 'changeType' && dashboardFilter.value === 'Added'}
          onClick={handleFilterClick}
        />
        <KPICard
          label="Removed Sections"
          value={data.removedSections}
          icon={Minus}
          color="bg-red-600"
          filterType="changeType"
          filterValue="Removed"
          isActive={dashboardFilter.type === 'changeType' && dashboardFilter.value === 'Removed'}
          onClick={handleFilterClick}
        />
        <KPICard
          label="Modified Sections"
          value={data.modifiedSections}
          icon={RefreshCw}
          color="bg-amber-600"
          filterType="changeType"
          filterValue="Modified"
          isActive={dashboardFilter.type === 'changeType' && dashboardFilter.value === 'Modified'}
          onClick={handleFilterClick}
        />
        <KPICard
          label="Overall Risk"
          value={data.overallRisk}
          icon={data.overallRisk === 'High' ? AlertTriangle : data.overallRisk === 'Low' ? CheckCircle2 : TrendingUp}
          color={data.overallRisk === 'High' ? 'bg-red-600' : data.overallRisk === 'Low' ? 'bg-emerald-600' : 'bg-amber-600'}
          filterType="risk"
          filterValue={data.overallRisk}
          isActive={dashboardFilter.type === 'risk' && dashboardFilter.value === data.overallRisk}
          onClick={handleFilterClick}
        />
        <KPICard
          label="Departments"
          value={data.affectedDepartments.length}
          icon={Building2}
          color="bg-violet-600"
        />
        <KPICard
          label="Checklist Items"
          value={data.complianceChecklistCount}
          icon={ListChecks}
          color="bg-teal-700"
        />
      </div>

      {/* ── Section 2-4: Charts Row ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Risk Distribution */}
        <Card className="border shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Shield className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Risk Distribution</h3>
            </div>
            <RiskDistributionChart
              data={data.riskDistribution}
              activeRisk={dashboardFilter.type === 'risk' ? dashboardFilter.value : undefined}
              onRiskClick={(risk) => handleFilterClick('risk', risk)}
            />
          </CardContent>
        </Card>

        {/* Department Impact */}
        <Card className="border shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Building2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Department Impact</h3>
            </div>
            <DepartmentImpactChart
              data={data.departmentImpacts}
              activeDepartment={dashboardFilter.type === 'department' ? dashboardFilter.value : undefined}
              onDepartmentClick={(dept) => handleFilterClick('department', dept)}
            />
          </CardContent>
        </Card>

        {/* Change Categories */}
        <Card className="border shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Layers className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Change Categories</h3>
            </div>
            <ChangeCategoriesChart
              data={data.changeCategories}
              activeCategory={dashboardFilter.type === 'category' ? dashboardFilter.value : undefined}
              onCategoryClick={(category) => handleFilterClick('category', category)}
            />
          </CardContent>
        </Card>
      </div>

      {/* ── Section 5-7: Score, Urgency, Insights Row ──────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Compliance Score */}
        <Card className="border shadow-sm">
          <CardContent className="p-5 flex flex-col items-center">
            <div className="flex items-center gap-2 mb-4 self-start">
              <Gauge className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Compliance Score</h3>
            </div>
            <ComplianceScoreGauge score={data.complianceScore} />
          </CardContent>
        </Card>

        {/* Urgency Timeline */}
        <Card className="border shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Urgency Timeline</h3>
            </div>
            <UrgencyTimelineChart
              data={data.urgencyDistribution}
              activeUrgency={dashboardFilter.type === 'urgency' ? dashboardFilter.value : undefined}
              onUrgencyClick={(urgency) => handleFilterClick('urgency', urgency)}
            />
          </CardContent>
        </Card>

        {/* Executive Insights */}
        <Card className="border shadow-sm">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <Lightbulb className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h3 className="font-semibold text-sm">Executive Insights</h3>
            </div>
            <ExecutiveInsightsPanel insights={data.executiveInsights} />
          </CardContent>
        </Card>
      </div>

      {/* Active Filter Indicator */}
      {dashboardFilter.type !== 'none' && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 p-3 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/20"
        >
          <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-sm text-teal-700 dark:text-teal-300">
            Filtered by <strong>{dashboardFilter.type}</strong>: {dashboardFilter.value}
          </span>
          <button
            onClick={() => onFilterChange({ type: 'none', value: '' })}
            className="ml-auto text-xs text-teal-600 dark:text-teal-400 hover:underline"
          >
            Clear
          </button>
        </motion.div>
      )}
    </motion.section>
  );
}
