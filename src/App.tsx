import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { EmployeeDrawer } from './components/EmployeeDrawer';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import {
  computeRealKpis,
  fetchModelArtifacts,
  fetchRealDataset,
  filterLabelledEmployees,
  getDashboardEntries,
  getLabelledEmployees,
  updateEntryAttrition,
} from './utils/data';
import {
  EmployeeRecord,
  GlobalFilters,
  ModelArtifactsSummary,
  NavTab,
} from './types/attrition';
import { exportDashboardToPng, exportEmployeesToCsv } from './utils/exportUtils';
import { AnalyticsView } from './views/AnalyticsView';
import { DirectoryView } from './views/DirectoryView';
import { FinalPredictionView } from './views/FinalPredictionView';
import { ModelComparisonView } from './views/ModelComparisonView';
import { NewEmployeePredictionView } from './views/NewEmployeePredictionView';
import { OverviewView } from './views/OverviewView';

const DEFAULT_FILTERS: GlobalFilters = {
  department: 'All',
  attrition: 'All',
  overTime: 'All',
  businessTravel: 'All',
  searchQuery: '',
  selectedJobRole: null,
  selectedTenureBucket: null,
};

const VALID_TABS: NavTab[] = [
  'overview',
  'analytics',
  'directory',
  'model-comparison',
  'new-prediction',
  'final-prediction',
];

function getInitialTab(): NavTab {
  if (typeof window === 'undefined') return 'overview';
  const hash = window.location.hash.replace('#', '') as NavTab;
  return VALID_TABS.includes(hash) ? hash : 'overview';
}

export function App() {
  const [allRecords, setAllRecords] = useState<EmployeeRecord[]>([]);
  const [artifacts, setArtifacts] = useState<ModelArtifactsSummary | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isLoadingView, setIsLoadingView] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>(getInitialTab);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('pulsehr-theme');
    return saved ? saved === 'dark' : true;
  });

  const dashboardCaptureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('pulsehr-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('pulsehr-theme', 'light');
    }
  }, [darkMode]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const loadAll = useCallback(async () => {
    try {
      setDataError(null);
      const [datasetRes, modelRes] = await Promise.all([
        fetchRealDataset(),
        fetchModelArtifacts(),
      ]);
      setAllRecords(datasetRes.records);
      setArtifacts(modelRes);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Unable to load dataset from /data/Employee Attrition dataset.csv.'
      );
      setAllRecords([]);
    } finally {
      setIsInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const refreshDataset = useCallback(async () => {
    const datasetRes = await fetchRealDataset();
    setAllRecords(datasetRes.records);
  }, []);

  const labelledEmployees = useMemo(() => getLabelledEmployees(allRecords), [allRecords]);
  const dashboardEntries = useMemo(() => getDashboardEntries(allRecords), [allRecords]);

  const departments = useMemo(
    () => Array.from(new Set(labelledEmployees.map((e) => e.Department))).sort(),
    [labelledEmployees]
  );
  const travelOptions = useMemo(
    () => Array.from(new Set(labelledEmployees.map((e) => e.BusinessTravel))).sort(),
    [labelledEmployees]
  );

  const filteredLabelled = useMemo(
    () => filterLabelledEmployees(labelledEmployees, filters),
    [labelledEmployees, filters]
  );

  const kpis = useMemo(
    () => computeRealKpis(filteredLabelled, allRecords),
    [filteredLabelled, allRecords]
  );

  const handleChangeFilters = (next: Partial<GlobalFilters>) => {
    setFilters((prev) => ({ ...prev, ...next }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleSelectTab = (tab: NavTab) => {
    if (tab === activeTab) return;
    if (typeof window !== 'undefined') {
      window.location.hash = tab;
    }
    setIsLoadingView(true);
    setActiveTab(tab);
    window.setTimeout(() => {
      setIsLoadingView(false);
    }, 140);
  };

  const handleExportCsv = (rows = filteredLabelled) => {
    exportEmployeesToCsv(rows, `employee-attrition-${activeTab}.csv`);
    showToast(`Exported ${rows.length} records to CSV`);
  };

  const handleExportPng = async () => {
    if (!dashboardCaptureRef.current) return;
    try {
      setIsExportingPng(true);
      await exportDashboardToPng(dashboardCaptureRef.current, `pulsehr-${activeTab}.png`);
      showToast('Saved dashboard snapshot as PNG');
    } catch {
      showToast('Could not generate PNG snapshot');
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleUpdateOutcome = async (employeeNumber: number, outcome: 'Yes' | 'No' | '') => {
    try {
      await updateEntryAttrition(employeeNumber, outcome);
      await refreshDataset();
      setSelectedEmployee((prev) =>
        prev && prev.EmployeeNumber === employeeNumber
          ? {
              ...prev,
              Attrition: outcome,
              EntrySource: outcome === 'Yes' || outcome === 'No' ? 'original' : 'dashboard',
              isLabelled: outcome === 'Yes' || outcome === 'No',
            }
          : prev
      );
      showToast(
        outcome
          ? `Confirmed #${employeeNumber} (${outcome}) and added to Original Dataset`
          : `Moved #${employeeNumber} back to New Entries`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update attrition outcome');
    }
  };

  return (
    <div className="min-h-screen ambient-mesh flex text-slate-900 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        labelledCount={labelledEmployees.length}
        newEntriesCount={dashboardEntries.length}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          filters={filters}
          departments={departments}
          travelOptions={travelOptions}
          onChangeFilters={handleChangeFilters}
          onResetFilters={handleResetFilters}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onExportCsv={() =>
            handleExportCsv(
              activeTab === 'new-prediction' || activeTab === 'final-prediction'
                ? allRecords
                : filteredLabelled
            )
          }
          onExportPng={handleExportPng}
          isExportingPng={isExportingPng}
          filteredCount={filteredLabelled.length}
        />

        <main ref={dashboardCaptureRef} className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {dataError ? (
            <div className="glass-card rounded-2xl p-8 border border-rose-500/40 max-w-2xl mx-auto mt-10 space-y-4">
              <div className="flex items-center gap-3 text-rose-500">
                <AlertTriangle className="h-6 w-6 shrink-0" />
                <h2 className="text-lg font-bold">Real Dataset Missing or Unreadable</h2>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{dataError}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Place <code>Employee Attrition dataset.csv</code> inside the <code>/data</code> folder and retry. No fallback mock data is used.
              </p>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-400"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Retry Loading Dataset
              </button>
            </div>
          ) : isInitialLoading || isLoadingView ? (
            <LoadingSkeleton />
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  kpis={kpis}
                  filteredLabelled={filteredLabelled}
                  filters={filters}
                  darkMode={darkMode}
                  onChangeFilters={handleChangeFilters}
                  onNavigate={handleSelectTab}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsView
                  filteredLabelled={filteredLabelled}
                  filters={filters}
                  darkMode={darkMode}
                  onChangeFilters={handleChangeFilters}
                />
              )}

              {activeTab === 'directory' && (
                <DirectoryView
                  filteredLabelled={filteredLabelled}
                  dashboardEntries={dashboardEntries}
                  onSelectEmployee={setSelectedEmployee}
                  onExportCsv={(rows) => handleExportCsv(rows)}
                  onUpdateAttrition={handleUpdateOutcome}
                />
              )}

              {activeTab === 'model-comparison' && (
                <ModelComparisonView artifacts={artifacts} darkMode={darkMode} />
              )}

              {activeTab === 'new-prediction' && (
                <NewEmployeePredictionView
                  artifacts={artifacts}
                  darkMode={darkMode}
                  onSavedNewEntry={refreshDataset}
                />
              )}

              {activeTab === 'final-prediction' && (
                <FinalPredictionView
                  artifacts={artifacts}
                  darkMode={darkMode}
                  onSavedNewEntry={refreshDataset}
                />
              )}
            </>
          )}
        </main>
      </div>

      <EmployeeDrawer
        employee={selectedEmployee}
        onClose={() => setSelectedEmployee(null)}
        onUpdateAttrition={handleUpdateOutcome}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-slate-900 dark:bg-teal-500 text-white dark:text-slate-950 px-4 py-2.5 text-xs font-semibold shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
