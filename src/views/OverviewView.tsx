import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Clock,
  DollarSign,
  GitCompareArrows,
  TrendingDown,
  UserPlus,
  Users,
} from 'lucide-react';
import { KpiCard } from '../components/KpiCard';
import { buildDepartmentBreakdown, buildJobRoleBreakdown } from '../utils/data';
import { EmployeeRecord, GlobalFilters, KpiSummary, NavTab } from '../types/attrition';

interface OverviewViewProps {
  kpis: KpiSummary;
  filteredLabelled: EmployeeRecord[];
  filters: GlobalFilters;
  darkMode: boolean;
  onChangeFilters: (next: Partial<GlobalFilters>) => void;
  onNavigate: (tab: NavTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  kpis,
  filteredLabelled,
  filters,
  darkMode,
  onChangeFilters,
  onNavigate,
}) => {
  const axisTickColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const tooltipStyle = {
    backgroundColor: darkMode ? 'rgba(10, 18, 38, 0.94)' : 'rgba(255, 255, 255, 0.96)',
    borderColor: darkMode ? 'rgba(45, 212, 191, 0.35)' : 'rgba(148, 163, 184, 0.35)',
    borderRadius: '12px',
    fontSize: '12px',
    color: darkMode ? '#f8fafc' : '#0f172a',
  };

  const departmentBreakdown = buildDepartmentBreakdown(filteredLabelled);
  const jobRoleBreakdown = buildJobRoleBreakdown(filteredLabelled);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Employee Attrition Overview
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Computed strictly from labelled ground-truth rows in <code className="text-teal-500">/data/Employee Attrition dataset.csv</code>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('model-comparison')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50 transition-colors"
          >
            <GitCompareArrows className="h-3.5 w-3.5 text-teal-500" />
            LR vs RF Comparison
          </button>
          <button
            type="button"
            onClick={() => onNavigate('new-prediction')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500/15 border border-teal-500/30 px-3.5 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-500/25 transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Predict New Employee
          </button>
        </div>
      </div>

      {/* 5 Real Computed KPI Cards (no hardcoded deltas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <KpiCard
          title="Attrition Rate"
          value={`${kpis.attritionRate}%`}
          subtitle={`${kpis.attritedCount} exits out of ${kpis.totalLabelled} labelled`}
          icon={TrendingDown}
          accent="rose"
          onClick={() => onChangeFilters({ attrition: filters.attrition === 'Yes' ? 'All' : 'Yes' })}
        />
        <KpiCard
          title="Labelled Workforce"
          value={kpis.totalLabelled.toLocaleString()}
          subtitle={`${kpis.retainedCount.toLocaleString()} stayed (Attrition = No)`}
          icon={Users}
          accent="teal"
          onClick={() => onChangeFilters({ attrition: filters.attrition === 'No' ? 'All' : 'No' })}
        />
        <KpiCard
          title="OverTime Exit Rate"
          value={`${kpis.overtimeAttritionRate}%`}
          subtitle={`vs ${kpis.nonOvertimeAttritionRate}% without overtime`}
          icon={Clock}
          accent="amber"
          onClick={() => onChangeFilters({ overTime: filters.overTime === 'Yes' ? 'All' : 'Yes' })}
        />
        <KpiCard
          title="Avg Monthly Income"
          value={`$${kpis.avgMonthlyIncome.toLocaleString()}`}
          subtitle={`Avg tenure: ${kpis.avgTenureAtCompany} yrs · Sat: ${kpis.avgJobSatisfaction}/4`}
          icon={DollarSign}
          accent="cyan"
        />
        <KpiCard
          title="New Entries Added"
          value={String(kpis.newEntriesAdded)}
          subtitle="Dashboard predictions (excluded from EDA)"
          icon={UserPlus}
          accent="indigo"
          onClick={() => onNavigate('directory')}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Attrition Rate by Job Role */}
        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Attrition Rate by Job Role
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any role bar to filter the dashboard
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={jobRoleBreakdown}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="jobRole"
                  width={150}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, _name, item) => [
                    `${value}% (${item?.payload?.attrited}/${item?.payload?.total})`,
                    'Attrition Rate',
                  ]}
                />
                <Bar
                  dataKey="attritionRate"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                  cursor="pointer"
                  onClick={(entry: { jobRole?: string; payload?: { jobRole?: string } }) => {
                    const role = entry?.payload?.jobRole ?? entry?.jobRole;
                    if (!role) return;
                    onChangeFilters({
                      selectedJobRole: filters.selectedJobRole === role ? null : role,
                    });
                  }}
                >
                  {jobRoleBreakdown.map((row) => (
                    <Cell
                      key={row.jobRole}
                      fill={
                        filters.selectedJobRole === row.jobRole
                          ? '#2dd4bf'
                          : row.attritionRate >= 25
                            ? '#f43f5e'
                            : row.attritionRate >= 15
                              ? '#f59e0b'
                              : '#14b8a6'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Attrition Rate by Department */}
        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Department Attrition & Headcount
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any department bar to cross-filter
            </p>
          </div>
          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentBreakdown} margin={{ top: 10, right: 16, left: -8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="department"
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, _name, item) => [
                    `${value}% (${item?.payload?.attrited} exits / ${item?.payload?.total} total)`,
                    'Attrition Rate',
                  ]}
                />
                <Bar
                  dataKey="attritionRate"
                  radius={[8, 8, 0, 0]}
                  barSize={46}
                  cursor="pointer"
                  onClick={(entry: { department?: string; payload?: { department?: string } }) => {
                    const dept = entry?.payload?.department ?? entry?.department;
                    if (!dept) return;
                    onChangeFilters({
                      department: filters.department === dept ? 'All' : dept,
                    });
                  }}
                >
                  {departmentBreakdown.map((row) => (
                    <Cell
                      key={row.department}
                      fill={
                        filters.department === row.department
                          ? '#2dd4bf'
                          : row.attritionRate >= 20
                            ? '#f43f5e'
                            : row.attritionRate >= 15
                              ? '#f59e0b'
                              : '#0ea5e9'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Real Dataset Insights Strip */}
      <div className="glass-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="space-y-1">
          <p className="font-bold text-slate-900 dark:text-white text-sm">
            Key Observed Dataset Patterns (Labelled Rows Only)
          </p>
          <p className="text-slate-500 dark:text-slate-400">
            Employees working overtime show <strong className="text-rose-500">{kpis.overtimeAttritionRate}%</strong> attrition vs{' '}
            <strong className="text-teal-500">{kpis.nonOvertimeAttritionRate}%</strong> for non-overtime staff.
            {departmentBreakdown[0] && (
              <> Highest department turnover in current view: <strong>{departmentBreakdown[0].department}</strong> ({departmentBreakdown[0].attritionRate}%).</>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
        >
          Explore Workforce Analytics →
        </button>
      </div>
    </div>
  );
};
