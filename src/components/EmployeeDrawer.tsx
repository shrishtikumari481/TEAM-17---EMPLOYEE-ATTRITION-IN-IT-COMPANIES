import React from 'react';
import { Briefcase, Clock, DollarSign, MapPin, User, X } from 'lucide-react';
import { EmployeeRecord } from '../types/attrition';

interface EmployeeDrawerProps {
  employee: EmployeeRecord | null;
  onClose: () => void;
  onUpdateAttrition?: (employeeNumber: number, outcome: 'Yes' | 'No' | '') => Promise<void>;
}

export const EmployeeDrawer: React.FC<EmployeeDrawerProps> = ({
  employee,
  onClose,
  onUpdateAttrition,
}) => {
  if (!employee) return null;

  const isDashboardRow = employee.EntrySource === 'dashboard';
  const statusBadge =
    employee.Attrition === 'Yes'
      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30'
      : employee.Attrition === 'No'
        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30'
        : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30';

  const statusLabel =
    employee.Attrition === 'Yes'
      ? 'Attrition: Yes'
      : employee.Attrition === 'No'
        ? 'Attrition: No'
        : 'Pending Outcome (Predicted)';

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative z-10 w-full max-w-md h-full overflow-y-auto glass-card border-y-0 border-r-0 p-6 flex flex-col gap-5"
        aria-label="Employee profile details"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-teal-500 to-cyan-600 text-slate-950 font-bold flex items-center justify-center text-sm shadow-md">
              #{employee.EmployeeNumber}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Employee #{employee.EmployeeNumber}
                </h2>
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${statusBadge}`}>
                  {statusLabel}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {employee.JobRole} · Level {employee.JobLevel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800"
            aria-label="Close drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-3.5 py-2.5 text-xs flex items-center justify-between">
          <span className="text-slate-500 dark:text-slate-400">Entry Source</span>
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            {isDashboardRow ? `Dashboard (${employee.EntryTimestamp.slice(0, 10)})` : 'Original Dataset'}
          </span>
        </div>

        {isDashboardRow && (
          <div className="rounded-2xl bg-teal-500/10 border border-teal-500/25 p-4 space-y-2 text-xs">
            <p className="font-bold text-teal-700 dark:text-teal-300 uppercase tracking-wider text-[11px]">
              Saved Model Estimates
            </p>
            <div className="flex justify-between">
              <span>Logistic Regression:</span>
              <strong className="tabular-nums">
                {employee.PredictedAttrition_LR} ({(Number(employee.PredictedProbability_LR) * 100).toFixed(1)}%)
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Tuned Random Forest (t={employee.RF_Threshold}):</span>
              <strong className="tabular-nums">
                {employee.PredictedAttrition_RF} ({(Number(employee.PredictedProbability_RF) * 100).toFixed(1)}%)
              </strong>
            </div>
            {onUpdateAttrition && (
              <div className="pt-2 border-t border-teal-500/20 flex items-center justify-between gap-2">
                <span className="text-slate-600 dark:text-slate-300">Update real outcome:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateAttrition(employee.EmployeeNumber, 'Yes')}
                    className="rounded-lg bg-rose-500/20 text-rose-700 dark:text-rose-200 px-2.5 py-1 font-semibold hover:bg-rose-500/30"
                  >
                    Mark Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateAttrition(employee.EmployeeNumber, 'No')}
                    className="rounded-lg bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 px-2.5 py-1 font-semibold hover:bg-emerald-500/30"
                  >
                    Mark No
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Briefcase className="h-3.5 w-3.5 text-teal-500" /> Department
            </span>
            <p className="font-semibold text-slate-800 dark:text-slate-100">{employee.Department}</p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <User className="h-3.5 w-3.5 text-teal-500" /> Age / Gender
            </span>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              {employee.Age} yrs · {employee.Gender}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <DollarSign className="h-3.5 w-3.5 text-teal-500" /> Monthly Income
            </span>
            <p className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
              ${employee.MonthlyIncome.toLocaleString()} ({employee.salaryBand})
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-teal-500" /> Tenure / OverTime
            </span>
            <p className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
              {employee.YearsAtCompany} yrs · {employee.OverTime}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 text-teal-500" /> Travel / Commute
            </span>
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              {employee.BusinessTravel.replace(/_/g, ' ')} · {employee.DistanceFromHome} km
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3 space-y-1">
            <span className="text-slate-500 dark:text-slate-400 block">Satisfaction / WLB</span>
            <p className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
              Job {employee.JobSatisfaction}/4 · Env {employee.EnvironmentSatisfaction}/4 · WLB {employee.WorkLifeBalance}/4
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-1.5 text-xs">
          <p className="font-semibold text-slate-700 dark:text-slate-200">Career & Tenure Timeline</p>
          <div className="grid grid-cols-2 gap-y-1 text-slate-500 dark:text-slate-400">
            <span>Total Working Years:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-right tabular-nums">{employee.TotalWorkingYears} yrs</span>
            <span>Years in Current Role:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-right tabular-nums">{employee.YearsInCurrentRole} yrs</span>
            <span>Years Since Promotion:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-right tabular-nums">{employee.YearsSinceLastPromotion} yrs</span>
            <span>Years With Manager:</span>
            <span className="font-semibold text-slate-800 dark:text-slate-100 text-right tabular-nums">{employee.YearsWithCurrManager} yrs</span>
          </div>
        </div>
      </aside>
    </div>
  );
};
