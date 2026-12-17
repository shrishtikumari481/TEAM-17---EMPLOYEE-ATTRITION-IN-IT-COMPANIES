import React from 'react';
import {
  Camera,
  Download,
  Filter,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { GlobalFilters } from '../types/attrition';

interface TopBarProps {
  filters: GlobalFilters;
  departments: string[];
  travelOptions: string[];
  onChangeFilters: (next: Partial<GlobalFilters>) => void;
  onResetFilters: () => void;
  darkMode: boolean;
  onToggleTheme: () => void;
  onOpenMobileMenu: () => void;
  onExportCsv: () => void;
  onExportPng: () => void;
  isExportingPng: boolean;
  filteredCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  filters,
  departments,
  travelOptions,
  onChangeFilters,
  onResetFilters,
  darkMode,
  onToggleTheme,
  onOpenMobileMenu,
  onExportCsv,
  onExportPng,
  isExportingPng,
  filteredCount,
}) => {
  const hasActiveFilters =
    filters.department !== 'All' ||
    filters.attrition !== 'All' ||
    filters.overTime !== 'All' ||
    filters.businessTravel !== 'All' ||
    filters.searchQuery.trim() !== '' ||
    filters.selectedJobRole !== null ||
    filters.selectedTenureBucket !== null;

  return (
    <header className="sticky top-0 z-30 glass-card border-x-0 border-t-0 px-4 sm:px-6 py-3.5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={filters.searchQuery}
                onChange={(e) => onChangeFilters({ searchQuery: e.target.value })}
                placeholder="Search EmployeeNumber, JobRole, Department..."
                aria-label="Global search"
                className="w-full rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/70 pl-9 pr-8 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/50 transition-shadow"
              />
              {filters.searchQuery && (
                <button
                  type="button"
                  onClick={() => onChangeFilters({ searchQuery: '' })}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50 hover:text-teal-600 dark:hover:text-teal-300 transition-colors"
              title="Export filtered records to CSV"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={onExportPng}
              disabled={isExportingPng}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50 hover:text-teal-600 dark:hover:text-teal-300 transition-colors disabled:opacity-50"
              title="Download snapshot of current view as PNG"
            >
              <Camera className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isExportingPng ? 'Capturing...' : 'Export PNG'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-white/70 dark:bg-slate-900/70 text-slate-700 dark:text-amber-300 hover:border-teal-500/50 transition-colors"
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              <Filter className="h-3.5 w-3.5 text-teal-500" />
              Filters (Labelled EDA):
            </span>

            <select
              aria-label="Department filter"
              value={filters.department}
              onChange={(e) => onChangeFilters({ department: e.target.value })}
              className="rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50"
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              aria-label="Attrition filter"
              value={filters.attrition}
              onChange={(e) => onChangeFilters({ attrition: e.target.value as GlobalFilters['attrition'] })}
              className="rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50"
            >
              <option value="All">All Outcomes</option>
              <option value="Yes">Attrition: Yes</option>
              <option value="No">Attrition: No</option>
            </select>

            <select
              aria-label="Overtime filter"
              value={filters.overTime}
              onChange={(e) => onChangeFilters({ overTime: e.target.value as GlobalFilters['overTime'] })}
              className="rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50"
            >
              <option value="All">OverTime: All</option>
              <option value="Yes">OverTime: Yes</option>
              <option value="No">OverTime: No</option>
            </select>

            <select
              aria-label="Business travel filter"
              value={filters.businessTravel}
              onChange={(e) => onChangeFilters({ businessTravel: e.target.value })}
              className="rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50"
            >
              <option value="All">All Travel</option>
              {travelOptions.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>

            {filters.selectedJobRole && (
              <button
                type="button"
                onClick={() => onChangeFilters({ selectedJobRole: null })}
                className="inline-flex items-center gap-1 rounded-full bg-teal-500/15 border border-teal-500/30 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:text-teal-300"
              >
                Role: {filters.selectedJobRole}
                <X className="h-3 w-3" />
              </button>
            )}

            {filters.selectedTenureBucket && (
              <button
                type="button"
                onClick={() => onChangeFilters({ selectedTenureBucket: null })}
                className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300"
              >
                Tenure: {filters.selectedTenureBucket}
                <X className="h-3 w-3" />
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            Showing <strong className="text-slate-800 dark:text-slate-200">{filteredCount.toLocaleString()}</strong> labelled records
          </span>
        </div>
      </div>
    </header>
  );
};
