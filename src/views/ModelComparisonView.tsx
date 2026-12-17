import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, GitCompareArrows, Info } from 'lucide-react';
import { ModelArtifactsSummary, ModelMetricEntry } from '../types/attrition';

interface ModelComparisonViewProps {
  artifacts: ModelArtifactsSummary | null;
  darkMode: boolean;
}

type MetricViewMode = 'all' | 'detection' | 'accuracy-auc';

const ConfusionMatrixCard: React.FC<{ model: ModelMetricEntry; accentColor: string }> = ({
  model,
  accentColor,
}) => {
  const { tn, fp, fn, tp } = model.confusionMatrix;
  const total = tn + fp + fn + tp;
  const cellBg = (val: number, isCorrect: boolean) => {
    const ratio = total > 0 ? val / total : 0;
    if (isCorrect) {
      return ratio > 0.5
        ? 'bg-teal-500/30 border-teal-500/45 text-teal-900 dark:text-teal-100'
        : 'bg-teal-500/18 border-teal-500/30 text-teal-800 dark:text-teal-200';
    }
    return ratio > 0.12
      ? 'bg-rose-500/28 border-rose-500/45 text-rose-900 dark:text-rose-100'
      : 'bg-amber-500/18 border-amber-500/30 text-amber-900 dark:text-amber-100';
  };

  return (
    <div className="glass-card rounded-2xl p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900 dark:text-white">{model.name}</h4>
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: accentColor }}
        />
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Test split: {total} rows · Threshold = {model.threshold.toFixed(2)}
      </p>

      <div className="grid grid-cols-3 gap-1.5 text-center text-xs">
        <div />
        <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 py-1">
          Pred: No
        </div>
        <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 py-1">
          Pred: Yes
        </div>

        <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 flex items-center justify-end pr-2">
          Actual: No
        </div>
        <div className={`rounded-xl border p-3 ${cellBg(tn, true)}`}>
          <div className="text-lg font-extrabold tabular-nums">{tn}</div>
          <div className="text-[10px] opacity-80">TN</div>
        </div>
        <div className={`rounded-xl border p-3 ${cellBg(fp, false)}`}>
          <div className="text-lg font-extrabold tabular-nums">{fp}</div>
          <div className="text-[10px] opacity-80">FP</div>
        </div>

        <div className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400 flex items-center justify-end pr-2">
          Actual: Yes
        </div>
        <div className={`rounded-xl border p-3 ${cellBg(fn, false)}`}>
          <div className="text-lg font-extrabold tabular-nums">{fn}</div>
          <div className="text-[10px] opacity-80">FN (Missed)</div>
        </div>
        <div className={`rounded-xl border p-3 ${cellBg(tp, true)}`}>
          <div className="text-lg font-extrabold tabular-nums">{tp}</div>
          <div className="text-[10px] opacity-80">TP (Caught)</div>
        </div>
      </div>
    </div>
  );
};

export const ModelComparisonView: React.FC<ModelComparisonViewProps> = ({
  artifacts,
  darkMode,
}) => {
  const [metricView, setMetricView] = useState<MetricViewMode>('all');

  if (!artifacts) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading trained model evaluation artifacts...
      </div>
    );
  }

  const { logisticRegression: lr, initialRandomForest: initRf, tunedRandomForest: tunedRf } =
    artifacts.metrics;

  const axisTickColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const tooltipStyle = {
    backgroundColor: darkMode ? 'rgba(10, 18, 38, 0.94)' : 'rgba(255, 255, 255, 0.96)',
    borderColor: darkMode ? 'rgba(45, 212, 191, 0.35)' : 'rgba(148, 163, 184, 0.35)',
    borderRadius: '12px',
    fontSize: '12px',
    color: darkMode ? '#f8fafc' : '#0f172a',
  };

  const allMetricRows = [
    { metric: 'Accuracy', lr: lr.accuracy, initRf: initRf.accuracy, tunedRf: tunedRf.accuracy },
    { metric: 'Precision', lr: lr.precision, initRf: initRf.precision, tunedRf: tunedRf.precision },
    { metric: 'Recall', lr: lr.recall, initRf: initRf.recall, tunedRf: tunedRf.recall },
    { metric: 'F1 Score', lr: lr.f1, initRf: initRf.f1, tunedRf: tunedRf.f1 },
    { metric: 'ROC-AUC', lr: lr.rocAuc, initRf: initRf.rocAuc, tunedRf: tunedRf.rocAuc },
  ];

  const visibleMetricRows =
    metricView === 'detection'
      ? allMetricRows.filter((r) => ['Recall', 'Precision', 'F1 Score'].includes(r.metric))
      : metricView === 'accuracy-auc'
        ? allMetricRows.filter((r) => ['Accuracy', 'ROC-AUC'].includes(r.metric))
        : allMetricRows;

  // Merge LR & RF ROC curves onto a uniform FPR grid (0..1) for crisp multi-line plotting
  const interpolateTpr = (curve: { fpr: number; tpr: number }[], targetFpr: number) => {
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i];
      const b = curve[i + 1];
      if (targetFpr >= a.fpr && targetFpr <= b.fpr) {
        if (b.fpr === a.fpr) return b.tpr;
        const ratio = (targetFpr - a.fpr) / (b.fpr - a.fpr);
        return Number((a.tpr + ratio * (b.tpr - a.tpr)).toFixed(3));
      }
    }
    return curve[curve.length - 1]?.tpr ?? 1;
  };

  const rocGridData = Array.from({ length: 21 }, (_, idx) => {
    const fpr = Number((idx * 0.05).toFixed(2));
    return {
      fpr,
      lrTpr: Number((interpolateTpr(lr.rocCurve, fpr) * 100).toFixed(1)),
      rfTpr: Number((interpolateTpr(initRf.rocCurve, fpr) * 100).toFixed(1)),
      baseline: Number((fpr * 100).toFixed(1)),
    };
  });

  const modelCards = [
    { data: lr, tag: 'Baseline Linear Model', accent: 'border-teal-500/35' },
    { data: initRf, tag: 'Default Cutoff (0.50)', accent: 'border-amber-500/35' },
    { data: tunedRf, tag: `Threshold Tuned (${tunedRf.threshold.toFixed(2)})`, accent: 'border-sky-500/35' },
  ];

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <GitCompareArrows className="h-6 w-6 text-teal-500" />
            Model Comparison: Logistic Regression vs. Random Forest
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Evaluated on stratified 80/20 test split ({artifacts.testCount} employees, {artifacts.testPositiveCount} actual exits) from real model artifacts.
          </p>
        </div>

        {/* Metric View Selector */}
        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70 p-1">
          {[
            { id: 'all', label: 'All 5 Metrics' },
            { id: 'detection', label: 'Recall / Precision / F1' },
            { id: 'accuracy-auc', label: 'Accuracy & ROC-AUC' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMetricView(opt.id as MetricViewMode)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                metricView === opt.id
                  ? 'bg-teal-500 text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:text-teal-500'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Model Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {modelCards.map(({ data, tag, accent }) => (
          <div key={data.name} className={`glass-card rounded-2xl p-5 border ${accent} space-y-4`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  {tag}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {data.name}
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2 text-center">
              {[
                { label: 'Acc', val: `${data.accuracy}%` },
                { label: 'Prec', val: `${data.precision}%` },
                { label: 'Recall', val: `${data.recall}%` },
                { label: 'F1', val: `${data.f1}%` },
                { label: 'AUC', val: `${data.rocAuc}%` },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 py-2 px-1"
                >
                  <p className="text-[10px] font-semibold uppercase text-slate-500 dark:text-slate-400">
                    {m.label}
                  </p>
                  <p className="text-xs sm:text-sm font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                    {m.val}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Grouped Bar Chart + ROC Curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              LR vs. Initial RF vs. Tuned RF Metrics (%)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hover bars for exact test-split percentages
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={visibleMetricRows} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="metric" tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="lr" name="Logistic Regression" fill="#14b8a6" radius={[5, 5, 0, 0]} barSize={20} />
                <Bar dataKey="initRf" name="Initial RF (t=0.50)" fill="#f59e0b" radius={[5, 5, 0, 0]} barSize={20} />
                <Bar dataKey="tunedRf" name={`Tuned RF (t=${tunedRf.threshold.toFixed(2)})`} fill="#38bdf8" radius={[5, 5, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ROC Curves (Probability Ranking)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              True Positive Rate vs. False Positive Rate (Initial & Tuned RF share the RF probability ranking)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rocGridData} margin={{ top: 10, right: 14, left: -8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="fpr"
                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(v) => `False Positive Rate: ${Math.round(Number(v) * 100)}%`}
                  formatter={(v: number, name: string) => [`${v}%`, name]}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine
                  segment={[{ x: 0, y: 0 }, { x: 1, y: 100 }]}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                />
                <Line
                  type="monotone"
                  dataKey="lrTpr"
                  name={`Logistic Regression (AUC ${lr.rocAuc}%)`}
                  stroke="#14b8a6"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="rfTpr"
                  name={`Random Forest (AUC ${initRf.rocAuc}%)`}
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Confusion Matrix Heatmaps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ConfusionMatrixCard model={lr} accentColor="#14b8a6" />
        <ConfusionMatrixCard model={initRf} accentColor="#f59e0b" />
        <ConfusionMatrixCard model={tunedRf} accentColor="#38bdf8" />
      </div>

      {/* Honest Summary */}
      <div className="glass-card rounded-2xl p-5 sm:p-6 border border-teal-500/30 space-y-3">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-teal-500" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Honest Model Trade-Off Summary (No Accuracy-Only Winner)
          </h3>
        </div>
        <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
          <li>
            <strong>Logistic Regression leads on Recall ({lr.recall}%), F1 ({lr.f1}%), and ROC-AUC ({lr.rocAuc}%)</strong> compared to Initial Random Forest, catching <strong>{lr.confusionMatrix.tp} of {artifacts.testPositiveCount}</strong> departing employees in the test split.
          </li>
          <li>
            <strong>Initial Random Forest (t = 0.50) achieves the highest raw Accuracy ({initRf.accuracy}%)</strong>, but on an imbalanced workforce dataset (~16% attrition), predicting &ldquo;No&rdquo; almost everywhere yields only <strong>{initRf.recall}% Recall</strong> ({initRf.confusionMatrix.tp} caught, {initRf.confusionMatrix.fn} missed).
          </li>
          <li>
            <strong>Threshold tuning on Random Forest (t = 0.50 → t = {tunedRf.threshold.toFixed(2)}) improved RF Recall from {initRf.recall}% to {tunedRf.recall}%</strong> and F1 from {initRf.f1}% to {tunedRf.f1}%, reducing missed exits from {initRf.confusionMatrix.fn} down to {tunedRf.confusionMatrix.fn}.
          </li>
          <li className="flex items-start gap-2 list-none -ml-5 pt-1 text-amber-700 dark:text-amber-300 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              <strong>Why Recall matters:</strong> When HR wants to identify employees at risk of leaving before they resign, a False Negative (missing someone who leaves) carries high hiring and knowledge-loss cost, whereas a False Positive simply triggers a low-cost retention check-in. Therefore, accuracy alone is misleading.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};
