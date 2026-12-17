import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildDeptSatisfactionMatrix,
  buildSalaryBandBreakdown,
  buildTenureOvertimeBreakdown,
  buildTravelBreakdown,
} from '../utils/data';
import { EmployeeRecord, GlobalFilters } from '../types/attrition';

interface AnalyticsViewProps {
  filteredLabelled: EmployeeRecord[];
  filters: GlobalFilters;
  darkMode: boolean;
  onChangeFilters: (next: Partial<GlobalFilters>) => void;
}

const PIE_COLORS = ['#14b8a6', '#f43f5e', '#38bdf8'];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  filteredLabelled,
  filters,
  darkMode,
  onChangeFilters,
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

  const tenureOvertimeData = buildTenureOvertimeBreakdown(filteredLabelled);
  const travelData = buildTravelBreakdown(filteredLabelled);
  const salaryData = buildSalaryBandBreakdown(filteredLabelled);
  const matrixData = buildDeptSatisfactionMatrix(filteredLabelled);

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Workforce Attrition Analytics
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Computed strictly from real labelled rows (`Attrition = Yes / No`). Click segments to cross-filter.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Overtime Impact Across Tenure Cohorts
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Attrition rate (%) by YearsAtCompany and OverTime. Click a bar to filter by tenure.
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tenureOvertimeData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="tenure" tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="overtimeRate"
                  name="OverTime = Yes"
                  fill="#f43f5e"
                  radius={[6, 6, 0, 0]}
                  barSize={22}
                  cursor="pointer"
                  onClick={(entry: { tenure?: string; payload?: { tenure?: string } }) => {
                    const bucket = entry?.payload?.tenure ?? entry?.tenure;
                    if (!bucket) return;
                    onChangeFilters({
                      selectedTenureBucket: filters.selectedTenureBucket === bucket ? null : bucket,
                    });
                  }}
                />
                <Bar
                  dataKey="standardRate"
                  name="OverTime = No"
                  fill="#14b8a6"
                  radius={[6, 6, 0, 0]}
                  barSize={22}
                  cursor="pointer"
                  onClick={(entry: { tenure?: string; payload?: { tenure?: string } }) => {
                    const bucket = entry?.payload?.tenure ?? entry?.tenure;
                    if (!bucket) return;
                    onChangeFilters({
                      selectedTenureBucket: filters.selectedTenureBucket === bucket ? null : bucket,
                    });
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Attrition by Business Travel Frequency
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any slice to filter by BusinessTravel
            </p>
          </div>
          {travelData.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-slate-500">
              No records in current filter selection.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={travelData}
                    dataKey="attrited"
                    nameKey="travel"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={94}
                    paddingAngle={4}
                    cursor="pointer"
                    onClick={(entry: { rawTravel?: string; payload?: { rawTravel?: string } }) => {
                      const raw = entry?.payload?.rawTravel ?? entry?.rawTravel;
                      if (!raw) return;
                      onChangeFilters({
                        businessTravel: filters.businessTravel === raw ? 'All' : raw,
                      });
                    }}
                  >
                    {travelData.map((entry, idx) => (
                      <Cell
                        key={entry.rawTravel}
                        fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        stroke={filters.businessTravel === entry.rawTravel ? '#ffffff' : 'transparent'}
                        strokeWidth={filters.businessTravel === entry.rawTravel ? 3 : 0}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(val: number, _name, item) => [
                      `${val} exits (${item?.payload?.attritionRate}% of ${item?.payload?.total})`,
                      item?.payload?.travel ?? 'Travel',
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Attrition & Retention by Income Band
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real exit vs. retained counts across MonthlyIncome tiers
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salaryData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="band" tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="retained" name="Attrition: No" fill="#14b8a6" radius={[6, 6, 0, 0]} barSize={24} />
                <Bar dataKey="attrited" name="Attrition: Yes" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Department × Job Satisfaction Attrition Matrix
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real attrition % by JobSatisfaction (1 = Low, 4 = High). Click a department to filter.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-separate border-spacing-1.5">
              <thead>
                <tr className="text-slate-500 dark:text-slate-400">
                  <th className="text-left font-semibold py-1 pr-2">Department</th>
                  <th className="text-center font-semibold py-1">1 · Low</th>
                  <th className="text-center font-semibold py-1">2 · Fair</th>
                  <th className="text-center font-semibold py-1">3 · Good</th>
                  <th className="text-center font-semibold py-1">4 · High</th>
                </tr>
              </thead>
              <tbody>
                {matrixData.map((row) => (
                  <tr key={row.department}>
                    <td className="py-1 pr-2">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeFilters({
                            department: filters.department === row.department ? 'All' : row.department,
                          })
                        }
                        className={`text-left font-semibold hover:text-teal-500 transition-colors ${
                          filters.department === row.department
                            ? 'text-teal-500 underline'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {row.department}
                      </button>
                    </td>
                    {row.cells.map((cell) => {
                      const intensity =
                        cell.count === 0
                          ? 'bg-slate-500/10 text-slate-400'
                          : cell.rate >= 25
                            ? 'bg-rose-500/30 text-rose-700 dark:text-rose-200 border border-rose-500/40'
                            : cell.rate >= 17
                              ? 'bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/35'
                              : cell.rate >= 11
                                ? 'bg-sky-500/20 text-sky-800 dark:text-sky-200 border border-sky-500/30'
                                : 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30';
                      return (
                        <td key={cell.score} className="text-center">
                          <div
                            className={`rounded-lg py-2.5 px-2 font-bold tabular-nums ${intensity}`}
                            title={`${row.department} · JobSatisfaction ${cell.score}: ${cell.attrited} exits of ${cell.count}`}
                          >
                            {cell.count === 0 ? '—' : `${cell.rate}%`}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
