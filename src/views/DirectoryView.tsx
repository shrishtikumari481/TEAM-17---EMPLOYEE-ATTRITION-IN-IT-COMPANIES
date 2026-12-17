import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Sparkles,
} from 'lucide-react';
import { EmployeeRecord, SalaryBand } from '../types/attrition';

interface DirectoryViewProps {
  filteredLabelled: EmployeeRecord[];
  dashboardEntries: EmployeeRecord[];
  onSelectEmployee: (emp: EmployeeRecord) => void;
  onExportCsv: (rows: EmployeeRecord[]) => void;
  onUpdateAttrition: (employeeNumber: number, outcome: 'Yes' | 'No' | '') => Promise<void>;
}

type SortKey =
  | 'EmployeeNumber'
  | 'Department'
  | 'Attrition'
  | 'MonthlyIncome'
  | 'YearsAtCompany'
  | 'JobSatisfaction'
  | 'Age';

export const DirectoryView: React.FC<DirectoryViewProps> = ({
  filteredLabelled,
  dashboardEntries,
  onSelectEmployee,
  onExportCsv,
  onUpdateAttrition,
}) => {
  const [section, setSection] = useState<'labelled' | 'new-entries'>('labelled');
  const [sortKey, setSortKey] = useState<SortKey>('EmployeeNumber');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [overtimeOnly, setOvertimeOnly] = useState(false);
  const [attritedOnly, setAttritedOnly] = useState(false);
  const [salaryBand, setSalaryBand] = useState<SalaryBand | 'All'>('All');
  const [pageSize, setPageSize] = useState(12);
  const [page, setPage] = useState(1);

  const tableRows = useMemo(() => {
    const refined = filteredLabelled.filter((emp) => {
      if (overtimeOnly && emp.OverTime !== 'Yes') return false;
      if (attritedOnly && emp.Attrition !== 'Yes') return false;
      if (salaryBand !== 'All' && emp.salaryBand !== salaryBand) return false;
      return true;
    });

    return [...refined].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filteredLabelled, overtimeOnly, attritedOnly, salaryBand, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(tableRows.length / pageSize));

  useEffect(() => {
    setPage(1);
  }, [filteredLabelled.length, overtimeOnly, attritedOnly, salaryBand, pageSize]);

  const safePage = Math.min(page, totalPages);
  const pagedRows = tableRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'Department' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-teal-500" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-teal-500" />
    );
  };

  return (
    <div className="space-y-5 animate-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Employee Directory & New Entries
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Ground-truth original records are kept strictly separate from dashboard-predicted entries.
          </p>
        </div>

        {/* Toggle between Original Labelled Dataset and New Entries (predicted) */}
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-900/60 p-1">
          <button
            type="button"
            onClick={() => setSection('labelled')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              section === 'labelled'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:text-teal-500'
            }`}
          >
            Original Dataset ({tableRows.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('new-entries')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
              section === 'new-entries'
                ? 'bg-teal-500 text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:text-teal-500'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            New Entries (predicted) ({dashboardEntries.length})
          </button>
        </div>
      </div>

      {section === 'new-entries' ? (
        <div className="glass-card rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-slate-200/80 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Dashboard-Created Entries (`EntrySource = "dashboard"`)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Real `Attrition` starts blank so predictions never pollute EDA/model training. Clicking <strong>Yes</strong> or <strong>No</strong> records the confirmed outcome and moves the employee into the <strong>Original Dataset</strong>.
              </p>
            </div>
            <a
              href="/api/download-csv"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Download Updated CSV
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-900/5 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Emp #</th>
                  <th className="py-3 px-4">Role & Dept</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">LR Prediction</th>
                  <th className="py-3 px-4">Tuned RF Prediction</th>
                  <th className="py-3 px-4">Real Attrition</th>
                  <th className="py-3 px-4">Update Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                {dashboardEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No new entries saved yet. Go to <strong>New Employee Prediction</strong> to score and save an employee.
                    </td>
                  </tr>
                ) : (
                  dashboardEntries.map((emp) => (
                    <tr
                      key={emp.EmployeeNumber}
                      onClick={() => onSelectEmployee(emp)}
                      className="cursor-pointer hover:bg-teal-500/5 dark:hover:bg-teal-500/10"
                    >
                      <td className="py-3 px-4 font-bold tabular-nums text-teal-600 dark:text-teal-300">
                        #{emp.EmployeeNumber}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{emp.JobRole}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {emp.Department} · ${emp.MonthlyIncome.toLocaleString()}/mo · OT: {emp.OverTime}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {emp.EntryTimestamp ? emp.EntryTimestamp.replace('T', ' ').slice(0, 19) : '—'}
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-semibold">{emp.PredictedAttrition_LR}</span>{' '}
                        <span className="text-xs text-slate-500">
                          ({(Number(emp.PredictedProbability_LR) * 100).toFixed(1)}%)
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <span className="font-semibold">{emp.PredictedAttrition_RF}</span>{' '}
                        <span className="text-xs text-slate-500">
                          ({(Number(emp.PredictedProbability_RF) * 100).toFixed(1)}% · t={emp.RF_Threshold})
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            emp.Attrition === 'Yes'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                              : emp.Attrition === 'No'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                          }`}
                        >
                          {emp.Attrition || 'Blank (Pending)'}
                        </span>
                      </td>
                      <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onUpdateAttrition(emp.EmployeeNumber, 'Yes')}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateAttrition(emp.EmployeeNumber, 'No')}
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20"
                          >
                            No
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOvertimeOnly((v) => !v)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  overtimeOnly
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500/40'
                }`}
              >
                OverTime = Yes
              </button>
              <button
                type="button"
                onClick={() => setAttritedOnly((v) => !v)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                  attritedOnly
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-700 dark:text-rose-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-teal-500/40'
                }`}
              >
                Attrition = Yes
              </button>
              <select
                aria-label="Filter by salary band"
                value={salaryBand}
                onChange={(e) => setSalaryBand(e.target.value as SalaryBand | 'All')}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <option value="All">All Income Bands</option>
                <option value="Entry">Entry (&lt; $4k)</option>
                <option value="Mid">Mid ($4k–$7.5k)</option>
                <option value="Senior">Senior ($7.5k–$13k)</option>
                <option value="Executive">Executive ($13k+)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => onExportCsv(tableRows)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Export Filtered ({tableRows.length})
            </button>
          </div>

          <div className="glass-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-900/5 dark:bg-slate-950/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('EmployeeNumber')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Emp # {renderSortIcon('EmployeeNumber')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('Department')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Department / Role {renderSortIcon('Department')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('Age')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Age {renderSortIcon('Age')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('MonthlyIncome')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Income {renderSortIcon('MonthlyIncome')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('YearsAtCompany')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Tenure {renderSortIcon('YearsAtCompany')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">OverTime</th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('JobSatisfaction')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        JobSat {renderSortIcon('JobSatisfaction')}
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button type="button" onClick={() => handleSort('Attrition')} className="inline-flex items-center gap-1 hover:text-teal-500">
                        Attrition {renderSortIcon('Attrition')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70 text-xs sm:text-sm">
                  {pagedRows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500 dark:text-slate-400">
                        No employees match your current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    pagedRows.map((emp) => (
                      <tr
                        key={emp.EmployeeNumber}
                        onClick={() => onSelectEmployee(emp)}
                        className="cursor-pointer hover:bg-teal-500/5 dark:hover:bg-teal-500/10 transition-colors"
                      >
                        <td className="py-3 px-4 font-bold tabular-nums text-slate-900 dark:text-white">
                          #{emp.EmployeeNumber}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900 dark:text-white">{emp.JobRole}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {emp.Department} · Level {emp.JobLevel}
                          </p>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-200">{emp.Age}</td>
                        <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          ${emp.MonthlyIncome.toLocaleString()}
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {emp.YearsAtCompany} yrs
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`font-semibold text-xs ${emp.OverTime === 'Yes' ? 'text-rose-500' : 'text-slate-400'}`}>
                            {emp.OverTime}
                          </span>
                        </td>
                        <td className="py-3 px-4 tabular-nums text-slate-700 dark:text-slate-200">
                          {emp.JobSatisfaction}/4
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              emp.Attrition === 'Yes'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30'
                                : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
                            }`}
                          >
                            {emp.Attrition}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <span>Rows per page:</span>
                <select
                  aria-label="Rows per page"
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-2 py-1 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value={12}>12</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <span className="tabular-nums ml-2">
                  {tableRows.length === 0
                    ? '0 of 0'
                    : `${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, tableRows.length)} of ${tableRows.length}`}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span className="px-2 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  Page {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 hover:bg-slate-200/50 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
