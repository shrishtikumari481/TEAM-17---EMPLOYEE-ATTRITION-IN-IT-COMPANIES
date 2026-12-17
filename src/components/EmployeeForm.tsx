import React from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { ModelArtifactsSummary } from '../types/attrition';

export const MAX_MONTHLY_INCOME = 100_000_000; // 10 Cr (10,00,00,000)

export function buildDefaultEmployeeForm(artifacts: ModelArtifactsSummary): Record<string, string | number> {
  const ns = artifacts.numericStats;
  const cs = artifacts.categoricalStats;
  return {
    Age: Math.round(ns.Age.median),
    Gender: cs.Gender.mode,
    Department: cs.Department.mode,
    JobRole: cs.JobRole.mode,
    JobLevel: Math.round(ns.JobLevel.median),
    MonthlyIncome: Math.round(ns.MonthlyIncome.median),
    OverTime: 'No',
    JobSatisfaction: Math.round(ns.JobSatisfaction.median),
    EnvironmentSatisfaction: Math.round(ns.EnvironmentSatisfaction.median),
    WorkLifeBalance: Math.round(ns.WorkLifeBalance.median),
    YearsAtCompany: Math.round(ns.YearsAtCompany.median),
    YearsInCurrentRole: Math.round(ns.YearsInCurrentRole.median),
    YearsWithCurrManager: Math.round(ns.YearsWithCurrManager.median),
    TotalWorkingYears: Math.round(ns.TotalWorkingYears.median),
    YearsSinceLastPromotion: Math.round(ns.YearsSinceLastPromotion.median),
    BusinessTravel: cs.BusinessTravel.mode,
    DistanceFromHome: Math.round(ns.DistanceFromHome.median),
  };
}

export function validateEmployeeForm(
  form: Record<string, string | number>,
  artifacts: ModelArtifactsSummary | null
): string[] {
  if (!artifacts || Object.keys(form).length === 0) return [];
  const errs: string[] = [];
  const age = Number(form.Age);
  const totalWork = Number(form.TotalWorkingYears);
  const yearsAtCo = Number(form.YearsAtCompany);
  const yearsRole = Number(form.YearsInCurrentRole);
  const yearsMgr = Number(form.YearsWithCurrManager);
  const yearsPromo = Number(form.YearsSinceLastPromotion);

  if (yearsRole > yearsAtCo) errs.push('YearsInCurrentRole must be ≤ YearsAtCompany.');
  if (yearsMgr > yearsAtCo) errs.push('YearsWithCurrManager must be ≤ YearsAtCompany.');
  if (yearsPromo > yearsAtCo) errs.push('YearsSinceLastPromotion must be ≤ YearsAtCompany.');
  if (yearsAtCo > totalWork) errs.push('YearsAtCompany must be ≤ TotalWorkingYears.');
  if (totalWork > age - 14) errs.push('TotalWorkingYears must be consistent with Age (≤ Age - 14).');
  const incomeVal = Number(form.MonthlyIncome);
  if (!Number.isFinite(incomeVal) || incomeVal < 1 || incomeVal > MAX_MONTHLY_INCOME) {
    errs.push(`MonthlyIncome must be between 1 and ${MAX_MONTHLY_INCOME.toLocaleString()} (10 Cr).`);
  }
  return errs;
}

interface EmployeeFormProps {
  artifacts: ModelArtifactsSummary;
  form: Record<string, string | number>;
  onChangeField: (key: string, value: string | number) => void;
  onSubmit: (e: React.FormEvent) => void;
  validationErrors: string[];
  serverError: string | null;
  isSubmitting: boolean;
  submitLabel: string;
  submittingLabel: string;
  helperText: React.ReactNode;
}

export const EmployeeForm: React.FC<EmployeeFormProps> = ({
  artifacts,
  form,
  onChangeField,
  onSubmit,
  validationErrors,
  serverError,
  isSubmitting,
  submitLabel,
  submittingLabel,
  helperText,
}) => {
  const ns = artifacts.numericStats;
  const cs = artifacts.categoricalStats;

  const autoFilledCols = Object.keys(ns)
    .concat(Object.keys(cs))
    .filter((col) => !artifacts.formFields.includes(col));

  return (
    <form onSubmit={onSubmit} className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Age ({ns.Age.min}–{ns.Age.max})
          </span>
          <input
            type="number"
            min={ns.Age.min}
            max={ns.Age.max}
            value={form.Age ?? ''}
            onChange={(e) => onChangeField('Age', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Gender</span>
          <select
            value={form.Gender ?? ''}
            onChange={(e) => onChangeField('Gender', e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {cs.Gender.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Department</span>
          <select
            value={form.Department ?? ''}
            onChange={(e) => onChangeField('Department', e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {cs.Department.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Job Role</span>
          <select
            value={form.JobRole ?? ''}
            onChange={(e) => onChangeField('JobRole', e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {cs.JobRole.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Job Level ({ns.JobLevel.min}–{ns.JobLevel.max})
          </span>
          <select
            value={form.JobLevel ?? 1}
            onChange={(e) => onChangeField('JobLevel', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {[1, 2, 3, 4, 5].map((lv) => (
              <option key={lv} value={lv}>Level {lv}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Monthly Income (1 – 10,00,00,000 / 10 Cr)
          </span>
          <input
            type="number"
            min={1}
            max={MAX_MONTHLY_INCOME}
            step={1}
            value={form.MonthlyIncome ?? ''}
            onChange={(e) => onChangeField('MonthlyIncome', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">OverTime</span>
          <select
            value={form.OverTime ?? 'No'}
            onChange={(e) => onChangeField('OverTime', e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {cs.OverTime.options.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Business Travel</span>
          <select
            value={form.BusinessTravel ?? ''}
            onChange={(e) => onChangeField('BusinessTravel', e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            {cs.BusinessTravel.options.map((o) => (
              <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Job Satisfaction (1–4)
          </span>
          <select
            value={form.JobSatisfaction ?? 3}
            onChange={(e) => onChangeField('JobSatisfaction', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            <option value={1}>1 · Low</option>
            <option value={2}>2 · Medium</option>
            <option value={3}>3 · High</option>
            <option value={4}>4 · Very High</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Environment Satisfaction (1–4)
          </span>
          <select
            value={form.EnvironmentSatisfaction ?? 3}
            onChange={(e) => onChangeField('EnvironmentSatisfaction', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            <option value={1}>1 · Low</option>
            <option value={2}>2 · Medium</option>
            <option value={3}>3 · High</option>
            <option value={4}>4 · Very High</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Work-Life Balance (1–4)
          </span>
          <select
            value={form.WorkLifeBalance ?? 3}
            onChange={(e) => onChangeField('WorkLifeBalance', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
          >
            <option value={1}>1 · Bad</option>
            <option value={2}>2 · Good</option>
            <option value={3}>3 · Better</option>
            <option value={4}>4 · Best</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Distance From Home ({ns.DistanceFromHome.min}–{ns.DistanceFromHome.max} km)
          </span>
          <input
            type="number"
            min={ns.DistanceFromHome.min}
            max={ns.DistanceFromHome.max}
            value={form.DistanceFromHome ?? ''}
            onChange={(e) => onChangeField('DistanceFromHome', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Total Working Years ({ns.TotalWorkingYears.min}–{ns.TotalWorkingYears.max})
          </span>
          <input
            type="number"
            min={ns.TotalWorkingYears.min}
            max={ns.TotalWorkingYears.max}
            value={form.TotalWorkingYears ?? ''}
            onChange={(e) => onChangeField('TotalWorkingYears', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Years at Company ({ns.YearsAtCompany.min}–{ns.YearsAtCompany.max})
          </span>
          <input
            type="number"
            min={ns.YearsAtCompany.min}
            max={ns.YearsAtCompany.max}
            value={form.YearsAtCompany ?? ''}
            onChange={(e) => onChangeField('YearsAtCompany', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Years in Current Role ({ns.YearsInCurrentRole.min}–{ns.YearsInCurrentRole.max})
          </span>
          <input
            type="number"
            min={ns.YearsInCurrentRole.min}
            max={ns.YearsInCurrentRole.max}
            value={form.YearsInCurrentRole ?? ''}
            onChange={(e) => onChangeField('YearsInCurrentRole', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Years Since Promotion ({ns.YearsSinceLastPromotion.min}–{ns.YearsSinceLastPromotion.max})
          </span>
          <input
            type="number"
            min={ns.YearsSinceLastPromotion.min}
            max={ns.YearsSinceLastPromotion.max}
            value={form.YearsSinceLastPromotion ?? ''}
            onChange={(e) => onChangeField('YearsSinceLastPromotion', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Years With Current Manager ({ns.YearsWithCurrManager.min}–{ns.YearsWithCurrManager.max})
          </span>
          <input
            type="number"
            min={ns.YearsWithCurrManager.min}
            max={ns.YearsWithCurrManager.max}
            value={form.YearsWithCurrManager ?? ''}
            onChange={(e) => onChangeField('YearsWithCurrManager', Number(e.target.value))}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 px-3 py-2"
            required
          />
        </label>
      </div>

      <div className="rounded-xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
        <Info className="h-4 w-4 text-teal-500 shrink-0 mt-0.5" />
        <span>
          Additional model features not in the 17-field form (<strong>{autoFilledCols.join(', ')}</strong>) are automatically filled with the labelled dataset&apos;s <strong>median</strong> (numeric) or <strong>mode</strong> (categorical).
        </span>
      </div>

      {(validationErrors.length > 0 || serverError) && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/15 border border-rose-500/35 px-4 py-3 text-xs font-medium text-rose-700 dark:text-rose-200 flex items-start gap-2"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{serverError || validationErrors.join(' ')}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
        <button
          type="submit"
          disabled={isSubmitting || validationErrors.length > 0}
          className="rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 px-6 py-3 text-xs sm:text-sm font-extrabold tracking-wide text-slate-950 shadow-lg shadow-teal-500/25 hover:brightness-105 transition-all disabled:opacity-50"
        >
          {isSubmitting ? submittingLabel : submitLabel}
        </button>
      </div>
    </form>
  );
};
