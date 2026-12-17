import React from 'react';
import {
  Activity,
  Award,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  LayoutDashboard,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { NavTab } from '../types/attrition';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  labelledCount: number;
  newEntriesCount: number;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'overview', label: 'Overview', description: 'Real dataset KPIs & pulse', icon: LayoutDashboard },
  { id: 'analytics', label: 'Workforce Analytics', description: 'Roles, travel & matrix', icon: BarChart3 },
  { id: 'directory', label: 'Employee Directory', description: 'Roster & new entries', icon: Users },
  { id: 'model-comparison', label: 'Model Comparison', description: 'LR vs Initial & Tuned RF', icon: GitCompareArrows },
  { id: 'new-prediction', label: 'New Employee Prediction', description: 'Predict, SHAP & save CSV', icon: UserPlus },
  { id: 'final-prediction', label: 'Final Prediction (Best Model)', description: 'Auto-select best & explain', icon: Award },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  labelledCount,
  newEntriesCount,
}) => {
  const sidebarBody = (
    <div className="flex flex-col h-full justify-between py-5 px-3">
      <div className="space-y-6">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between px-2'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-teal-400 to-cyan-600 flex items-center justify-center shadow-lg shadow-teal-500/25 shrink-0">
              <Activity className="h-5 w-5 text-slate-950 stroke-[2.4]" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  Pulse<span className="text-teal-500">HR</span>
                </h1>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                  Employee Attrition Analytics
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Dashboard views">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-teal-500/20 to-cyan-500/10 text-teal-700 dark:text-teal-300 border border-teal-500/35 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/60 border border-transparent'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-teal-500 dark:text-teal-300' : ''}`} />
                {!collapsed && (
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate flex items-center justify-between gap-2">
                      <span className="truncate">{item.label}</span>
                      {item.id === 'directory' && newEntriesCount > 0 && (
                        <span className="rounded-full bg-teal-500/20 text-teal-700 dark:text-teal-300 px-1.5 py-0.2 text-[10px] font-bold tabular-nums">
                          +{newEntriesCount}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.description}
                    </p>
                  </div>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3">
        {!collapsed && (
          <div className="rounded-xl bg-slate-900/5 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">Real CSV (/data)</span>
              <span className="inline-flex items-center gap-1.5 text-teal-600 dark:text-teal-400 font-semibold">
                <span className="h-2 w-2 rounded-full bg-teal-400 animate-pulse" />
                Live
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {labelledCount.toLocaleString()} labelled · {newEntriesCount} new entries
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/50 dark:hover:bg-slate-800/60 transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <><ChevronLeft className="h-4 w-4" /><span>Collapse Sidebar</span></>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 glass-card border-y-0 border-l-0 transition-all duration-200 ${
          collapsed ? 'w-[78px]' : 'w-[266px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarBody}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full glass-card border-y-0 border-l-0 z-10">
            {sidebarBody}
          </aside>
        </div>
      )}
    </>
  );
};
