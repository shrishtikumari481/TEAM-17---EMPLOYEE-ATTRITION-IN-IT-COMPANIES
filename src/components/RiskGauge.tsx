import React from 'react';

interface RiskGaugeProps {
  title: string;
  probability: number;
  predictedLabel: 'Yes' | 'No';
  thresholdNote: string;
  positiveText?: string;
  negativeText?: string;
}

export const RiskGauge: React.FC<RiskGaugeProps> = ({
  title,
  probability,
  predictedLabel,
  thresholdNote,
  positiveText = 'Likely to leave',
  negativeText = 'Likely to stay',
}) => {
  const pct = Number((probability * 100).toFixed(1));
  const color = pct >= 45 ? '#f43f5e' : pct >= 20 ? '#f59e0b' : '#14b8a6';
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.min(100, pct) / 100) * circumference;

  return (
    <div className="rounded-2xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 p-4 flex flex-col items-center text-center gap-2">
      <p className="text-xs font-bold text-slate-700 dark:text-slate-200">{title}</p>
      <div className="relative h-32 w-32 flex items-center justify-center">
        <svg className="h-32 w-32 -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-slate-200 dark:text-slate-800"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 300ms ease' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {pct}%
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400">Est. Probability</span>
        </div>
      </div>
      <span
        className={`rounded-full px-3 py-0.5 text-xs font-bold ${
          predictedLabel === 'Yes'
            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30'
            : 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30'
        }`}
      >
        {predictedLabel === 'Yes' ? positiveText : negativeText}
      </span>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{thresholdNote}</p>
    </div>
  );
};
