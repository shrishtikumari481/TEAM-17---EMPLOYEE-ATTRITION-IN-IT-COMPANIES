import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Download,
  HelpCircle,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  EmployeeForm,
  buildDefaultEmployeeForm,
  validateEmployeeForm,
} from '../components/EmployeeForm';
import { RiskGauge } from '../components/RiskGauge';
import { submitNewEmployeePrediction } from '../utils/data';
import { ModelArtifactsSummary, PredictionSaveResponse } from '../types/attrition';

interface NewEmployeePredictionViewProps {
  artifacts: ModelArtifactsSummary | null;
  darkMode: boolean;
  onSavedNewEntry: () => Promise<void>;
}

export const NewEmployeePredictionView: React.FC<NewEmployeePredictionViewProps> = ({
  artifacts,
  darkMode,
  onSavedNewEntry,
}) => {
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionSaveResponse | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!artifacts) return;
    setForm(buildDefaultEmployeeForm(artifacts));
  }, [artifacts]);

  const clientValidationErrors = useMemo(
    () => validateEmployeeForm(form, artifacts),
    [form, artifacts]
  );

  // Build waterfall chart data from real TreeSHAP contributions (top 8 + base + final)
  const waterfallData = useMemo(() => {
    if (!result) return [];
    const base = result.prediction.rfBaseProb;
    const topContribs = result.prediction.contributions.slice(0, 8);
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
    for (const item of topContribs) {
      const d = item.rfContribution;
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

    const finalPct = Number((result.prediction.probRf * 100).toFixed(2));
    rows.push({
      name: 'Estimated Risk',
      offset: 0,
      delta: finalPct,
      rawDelta: finalPct,
      fill: '#38bdf8',
    });

    return rows;
  }, [result]);

  if (!artifacts) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading model preprocessors and dataset ranges...
      </div>
    );
  }

  const updateField = (key: string, value: string | number) => {
    setErrorMsg(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handlePredictAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (clientValidationErrors.length > 0) {
      setErrorMsg(clientValidationErrors.join(' '));
      return;
    }

    try {
      setIsSubmitting(true);
      const saved = await submitNewEmployeePrediction(form, false);
      setResult(saved);
      await onSavedNewEntry();
      window.requestAnimationFrame(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const lrPct = result ? Number((result.prediction.probLr * 100).toFixed(1)) : 0;
  const rfPct = result ? Number((result.prediction.probRf * 100).toFixed(1)) : 0;
  const combinedPct = result
    ? Number((((result.prediction.probLr + result.prediction.probRf) / 2) * 100).toFixed(1))
    : 0;

  const bothLeave = result?.prediction.predLr === 'Yes' && result?.prediction.predRf === 'Yes';
  const oneLeave =
    result ? (result.prediction.predLr === 'Yes') !== (result.prediction.predRf === 'Yes') : false;

  const finalVerdict = bothLeave
    ? {
        label: 'Likely to Leave',
        consensus: 'Both Logistic Regression & Tuned Random Forest flagged attrition risk',
        badgeCls: 'bg-rose-500/20 text-rose-600 dark:text-rose-300 border-rose-500/40',
      }
    : oneLeave
      ? {
          label: 'Likely to Leave (Review Recommended)',
          consensus: `Split signal: Flagged by ${
            result?.prediction.predLr === 'Yes' ? 'Logistic Regression' : 'Tuned Random Forest'
          } (recall-first screening)`,
          badgeCls: 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40',
        }
      : {
          label: 'Likely to Stay',
          consensus: 'Both Logistic Regression & Tuned Random Forest predict retention',
          badgeCls: 'bg-teal-500/20 text-teal-700 dark:text-teal-300 border-teal-500/40',
        };

  const riskBadge =
    combinedPct >= 45
      ? { level: 'High Risk', cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/35' }
      : combinedPct >= 20
        ? { level: 'Medium Risk', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35' }
        : { level: 'Low Risk', cls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/35' };

  const axisTickColor = darkMode ? '#94a3b8' : '#475569';
  const gridColor = darkMode ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.08)';

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <UserPlus className="h-6 w-6 text-teal-500" />
            New Employee Attrition Prediction
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enter a new employee&apos;s details using real dataset ranges. Predictions run through both trained models, generate SHAP explanations, and save safely to <code className="text-teal-500">/data</code>.
          </p>
        </div>
        <a
          href="/api/download-csv"
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50"
        >
          <Download className="h-3.5 w-3.5 text-teal-500" />
          Download Updated CSV
        </a>
      </div>

      <EmployeeForm
        artifacts={artifacts}
        form={form}
        onChangeField={updateField}
        onSubmit={handlePredictAndSave}
        validationErrors={clientValidationErrors}
        serverError={errorMsg}
        isSubmitting={isSubmitting}
        submitLabel="PREDICT EMPLOYEE ATTRITION"
        submittingLabel="PREDICTING & SAVING..."
        helperText={
          <>
            Clicking predict runs both models, computes SHAP feature contributions, and appends a new row to{' '}
            <code className="text-teal-500">/data/Employee Attrition dataset.csv</code> with blank `Attrition`.
          </>
        }
      />

      {result && (
        <div ref={resultsRef} className="space-y-5 animate-view-enter">
          <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
              <span>
                Saved new employee <strong>#{result.employeeNumber}</strong> to dataset at{' '}
                <strong>row #{result.savedRowNumber}</strong> (<code>EntrySource = &quot;dashboard&quot;</code>, <code>Attrition = &quot;&quot;</code>).
              </span>
            </div>
            <a
              href="/api/download-csv"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Download className="h-3.5 w-3.5" />
              Download Updated CSV
            </a>
          </div>

          <div className="glass-card rounded-2xl p-6 border border-teal-500/35 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  Final Combined Prediction (Employee #{result.employeeNumber})
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className={`inline-flex rounded-full border px-4 py-1.5 text-base font-extrabold ${finalVerdict.badgeCls}`}>
                    {finalVerdict.label}
                  </span>
                  <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${riskBadge.cls}`}>
                    {riskBadge.level} · {combinedPct}% Combined Risk
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {finalVerdict.consensus}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/5 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 px-5 py-3.5 text-xs space-y-1 shrink-0">
                <p className="font-semibold text-slate-700 dark:text-slate-200">
                  Combined Score: <span className="text-base font-extrabold tabular-nums text-teal-600 dark:text-teal-300">{combinedPct}%</span>
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Cutoffs: <strong className="text-teal-500">Low</strong> &lt;20% · <strong className="text-amber-500">Medium</strong> 20–44.9% · <strong className="text-rose-500">High</strong> ≥45%
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200/70 dark:border-slate-800">
              <RiskGauge
                title="Logistic Regression"
                probability={result.prediction.probLr}
                predictedLabel={result.prediction.predLr}
                thresholdNote={`Probability ${lrPct}% · Cutoff = 0.50`}
              />
              <RiskGauge
                title="Tuned Random Forest"
                probability={result.prediction.probRf}
                predictedLabel={result.prediction.predRf}
                thresholdNote={`Probability ${rfPct}% · Applied RF threshold = ${result.prediction.rfThreshold.toFixed(2)}`}
              />
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-teal-500" />
                Why this prediction? (Real SHAP Feature Contributions)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exact TreeSHAP path decomposition for Tuned Random Forest (Base probability {result.prediction.rfBaseProb}% → Estimated {rfPct}%). Explains model behaviour, not causation.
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
                      contentStyle={{
                        backgroundColor: darkMode ? 'rgba(10, 18, 38, 0.94)' : 'rgba(255, 255, 255, 0.96)',
                        borderColor: 'rgba(45, 212, 191, 0.35)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                      formatter={(_v: number, _name, item) => {
                        const raw = item?.payload?.rawDelta ?? 0;
                        const sign = raw > 0 && item?.payload?.name !== 'Base Rate' && item?.payload?.name !== 'Estimated Risk' ? '+' : '';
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
                      <th className="py-2 px-2">Feature & Value</th>
                      <th className="py-2 px-2">Direction</th>
                      <th className="py-2 px-2 text-right">RF SHAP (pts)</th>
                      <th className="py-2 px-2 text-right">LR Log-Odds</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/70">
                    {result.prediction.contributions.slice(0, 12).map((c) => {
                      const increases = c.rfContribution > 0;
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
                            {c.rfContribution > 0 ? `+${c.rfContribution}%` : `${c.rfContribution}%`}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-slate-500 dark:text-slate-400">
                            {c.lrLogOddsContribution > 0 ? `+${c.lrLogOddsContribution}` : c.lrLogOddsContribution}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-900/5 dark:bg-slate-950/60 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-2">
            <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              <strong>Disclaimer:</strong> Results represent a model-estimated attrition probability derived from fictional IBM HR benchmark data and explain model behaviour rather than causation. Do not use solely for real-world HR or employment decisions.
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
