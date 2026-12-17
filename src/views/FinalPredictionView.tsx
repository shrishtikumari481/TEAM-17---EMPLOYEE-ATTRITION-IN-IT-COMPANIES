import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Database,
  Download,
  HelpCircle,
  Scale,
  Sparkles,
} from 'lucide-react';
import {
  EmployeeForm,
  buildDefaultEmployeeForm,
  validateEmployeeForm,
} from '../components/EmployeeForm';
import { RiskGauge } from '../components/RiskGauge';
import {
  predictEmployeeOnly,
  submitNewEmployeePrediction,
} from '../utils/data';
import {
  ModelArtifactsSummary,
  PredictionSaveResponse,
  SinglePredictionResult,
} from '../types/attrition';

type SelectionCriterion = 'f1' | 'recall' | 'rocAuc' | 'accuracy';

const CRITERION_LABELS: Record<SelectionCriterion, string> = {
  f1: 'F1-score',
  recall: 'Recall',
  rocAuc: 'ROC-AUC',
  accuracy: 'Accuracy',
};

interface FinalPredictionViewProps {
  artifacts: ModelArtifactsSummary | null;
  darkMode: boolean;
  onSavedNewEntry: () => Promise<void>;
}

export const FinalPredictionView: React.FC<FinalPredictionViewProps> = ({
  artifacts,
  darkMode,
  onSavedNewEntry,
}) => {
  const [criterion, setCriterion] = useState<SelectionCriterion>('f1');
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [isPredicting, setIsPredicting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<SinglePredictionResult | null>(null);
  const [savedReceipt, setSavedReceipt] = useState<PredictionSaveResponse | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!artifacts) return;
    setForm(buildDefaultEmployeeForm(artifacts));
  }, [artifacts]);

  const validationErrors = useMemo(
    () => validateEmployeeForm(form, artifacts),
    [form, artifacts]
  );

  // Determine best model between Logistic Regression and Tuned Random Forest using chosen criterion
  const selection = useMemo(() => {
    if (!artifacts) return null;
    const lr = artifacts.metrics.logisticRegression;
    const rf = artifacts.metrics.tunedRandomForest;
    const rfHasAuc = typeof rf.rocAuc === 'number' && Number.isFinite(rf.rocAuc);

    if (criterion === 'rocAuc' && !rfHasAuc) {
      return {
        winner: 'lr' as const,
        winnerName: lr.name,
        criterionLabel: CRITERION_LABELS[criterion],
        excludedRfForAuc: true,
        lr,
        rf,
      };
    }

    const lrVal = lr[criterion];
    const rfVal = rf[criterion];
    const winner = lrVal >= rfVal ? ('lr' as const) : ('rf' as const);
    return {
      winner,
      winnerName: winner === 'lr' ? lr.name : rf.name,
      criterionLabel: CRITERION_LABELS[criterion],
      excludedRfForAuc: false,
      lr,
      rf,
    };
  }, [artifacts, criterion]);

  // Build waterfall plot strictly for whichever model is currently selected
  const waterfallData = useMemo(() => {
    if (!prediction || !selection) return [];
    const isLr = selection.winner === 'lr';
    const base = isLr ? prediction.lrBaseProb : prediction.rfBaseProb;
    const finalPct = Number(((isLr ? prediction.probLr : prediction.probRf) * 100).toFixed(2));

    const sorted = [...prediction.contributions].sort((a, b) => {
      const av = Math.abs(isLr ? a.lrContribution : a.rfContribution);
      const bv = Math.abs(isLr ? b.lrContribution : b.rfContribution);
      return bv - av;
    });

    const rows: {
      name: string;
      offset: number;
      delta: number;
      rawDelta: number;
      fill: string;
    }[] = [
      {
        name: 'Base Rate',
        offset: 0,
        delta: base,
        rawDelta: base,
        fill: '#64748b',
      },
    ];

    let running = base;
    for (const item of sorted.slice(0, 8)) {
      const d = isLr ? item.lrContribution : item.rfContribution;
      const start = d >= 0 ? running : Math.max(0, running + d);
      rows.push({
        name: `${item.feature}=${item.value}`.slice(0, 20),
        offset: Number(start.toFixed(2)),
        delta: Number(Math.abs(d).toFixed(2)),
        rawDelta: d,
        fill: d >= 0 ? '#f43f5e' : '#14b8a6',
      });
      running = Math.max(0, Math.min(100, running + d));
    }

    rows.push({
      name: 'Estimated Risk',
      offset: 0,
      delta: finalPct,
      rawDelta: finalPct,
      fill: '#38bdf8',
    });

    return rows;
  }, [prediction, selection]);

  if (!artifacts || !selection) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading trained Logistic Regression &amp; Tuned Random Forest artifacts...
      </div>
    );
  }

  const { lr, rf, winner, winnerName, criterionLabel, excludedRfForAuc } = selection;

  const comparisonRows = [
    { metric: 'F1-score', key: 'f1', lr: lr.f1, rf: rf.f1 },
    { metric: 'Recall', key: 'recall', lr: lr.recall, rf: rf.recall },
    { metric: 'Precision', key: 'precision', lr: lr.precision, rf: rf.precision },
    { metric: 'Accuracy', key: 'accuracy', lr: lr.accuracy, rf: rf.accuracy },
    {
      metric: 'ROC-AUC',
      key: 'rocAuc',
      lr: lr.rocAuc,
      rf: excludedRfForAuc ? null : rf.rocAuc,
    },
  ];

  const handleFieldChange = (key: string, value: string | number) => {
    setErrorMsg(null);
    setSavedReceipt(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedReceipt(null);
    if (validationErrors.length > 0) {
      setErrorMsg(validationErrors.join(' '));
      return;
    }
    try {
      setIsPredicting(true);
      const res = await predictEmployeeOnly(form);
      setPrediction(res);
      window.requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setIsPredicting(false);
    }
  };

  const handleSaveToDataset = async () => {
    if (!prediction) return;
    setErrorMsg(null);
    try {
      setIsSaving(true);
      const saved = await submitNewEmployeePrediction(form, false);
      setSavedReceipt(saved);
      await onSavedNewEntry();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save entry to dataset.');
    } finally {
      setIsSaving(false);
    }
  };

  const axisTickColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const tooltipStyle = {
    backgroundColor: darkMode ? 'rgba(10, 18, 38, 0.94)' : 'rgba(255, 255, 255, 0.96)',
    borderColor: 'rgba(45, 212, 191, 0.35)',
    borderRadius: '12px',
    fontSize: '12px',
    color: darkMode ? '#f8fafc' : '#0f172a',
  };

  const isLrSelected = winner === 'lr';
  const selectedProb = prediction ? (isLrSelected ? prediction.probLr : prediction.probRf) : 0;
  const selectedPred = prediction ? (isLrSelected ? prediction.predLr : prediction.predRf) : 'No';
  const selectedPct = Number((selectedProb * 100).toFixed(1));
  const modelsAgree = prediction ? prediction.predLr === prediction.predRf : true;

  const riskBadge =
    selectedPct >= 45
      ? { level: 'High', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35' }
      : selectedPct >= 20
        ? { level: 'Medium', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35' }
        : { level: 'Low', cls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35' };

  const sortedContribsForSelected = prediction
    ? [...prediction.contributions].sort((a, b) => {
        const av = Math.abs(isLrSelected ? a.lrContribution : a.rfContribution);
        const bv = Math.abs(isLrSelected ? b.lrContribution : b.rfContribution);
        return bv - av;
      })
    : [];

  return (
    <div className="space-y-6 animate-view-enter">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
          <Award className="h-6 w-6 text-teal-500" />
          Final Prediction (Best Model)
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Compares trained Logistic Regression and Tuned Random Forest, selects the best model by your chosen criterion, and reports one final verdict with SHAP explanations.
        </p>
      </div>

      {/* SECTION 1: Best-Model Selection */}
      <section className="glass-card rounded-2xl p-5 sm:p-6 space-y-5" aria-label="Best-model selection">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
              <Scale className="h-4 w-4 text-teal-500" />
              <span>Select best model by:</span>
              <select
                aria-label="Select best model by"
                value={criterion}
                onChange={(e) => setCriterion(e.target.value as SelectionCriterion)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/50"
              >
                <option value="f1">F1-score (Recommended default)</option>
                <option value="recall">Recall (Catching leavers)</option>
                <option value="rocAuc">ROC-AUC</option>
                <option value="accuracy">Accuracy</option>
              </select>
            </label>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/15 border border-teal-500/40 px-4 py-1.5 text-xs font-extrabold text-teal-700 dark:text-teal-300 self-start md:self-auto">
            <CheckCircle2 className="h-4 w-4 text-teal-500" />
            Selected model: {winnerName} (based on {criterionLabel})
          </span>
        </div>

        {/* Accuracy / ROC-AUC warnings & honest trade-off note */}
        {criterion === 'accuracy' && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
            <span>
              <strong>Accuracy Caution:</strong> Only ~16.1% of employees left in this benchmark dataset. Choosing a model by accuracy alone rewards predicting &ldquo;Stay&rdquo; most of the time and can miss departing employees (lower Recall).
            </span>
          </div>
        )}

        {excludedRfForAuc && (
          <div className="rounded-xl bg-sky-500/15 border border-sky-500/40 px-4 py-3 text-xs text-sky-800 dark:text-sky-200">
            Tuned Random Forest ROC-AUC is not reported in the loaded artifacts, so it is excluded from the ROC-AUC comparison.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-center">
          {/* Compact LR vs Tuned RF Comparison Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3">Metric (Test Split: {artifacts.testCount})</th>
                  <th className="py-2.5 px-3 text-right">
                    Logistic Regression {winner === 'lr' && '★'}
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    Tuned RF (t={rf.threshold.toFixed(2)}) {winner === 'rf' && '★'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                {comparisonRows.map((row) => {
                  const isActiveCriterion = row.key === criterion;
                  return (
                    <tr
                      key={row.key}
                      className={
                        isActiveCriterion
                          ? 'bg-teal-500/10 font-bold text-slate-900 dark:text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }
                    >
                      <td className="py-2.5 px-3">
                        {row.metric}
                        {isActiveCriterion && (
                          <span className="ml-2 text-[10px] rounded-full bg-teal-500/20 text-teal-700 dark:text-teal-300 px-2 py-0.5">
                            Criterion
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{row.lr}%</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {row.rf === null ? 'Not reported' : `${row.rf}%`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Grouped Bar Chart: LR vs Tuned RF */}
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonRows.filter((r) => r.rf !== null)}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="metric" tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: axisTickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v}%`} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="lr" name="Logistic Regression" fill="#14b8a6" radius={[5, 5, 0, 0]} barSize={20} />
                <Bar dataKey="rf" name={`Tuned RF (t=${rf.threshold.toFixed(2)})`} fill="#38bdf8" radius={[5, 5, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800 pt-3">
          <strong>Trade-off note:</strong> On imbalanced attrition data (~16.1% exits), raw Accuracy rewards majority-class predictions, whereas <strong>Recall</strong> ({lr.recall}% LR vs {rf.recall}% Tuned RF) and <strong>F1-score</strong> measure how reliably potential leavers are identified early.
        </p>
      </section>

      {/* SECTION 2: Shared Employee Input Form */}
      <EmployeeForm
        artifacts={artifacts}
        form={form}
        onChangeField={handleFieldChange}
        onSubmit={handlePredict}
        validationErrors={validationErrors}
        serverError={errorMsg}
        isSubmitting={isPredicting}
        submitLabel="GET FINAL PREDICTION"
        submittingLabel="RUNNING BOTH MODELS..."
        helperText="Runs BOTH real trained models without saving automatically. You can optionally save the record to /data below."
      />

      {/* SECTION 3: Results */}
      {prediction && (
        <div ref={resultsRef} className="space-y-5 animate-view-enter">
          {/* c) FINAL OUTPUT CARD (large, prominent) */}
          <div className="glass-card rounded-2xl p-6 border-2 border-teal-500/45 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Final Output — Model-Estimated Attrition Result
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`inline-flex rounded-full border px-5 py-2 text-lg sm:text-xl font-extrabold ${
                      selectedPred === 'Yes'
                        ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-500/45'
                        : 'bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/45'
                    }`}
                  >
                    {selectedPred === 'Yes' ? 'Attrition likely' : 'Attrition unlikely'}
                  </span>
                  <span className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-bold ${riskBadge.cls}`}>
                    {riskBadge.level} Risk · {selectedPct}% Model-Estimated Probability
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Decided by: <span className="text-teal-600 dark:text-teal-300">{winnerName}</span> (selected by {criterionLabel})
                </p>
                {!modelsAgree && (
                  <p className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                    Borderline case: models disagree, treat with caution
                  </p>
                )}
              </div>

              <div className="rounded-2xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-5 py-4 text-xs space-y-1.5 shrink-0">
                <p className="font-bold text-slate-800 dark:text-slate-100">Risk Level Cutoffs</p>
                <p className="text-slate-600 dark:text-slate-300">• <strong className="text-teal-500">Low</strong>: &lt; 20% probability</p>
                <p className="text-slate-600 dark:text-slate-300">• <strong className="text-amber-500">Medium</strong>: 20% – 44.9% probability</p>
                <p className="text-slate-600 dark:text-slate-300">• <strong className="text-rose-500">High</strong>: ≥ 45% probability</p>
              </div>
            </div>

            {/* Optional Save to Dataset Action */}
            <div className="pt-3 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              {savedReceipt ? (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full text-xs text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Saved Employee #{savedReceipt.employeeNumber} at CSV row #{savedReceipt.savedRowNumber} (EntrySource=&quot;dashboard&quot;, Attrition=&quot;&quot;).
                  </span>
                  <a
                    href="/api/download-csv"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Updated CSV
                  </a>
                </div>
              ) : (
                <>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Optional: append this employee &amp; both model predictions to `/data/Employee Attrition dataset.csv` (leaves real `Attrition` blank).
                  </span>
                  <button
                    type="button"
                    onClick={handleSaveToDataset}
                    disabled={isSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 px-4 py-2 text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-500/25 disabled:opacity-50"
                  >
                    <Database className="h-3.5 w-3.5" />
                    {isSaving ? 'Saving to dataset...' : 'Save to dataset'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* b) Agreement Indicator */}
          {modelsAgree ? (
            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
              Both models agree: {prediction.predLr === 'Yes' ? 'Attrition likely' : 'Attrition unlikely'}
            </div>
          ) : (
            <div className="rounded-2xl bg-amber-500/15 border border-amber-500/40 px-4 py-3 text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
              Models disagree: Logistic Regression predicts{' '}
              <strong>{prediction.predLr === 'Yes' ? 'Attrition likely' : 'Attrition unlikely'}</strong>{' '}
              ({(prediction.probLr * 100).toFixed(1)}%), while Tuned Random Forest predicts{' '}
              <strong>{prediction.predRf === 'Yes' ? 'Attrition likely' : 'Attrition unlikely'}</strong>{' '}
              ({(prediction.probRf * 100).toFixed(1)}% at t={prediction.rfThreshold.toFixed(2)}).
            </div>
          )}

          {/* a) Both Models Side by Side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <RiskGauge
              title={`Logistic Regression${isLrSelected ? ' (Selected)' : ''}`}
              probability={prediction.probLr}
              predictedLabel={prediction.predLr}
              thresholdNote="Cutoff threshold = 0.50"
              positiveText="Attrition likely"
              negativeText="Attrition unlikely"
            />
            <RiskGauge
              title={`Tuned Random Forest${!isLrSelected ? ' (Selected)' : ''}`}
              probability={prediction.probRf}
              predictedLabel={prediction.predRf}
              thresholdNote={`Saved RF threshold = ${prediction.rfThreshold.toFixed(2)}`}
              positiveText="Attrition likely"
              negativeText="Attrition unlikely"
            />
          </div>

          {/* d) Why this prediction? (SHAP for selected model) */}
          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-teal-500" />
                Why this prediction? ({winnerName} SHAP Contributions)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isLrSelected
                  ? `Linear SHAP decomposition for Logistic Regression (Base probability ${prediction.lrBaseProb}% → Estimated ${selectedPct}%).`
                  : `Exact TreeSHAP path decomposition for Tuned Random Forest (Base probability ${prediction.rfBaseProb}% → Estimated ${selectedPct}%).`}{' '}
                SHAP explains model behaviour, not causation.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={waterfallData}
                    layout="vertical"
                    margin={{ top: 6, right: 20, left: 16, bottom: 6 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                    <XAxis
                      type="number"
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      tick={{ fill: axisTickColor, fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={130}
                      tick={{ fill: axisTickColor, fontSize: 10 }}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(_v: number, _name, item) => {
                        const raw = item?.payload?.rawDelta ?? 0;
                        const sign =
                          raw > 0 &&
                          item?.payload?.name !== 'Base Rate' &&
                          item?.payload?.name !== 'Estimated Risk'
                            ? '+'
                            : '';
                        return [`${sign}${raw}%`, 'SHAP Contribution'];
                      }}
                    />
                    <Bar dataKey="offset" stackId="wf" fill="transparent" />
                    <Bar dataKey="delta" stackId="wf" radius={[4, 4, 4, 4]} barSize={16}>
                      {waterfallData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <th className="py-2 px-2">Feature &amp; Value</th>
                      <th className="py-2 px-2">Direction</th>
                      <th className="py-2 px-2 text-right">
                        {isLrSelected ? 'LR SHAP (pts)' : 'RF SHAP (pts)'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                    {sortedContribsForSelected.slice(0, 12).map((c) => {
                      const val = isLrSelected ? c.lrContribution : c.rfContribution;
                      const increases = val > 0;
                      return (
                        <tr key={c.feature}>
                          <td className="py-2 px-2 font-medium text-slate-800 dark:text-slate-100">
                            {c.feature} <span className="text-slate-400">= {c.value}</span>
                          </td>
                          <td className="py-2 px-2">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                increases ? 'text-rose-500' : 'text-teal-500'
                              }`}
                            >
                              {increases ? (
                                <><ArrowUpRight className="h-3.5 w-3.5" /> Increases risk</>
                              ) : (
                                <><ArrowDownRight className="h-3.5 w-3.5" /> Decreases risk</>
                              )}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums">
                            {val > 0 ? `+${val}%` : `${val}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* e) Disclaimer */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-900/5 dark:bg-slate-950/60 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              <strong>Disclaimer:</strong> Output is a model-estimated attrition probability based on a fictional HR benchmark dataset. It explains model behaviour rather than causation and is not for real HR decisions.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
