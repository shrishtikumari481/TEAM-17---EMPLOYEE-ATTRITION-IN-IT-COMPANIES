import React from 'react';
import { ArrowDownRight, ArrowUpRight, LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle: string;
  delta?: number;
  deltaLabel?: string;
  /** When true, negative deltas are positive outcomes (e.g. lower attrition rate). */
  lowerIsBetter?: boolean;
  icon: LucideIcon;
  accent?: 'teal' | 'cyan' | 'amber' | 'rose' | 'indigo';
  onClick?: () => void;
}

const ACCENT_STYLES: Record<NonNullable<KpiCardProps['accent']>, string> = {
  teal: 'from-teal-500/20 to-emerald-500/5 text-teal-600 dark:text-teal-300 border-teal-500/25',
  cyan: 'from-sky-500/20 to-cyan-500/5 text-sky-600 dark:text-sky-300 border-sky-500/25',
  amber: 'from-amber-500/20 to-orange-500/5 text-amber-600 dark:text-amber-300 border-amber-500/25',
  rose: 'from-rose-500/20 to-pink-500/5 text-rose-600 dark:text-rose-300 border-rose-500/25',
  indigo: 'from-indigo-500/20 to-violet-500/5 text-indigo-600 dark:text-indigo-300 border-indigo-500/25',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  subtitle,
  delta,
  deltaLabel = 'vs prior period',
  lowerIsBetter = false,
  icon: Icon,
  accent = 'teal',
  onClick,
}) => {
  const hasDelta = typeof delta === 'number' && !Number.isNaN(delta);
  const isUp = (delta ?? 0) > 0;
  const isPositiveOutcome = lowerIsBetter ? !isUp : isUp;

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`glass-card glass-card-hover rounded-2xl p-5 flex flex-col justify-between gap-3 ${
        onClick ? 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-teal-500/60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
            {value}
          </p>
        </div>
        <div
          className={`h-11 w-11 rounded-xl bg-gradient-to-br border flex items-center justify-center shrink-0 ${ACCENT_STYLES[accent]}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
        {hasDelta ? (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
              delta === 0
                ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                : isPositiveOutcome
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
            }`}
          >
            {isUp ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {delta > 0 ? `+${delta}%` : `${delta}%`}
          </span>
        ) : (
          <span className="text-xs font-medium text-teal-600 dark:text-teal-400">Live</span>
        )}
        <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
          {hasDelta ? deltaLabel : subtitle}
        </span>
      </div>
      {hasDelta && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-1 truncate">{subtitle}</p>
      )}
    </div>
  );
};
