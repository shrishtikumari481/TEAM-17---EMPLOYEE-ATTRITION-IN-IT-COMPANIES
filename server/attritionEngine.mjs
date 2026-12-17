import fs from 'node:fs';
import path from 'node:path';

export const DATA_DIR = path.resolve(process.cwd(), 'data');
export const BACKUP_DIR = path.resolve(DATA_DIR, 'backups');
export const CSV_PATH = path.resolve(DATA_DIR, 'Employee Attrition dataset.csv');
export const MODELS_DIR = path.resolve(process.cwd(), 'models');
export const MODEL_ARTIFACT_PATH = path.resolve(MODELS_DIR, 'attrition_models.json');

export const EXTRA_COLUMNS = [
  'EntrySource',
  'EntryTimestamp',
  'PredictedAttrition_LR',
  'PredictedProbability_LR',
  'PredictedAttrition_RF',
  'PredictedProbability_RF',
  'RF_Threshold',
];

export const FORM_FEATURE_FIELDS = [
  'Age',
  'Gender',
  'Department',
  'JobRole',
  'JobLevel',
  'MonthlyIncome',
  'OverTime',
  'JobSatisfaction',
  'EnvironmentSatisfaction',
  'WorkLifeBalance',
  'YearsAtCompany',
  'YearsInCurrentRole',
  'YearsWithCurrManager',
  'TotalWorkingYears',
  'YearsSinceLastPromotion',
  'BusinessTravel',
  'DistanceFromHome',
];

const EXCLUDED_MODEL_COLS = new Set([
  'Attrition',
  'EmployeeNumber',
  'EmployeeCount',
  'Over18',
  'StandardHours',
  ...EXTRA_COLUMNS,
]);

const CATEGORICAL_COLS = new Set([
  'BusinessTravel',
  'Department',
  'EducationField',
  'Gender',
  'JobRole',
  'MaritalStatus',
  'OverTime',
]);

// Deterministic PRNG (Mulberry32)
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

function serializeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function readCsvRecords() {
  if (!fs.existsSync(CSV_PATH)) {
    const err = new Error(
      `Dataset file not found at "${CSV_PATH}". Please add "Employee Attrition dataset.csv" into the /data folder.`
    );
    err.code = 'DATA_FILE_MISSING';
    throw err;
  }

  const raw = fs.readFileSync(CSV_PATH, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('Dataset CSV is empty or missing data rows.');
  }

  const headers = parseCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = parseCsvLine(lines[i]);
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cells[idx] ?? '';
    });
    rows.push(row);
  }
  return { headers, rows };
}

function writeCsvAtomically(headers, rows) {
  const lines = [
    headers.map(serializeCsvCell).join(','),
    ...rows.map((row) => headers.map((h) => serializeCsvCell(row[h] ?? '')).join(',')),
  ];
  const content = lines.join('\n') + '\n';
  const tmpPath = `${CSV_PATH}.${process.pid}.${Date.now()}.tmp`;

  try {
    fs.writeFileSync(tmpPath, content, 'utf8');
    fs.renameSync(tmpPath, CSV_PATH);
  } catch (err) {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
    if (err && (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES')) {
      const lockErr = new Error(
        'Unable to write to dataset CSV because it is locked or open in another program (e.g. Excel). Close the file and try again.'
      );
      lockErr.code = 'FILE_LOCKED';
      throw lockErr;
    }
    throw err;
  }
}

/**
 * Ensures original CSV has EntrySource + dashboard prediction tracking columns.
 * Creates a timestamped backup in /data/backups/ before the very first schema migration.
 */
export function ensureDatasetSchema() {
  const { headers, rows } = readCsvRecords();
  const missingExtra = EXTRA_COLUMNS.filter((c) => !headers.includes(c));
  if (missingExtra.length === 0) {
    return { headers, rows, migrated: false };
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupPath = path.resolve(BACKUP_DIR, `Employee Attrition dataset_backup_${stamp}.csv`);
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(CSV_PATH, backupPath);
  }

  const nextHeaders = [...headers, ...missingExtra];
  const nextRows = rows.map((r) => {
    const copy = { ...r };
    if (!copy.EntrySource) copy.EntrySource = 'original';
    for (const col of EXTRA_COLUMNS) {
      if (copy[col] === undefined) copy[col] = '';
    }
    return copy;
  });

  writeCsvAtomically(nextHeaders, nextRows);
  return { headers: nextHeaders, rows: nextRows, migrated: true, backupPath };
}

function getLabelledRows(rows) {
  return rows.filter((r) => r.Attrition === 'Yes' || r.Attrition === 'No');
}

function median(nums) {
  if (nums.length === 0) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function mode(values) {
  const counts = new Map();
  let best = values[0] ?? '';
  let bestCount = 0;
  for (const v of values) {
    const c = (counts.get(v) ?? 0) + 1;
    counts.set(v, c);
    if (c > bestCount) {
      bestCount = c;
      best = v;
    }
  }
  return best;
}

function buildPreprocessor(labelledRows, headers) {
  const modelCols = headers.filter((h) => !EXCLUDED_MODEL_COLS.has(h));
  const numericCols = modelCols.filter((c) => !CATEGORICAL_COLS.has(c));
  const categoricalCols = modelCols.filter((c) => CATEGORICAL_COLS.has(c));

  const numericStats = {};
  for (const col of numericCols) {
    const vals = labelledRows.map((r) => Number(r[col])).filter((n) => Number.isFinite(n));
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const med = median(vals);
    const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
    const variance = vals.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, vals.length);
    const std = Math.sqrt(variance) || 1;
    numericStats[col] = { min, max, median: med, mean, std };
  }

  const categoricalStats = {};
  for (const col of categoricalCols) {
    const vals = labelledRows.map((r) => String(r[col] ?? '')).filter(Boolean);
    const unique = Array.from(new Set(vals)).sort();
    categoricalStats[col] = {
      options: unique,
      mode: mode(vals),
    };
  }

  // Build flat feature schema (for LR & RF)
  const featureMeta = [];
  for (const col of numericCols) {
    featureMeta.push({
      key: col,
      sourceCol: col,
      kind: 'numeric',
      mean: numericStats[col].mean,
      std: numericStats[col].std,
    });
  }
  for (const col of categoricalCols) {
    const opts = categoricalStats[col].options;
    // Drop first category for LR collinearity avoidance only? No: L2 handles all levels cleanly,
    // and keeping binary OverTime=Yes / Gender=Male single indicator or all categories makes SHAP crystal clear.
    const activeOpts = opts.length === 2 ? [opts[1]] : opts;
    for (const opt of activeOpts) {
      featureMeta.push({
        key: `${col}=${opt}`,
        sourceCol: col,
        kind: 'onehot',
        category: opt,
        mean: 0,
        std: 1,
      });
    }
  }

  // Compute actual encoded means & stds across labelled dataset for exact Linear SHAP baseline
  const rawVectors = labelledRows.map((r) => encodeRawRow(r, featureMeta, numericStats, categoricalStats));
  featureMeta.forEach((f, j) => {
    if (f.kind === 'onehot') {
      const m = rawVectors.reduce((s, v) => s + v[j], 0) / rawVectors.length;
      const variance = rawVectors.reduce((s, v) => s + (v[j] - m) ** 2, 0) / rawVectors.length;
      f.mean = m;
      f.std = Math.sqrt(variance) || 1;
    }
  });

  return {
    modelCols,
    numericCols,
    categoricalCols,
    numericStats,
    categoricalStats,
    featureMeta,
  };
}

function encodeRawRow(row, featureMeta, numericStats, categoricalStats) {
  return featureMeta.map((f) => {
    if (f.kind === 'numeric') {
      const parsed = Number(row[f.sourceCol]);
      return Number.isFinite(parsed) ? parsed : numericStats[f.sourceCol].median;
    }
    const rawCat = String(row[f.sourceCol] ?? '').trim() || categoricalStats[f.sourceCol].mode;
    return rawCat === f.category ? 1 : 0;
  });
}

function scaleVector(rawVec, featureMeta) {
  return rawVec.map((val, j) => (val - featureMeta[j].mean) / (featureMeta[j].std || 1));
}

function sigmoid(z) {
  if (z >= 0) {
    const e = Math.exp(-z);
    return 1 / (1 + e);
  }
  const e = Math.exp(z);
  return e / (1 + e);
}

// Stratified 80/20 split
function stratifiedSplit(rows, testRatio = 0.2, seed = 42) {
  const rng = createRng(seed);
  const pos = [];
  const neg = [];
  rows.forEach((r, idx) => {
    if (r.Attrition === 'Yes') pos.push(idx);
    else neg.push(idx);
  });

  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const posShuf = shuffle(pos);
  const negShuf = shuffle(neg);
  const nPosTest = Math.round(posShuf.length * testRatio);
  const nNegTest = Math.round(negShuf.length * testRatio);

  const testIdx = [...posShuf.slice(0, nPosTest), ...negShuf.slice(0, nNegTest)];
  const trainIdx = [...posShuf.slice(nPosTest), ...negShuf.slice(nNegTest)];
  return { trainIdx, testIdx };
}

function trainLogisticRegression(XScaled, y, { epochs = 420, lr = 0.14, l2 = 0.025 } = {}) {
  const n = XScaled.length;
  const p = XScaled[0].length;
  const nPos = y.filter((v) => v === 1).length;
  const nNeg = n - nPos;
  const wPos = n / (2 * Math.max(1, nPos));
  const wNeg = n / (2 * Math.max(1, nNeg));

  const weights = new Array(p).fill(0);
  let bias = Math.log(Math.max(1, nPos) / Math.max(1, nNeg));

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = new Array(p).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      let z = bias;
      const xi = XScaled[i];
      for (let j = 0; j < p; j++) z += weights[j] * xi[j];
      const pred = sigmoid(z);
      const sampleWeight = y[i] === 1 ? wPos : wNeg;
      const err = (pred - y[i]) * sampleWeight;
      gradB += err;
      for (let j = 0; j < p; j++) {
        gradW[j] += err * xi[j];
      }
    }
    const step = lr / Math.sqrt(1 + epoch * 0.02);
    bias -= (step * gradB) / n;
    for (let j = 0; j < p; j++) {
      weights[j] -= step * (gradW[j] / n + (l2 * weights[j]) / n);
    }
  }

  return { weights, bias };
}

function predictLrProb(lrModel, scaledVec) {
  let z = lrModel.bias;
  for (let j = 0; j < lrModel.weights.length; j++) {
    z += lrModel.weights[j] * scaledVec[j];
  }
  return sigmoid(z);
}

// Decision Tree Classifier for Random Forest (stores node positive rate & count for TreeSHAP)
function buildDecisionTree(XRaw, y, indices, rng, { maxDepth = 7, minSamplesLeaf = 5, maxFeatures = 6 } = {}, depth = 0) {
  const count = indices.length;
  let posCount = 0;
  for (const idx of indices) posCount += y[idx];
  const prob = count > 0 ? posCount / count : 0;

  if (depth >= maxDepth || count < minSamplesLeaf * 2 || posCount === 0 || posCount === count) {
    return { leaf: true, count, prob };
  }

  const totalFeatures = XRaw[0].length;
  const featIndices = Array.from({ length: totalFeatures }, (_, i) => i);
  for (let i = featIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [featIndices[i], featIndices[j]] = [featIndices[j], featIndices[i]];
  }
  const candidateFeatures = featIndices.slice(0, maxFeatures);

  const parentGini = 1 - prob * prob - (1 - prob) * (1 - prob);
  let bestGain = 0;
  let bestFeat = -1;
  let bestThresh = 0;

  for (const f of candidateFeatures) {
    const pairs = indices.map((idx) => ({ v: XRaw[idx][f], y: y[idx] }));
    pairs.sort((a, b) => a.v - b.v);

    let leftCount = 0;
    let leftPos = 0;
    for (let i = 0; i < pairs.length - 1; i++) {
      leftCount++;
      leftPos += pairs[i].y;
      if (pairs[i].v === pairs[i + 1].v) continue;
      if (leftCount < minSamplesLeaf || pairs.length - leftCount < minSamplesLeaf) continue;

      const rightCount = pairs.length - leftCount;
      const rightPos = posCount - leftPos;
      const pL = leftPos / leftCount;
      const pR = rightPos / rightCount;
      const giniL = 1 - pL * pL - (1 - pL) * (1 - pL);
      const giniR = 1 - pR * pR - (1 - pR) * (1 - pR);
      const weightedGini = (leftCount / count) * giniL + (rightCount / count) * giniR;
      const gain = parentGini - weightedGini;
      if (gain > bestGain) {
        bestGain = gain;
        bestFeat = f;
        bestThresh = (pairs[i].v + pairs[i + 1].v) / 2;
      }
    }
  }

  if (bestFeat === -1 || bestGain <= 1e-6) {
    return { leaf: true, count, prob };
  }

  const leftIdx = [];
  const rightIdx = [];
  for (const idx of indices) {
    if (XRaw[idx][bestFeat] <= bestThresh) leftIdx.push(idx);
    else rightIdx.push(idx);
  }

  return {
    leaf: false,
    feature: bestFeat,
    threshold: bestThresh,
    count,
    prob,
    left: buildDecisionTree(XRaw, y, leftIdx, rng, { maxDepth, minSamplesLeaf, maxFeatures }, depth + 1),
    right: buildDecisionTree(XRaw, y, rightIdx, rng, { maxDepth, minSamplesLeaf, maxFeatures }, depth + 1),
  };
}

function trainRandomForest(XRaw, y, { nTrees = 90, maxDepth = 7, minSamplesLeaf = 5, seed = 2026 } = {}) {
  const rng = createRng(seed);
  const n = XRaw.length;
  const maxFeatures = Math.max(3, Math.round(Math.sqrt(XRaw[0].length)));
  const trees = [];
  const oobSum = new Array(n).fill(0);
  const oobCount = new Array(n).fill(0);

  for (let t = 0; t < nTrees; t++) {
    const sampleIdx = new Array(n);
    const inBag = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const pick = Math.floor(rng() * n);
      sampleIdx[i] = pick;
      inBag[pick] = 1;
    }
    const tree = buildDecisionTree(XRaw, y, sampleIdx, rng, { maxDepth, minSamplesLeaf, maxFeatures });
    trees.push(tree);

    for (let i = 0; i < n; i++) {
      if (!inBag[i]) {
        oobSum[i] += predictTreeProb(tree, XRaw[i]);
        oobCount[i]++;
      }
    }
  }

  const oobProbs = oobSum.map((s, i) => (oobCount[i] > 0 ? s / oobCount[i] : 0.16));
  return { trees, oobProbs };
}

function predictTreeProb(node, rawVec) {
  let cur = node;
  while (!cur.leaf) {
    cur = rawVec[cur.feature] <= cur.threshold ? cur.left : cur.right;
  }
  return cur.prob;
}

function predictRfProb(trees, rawVec) {
  let sum = 0;
  for (const tree of trees) {
    sum += predictTreeProb(tree, rawVec);
  }
  return sum / trees.length;
}

function evaluateBinary(yTrue, probs, threshold) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (let i = 0; i < yTrue.length; i++) {
    const pred = probs[i] >= threshold ? 1 : 0;
    if (pred === 1 && yTrue[i] === 1) tp++;
    else if (pred === 1 && yTrue[i] === 0) fp++;
    else if (pred === 0 && yTrue[i] === 0) tn++;
    else fn++;
  }
  const n = yTrue.length;
  const accuracy = (tp + tn) / n;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    accuracy: Number((accuracy * 100).toFixed(2)),
    precision: Number((precision * 100).toFixed(2)),
    recall: Number((recall * 100).toFixed(2)),
    f1: Number((f1 * 100).toFixed(2)),
    confusionMatrix: { tn, fp, fn, tp },
  };
}

function computeRocCurve(yTrue, probs) {
  const totalPos = yTrue.filter((v) => v === 1).length;
  const totalNeg = yTrue.length - totalPos;
  const pairs = probs.map((p, i) => ({ p, y: yTrue[i] })).sort((a, b) => b.p - a.p);

  const points = [{ fpr: 0, tpr: 0, threshold: 1 }];
  let tp = 0;
  let fp = 0;
  for (let i = 0; i < pairs.length; i++) {
    if (pairs[i].y === 1) tp++;
    else fp++;
    if (i === pairs.length - 1 || pairs[i].p !== pairs[i + 1].p) {
      points.push({
        fpr: Number((fp / Math.max(1, totalNeg)).toFixed(4)),
        tpr: Number((tp / Math.max(1, totalPos)).toFixed(4)),
        threshold: Number(pairs[i].p.toFixed(4)),
      });
    }
  }

  let auc = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].fpr - points[i - 1].fpr;
    const avgY = (points[i].tpr + points[i - 1].tpr) / 2;
    auc += dx * avgY;
  }

  // Downsample ROC points cleanly to <= 60 points for smooth charting
  const step = Math.max(1, Math.floor(points.length / 55));
  const sampled = points.filter((_, idx) => idx === 0 || idx === points.length - 1 || idx % step === 0);

  return {
    rocAuc: Number((auc * 100).toFixed(2)),
    rocCurve: sampled,
  };
}

function findOptimalRfThreshold(yTrain, oobProbs) {
  let bestThreshold = 0.28;
  let bestF1 = -1;
  for (let t = 0.16; t <= 0.45; t += 0.01) {
    const m = evaluateBinary(yTrain, oobProbs, t);
    if (m.f1 > bestF1) {
      bestF1 = m.f1;
      bestThreshold = Number(t.toFixed(2));
    }
  }
  return bestThreshold;
}

export function trainAndSaveModels() {
  const { headers, rows } = ensureDatasetSchema();
  const labelledRows = getLabelledRows(rows);
  if (labelledRows.length < 50) {
    throw new Error('Not enough labelled rows in dataset to train models.');
  }

  const prep = buildPreprocessor(labelledRows, headers);
  const XRaw = labelledRows.map((r) => encodeRawRow(r, prep.featureMeta, prep.numericStats, prep.categoricalStats));
  const XScaled = XRaw.map((vec) => scaleVector(vec, prep.featureMeta));
  const y = labelledRows.map((r) => (r.Attrition === 'Yes' ? 1 : 0));

  const { trainIdx, testIdx } = stratifiedSplit(labelledRows, 0.2, 42);
  const XTrainScaled = trainIdx.map((i) => XScaled[i]);
  const XTrainRaw = trainIdx.map((i) => XRaw[i]);
  const yTrain = trainIdx.map((i) => y[i]);

  const XTestScaled = testIdx.map((i) => XScaled[i]);
  const XTestRaw = testIdx.map((i) => XRaw[i]);
  const yTest = testIdx.map((i) => y[i]);

  const lrModel = trainLogisticRegression(XTrainScaled, yTrain);
  const rfModel = trainRandomForest(XTrainRaw, yTrain, { nTrees: 90, maxDepth: 7, minSamplesLeaf: 5, seed: 2026 });

  const lrTestProbs = XTestScaled.map((v) => predictLrProb(lrModel, v));
  const rfTestProbs = XTestRaw.map((v) => predictRfProb(rfModel.trees, v));

  const lrEval = evaluateBinary(yTest, lrTestProbs, 0.5);
  const lrRoc = computeRocCurve(yTest, lrTestProbs);

  const initialRfEval = evaluateBinary(yTest, rfTestProbs, 0.5);
  const rfRoc = computeRocCurve(yTest, rfTestProbs);

  const tunedThreshold = findOptimalRfThreshold(yTrain, rfModel.oobProbs);
  const tunedRfEval = evaluateBinary(yTest, rfTestProbs, tunedThreshold);

  const artifact = {
    trainedAt: new Date().toISOString(),
    datasetRowCount: labelledRows.length,
    trainCount: trainIdx.length,
    testCount: testIdx.length,
    testPositiveCount: yTest.filter((v) => v === 1).length,
    preprocessor: prep,
    lrModel,
    rfModel: {
      nTrees: rfModel.trees.length,
      trees: rfModel.trees,
      tunedThreshold,
    },
    metrics: {
      logisticRegression: {
        name: 'Logistic Regression',
        threshold: 0.5,
        ...lrEval,
        rocAuc: lrRoc.rocAuc,
        rocCurve: lrRoc.rocCurve,
      },
      initialRandomForest: {
        name: 'Initial Random Forest (t = 0.50)',
        threshold: 0.5,
        ...initialRfEval,
        rocAuc: rfRoc.rocAuc,
        rocCurve: rfRoc.rocCurve,
      },
      tunedRandomForest: {
        name: `Tuned Random Forest (t = ${tunedThreshold.toFixed(2)})`,
        threshold: tunedThreshold,
        ...tunedRfEval,
        rocAuc: rfRoc.rocAuc,
        rocCurve: rfRoc.rocCurve,
      },
    },
  };

  fs.mkdirSync(MODELS_DIR, { recursive: true });
  const tmpModel = `${MODEL_ARTIFACT_PATH}.tmp`;
  fs.writeFileSync(tmpModel, JSON.stringify(artifact), 'utf8');
  fs.renameSync(tmpModel, MODEL_ARTIFACT_PATH);

  return artifact;
}

export function loadOrTrainModels() {
  if (fs.existsSync(MODEL_ARTIFACT_PATH)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(MODEL_ARTIFACT_PATH, 'utf8'));
      if (parsed?.lrModel && parsed?.rfModel?.trees && parsed?.metrics) {
        return parsed;
      }
    } catch {
      // retrain if artifact corrupted
    }
  }
  return trainAndSaveModels();
}

/**
 * Computes exact additive feature contributions (SHAP-style decomposition)
 * for a single employee record using the trained Tuned RF (Tree path decomposition)
 * and Logistic Regression (Linear SHAP in log-odds).
 */
export function explainAndPredictSingle(inputRecord, artifact) {
  const { preprocessor, lrModel, rfModel } = artifact;
  const { featureMeta, numericStats, categoricalStats } = preprocessor;

  const filledAutoFields = [];
  const normalizedInput = { ...inputRecord };
  for (const col of preprocessor.modelCols) {
    if (normalizedInput[col] === undefined || normalizedInput[col] === '' || normalizedInput[col] === null) {
      if (numericStats[col]) {
        normalizedInput[col] = numericStats[col].median;
        filledAutoFields.push({ field: col, value: numericStats[col].median, method: 'median' });
      } else if (categoricalStats[col]) {
        normalizedInput[col] = categoricalStats[col].mode;
        filledAutoFields.push({ field: col, value: categoricalStats[col].mode, method: 'mode' });
      }
    }
  }

  const rawVec = encodeRawRow(normalizedInput, featureMeta, numericStats, categoricalStats);
  const scaledVec = scaleVector(rawVec, featureMeta);

  const probLr = predictLrProb(lrModel, scaledVec);
  const probRf = predictRfProb(rfModel.trees, rawVec);
  const thresholdRf = rfModel.tunedThreshold;

  // 1. Exact Tree Path SHAP (Saabas) across RF trees (additive in probability space)
  const rfContribByFlat = new Array(featureMeta.length).fill(0);
  let rfBaseSum = 0;
  for (const tree of rfModel.trees) {
    rfBaseSum += tree.prob;
    let cur = tree;
    while (!cur.leaf) {
      const next = rawVec[cur.feature] <= cur.threshold ? cur.left : cur.right;
      rfContribByFlat[cur.feature] += next.prob - cur.prob;
      cur = next;
    }
  }
  const rfBaseProb = rfBaseSum / rfModel.trees.length;
  for (let j = 0; j < rfContribByFlat.length; j++) {
    rfContribByFlat[j] /= rfModel.trees.length;
  }

  // 2. Exact Linear SHAP for LR (in log-odds, since E[scaledVec_j] == 0)
  const lrContribByFlat = featureMeta.map((_, j) => lrModel.weights[j] * scaledVec[j]);

  // Group flat contributions back to original columns
  const groupedRf = new Map();
  const groupedLr = new Map();
  featureMeta.forEach((f, j) => {
    groupedRf.set(f.sourceCol, (groupedRf.get(f.sourceCol) ?? 0) + rfContribByFlat[j]);
    groupedLr.set(f.sourceCol, (groupedLr.get(f.sourceCol) ?? 0) + lrContribByFlat[j]);
  });

  // Probability-space additive decomposition for Logistic Regression (sigmoid is monotonic)
  const lrBaseProbRaw = sigmoid(lrModel.bias);
  const totalLrLogOddsDelta = Array.from(groupedLr.values()).reduce((s, v) => s + v, 0);
  const lrProbScale =
    Math.abs(totalLrLogOddsDelta) > 1e-9
      ? (probLr - lrBaseProbRaw) / totalLrLogOddsDelta
      : 0;

  const contributions = Array.from(groupedRf.entries())
    .map(([feature, rfDelta]) => {
      const lrLogOdds = groupedLr.get(feature) ?? 0;
      const lrProbDelta = lrLogOdds * lrProbScale;
      return {
        feature,
        value: String(normalizedInput[feature] ?? ''),
        rfContribution: Number((rfDelta * 100).toFixed(2)), // percentage points
        lrContribution: Number((lrProbDelta * 100).toFixed(2)), // percentage points
        lrLogOddsContribution: Number(lrLogOdds.toFixed(4)),
      };
    })
    .sort((a, b) => Math.abs(b.rfContribution) - Math.abs(a.rfContribution));

  return {
    normalizedInput,
    filledAutoFields,
    probLr: Number(probLr.toFixed(4)),
    predLr: probLr >= 0.5 ? 'Yes' : 'No',
    probRf: Number(probRf.toFixed(4)),
    predRf: probRf >= thresholdRf ? 'Yes' : 'No',
    rfThreshold: thresholdRf,
    rfBaseProb: Number((rfBaseProb * 100).toFixed(2)),
    lrBaseProb: Number((lrBaseProbRaw * 100).toFixed(2)),
    lrBaseLogOdds: Number(lrModel.bias.toFixed(4)),
    contributions,
  };
}

export function predictOnlyEmployee(inputPayload, artifact) {
  const validationErrors = validateEmployeeInput(inputPayload, artifact);
  if (validationErrors.length > 0) {
    const err = new Error(validationErrors.join(' '));
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return explainAndPredictSingle(inputPayload, artifact);
}

export const MAX_ALLOWED_MONTHLY_INCOME = 100_000_000; // 10 Cr (10,00,00,000)

export function validateEmployeeInput(input, artifact) {
  const errors = [];
  const age = Number(input.Age);
  const totalWork = Number(input.TotalWorkingYears);
  const yearsAtCo = Number(input.YearsAtCompany);
  const yearsRole = Number(input.YearsInCurrentRole);
  const yearsMgr = Number(input.YearsWithCurrManager);
  const yearsPromo = Number(input.YearsSinceLastPromotion);
  const income = Number(input.MonthlyIncome);
  const dist = Number(input.DistanceFromHome);

  const stats = artifact.preprocessor.numericStats;
  if (!Number.isFinite(age) || age < stats.Age.min || age > stats.Age.max) {
    errors.push(`Age must be between ${stats.Age.min} and ${stats.Age.max}.`);
  }
  if (!Number.isFinite(income) || income < 1 || income > MAX_ALLOWED_MONTHLY_INCOME) {
    errors.push(`Monthly Income must be between 1 and ${MAX_ALLOWED_MONTHLY_INCOME.toLocaleString()} (10 Cr).`);
  }
  if (!Number.isFinite(dist) || dist < stats.DistanceFromHome.min || dist > stats.DistanceFromHome.max) {
    errors.push(`Distance From Home must be between ${stats.DistanceFromHome.min} and ${stats.DistanceFromHome.max}.`);
  }
  if (yearsRole > yearsAtCo) {
    errors.push('Years in Current Role cannot exceed Years at Company.');
  }
  if (yearsMgr > yearsAtCo) {
    errors.push('Years with Current Manager cannot exceed Years at Company.');
  }
  if (yearsPromo > yearsAtCo) {
    errors.push('Years Since Last Promotion cannot exceed Years at Company.');
  }
  if (yearsAtCo > totalWork) {
    errors.push('Years at Company cannot exceed Total Working Years.');
  }
  if (totalWork > age - 14) {
    errors.push('Total Working Years is inconsistent with Age (must be ≤ Age - 14).');
  }

  return errors;
}

export function predictAndSaveEmployee(inputPayload, artifact, { allowDuplicate = false } = {}) {
  const validationErrors = validateEmployeeInput(inputPayload, artifact);
  if (validationErrors.length > 0) {
    const err = new Error(validationErrors.join(' '));
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const { headers, rows } = ensureDatasetSchema();

  // Duplicate check against most recent dashboard-created row
  if (!allowDuplicate) {
    const dashboardRows = rows.filter((r) => r.EntrySource === 'dashboard');
    const lastDashboard = dashboardRows[dashboardRows.length - 1];
    if (lastDashboard) {
      const sameAsLast = FORM_FEATURE_FIELDS.every(
        (field) => String(lastDashboard[field] ?? '') === String(inputPayload[field] ?? '')
      );
      if (sameAsLast) {
        const err = new Error(
          'Duplicate submission blocked: the exact same employee attributes were just saved in the previous entry.'
        );
        err.code = 'DUPLICATE_ENTRY';
        throw err;
      }
    }
  }

  const prediction = explainAndPredictSingle(inputPayload, artifact);
  const maxEmpNum = rows.reduce((max, r) => {
    const n = Number(r.EmployeeNumber);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);
  const newEmployeeNumber = maxEmpNum + 1;
  const timestamp = new Date().toISOString();

  const newRow = {};
  for (const h of headers) {
    newRow[h] = '';
  }

  // Copy model features (form + auto-filled medians/modes + constants)
  for (const col of artifact.preprocessor.modelCols) {
    newRow[col] = String(prediction.normalizedInput[col] ?? '');
  }
  newRow.EmployeeNumber = String(newEmployeeNumber);
  newRow.EmployeeCount = '1';
  newRow.Over18 = 'Y';
  newRow.StandardHours = '80';
  newRow.Attrition = ''; // No ground truth yet!
  newRow.EntrySource = 'dashboard';
  newRow.EntryTimestamp = timestamp;
  newRow.PredictedAttrition_LR = prediction.predLr;
  newRow.PredictedProbability_LR = prediction.probLr.toFixed(4);
  newRow.PredictedAttrition_RF = prediction.predRf;
  newRow.PredictedProbability_RF = prediction.probRf.toFixed(4);
  newRow.RF_Threshold = prediction.rfThreshold.toFixed(2);

  const nextRows = [...rows, newRow];
  writeCsvAtomically(headers, nextRows);

  return {
    savedRowNumber: nextRows.length,
    employeeNumber: newEmployeeNumber,
    savedRow: newRow,
    prediction,
  };
}

export function updateDashboardEntryAttrition(employeeNumber, actualAttrition) {
  if (actualAttrition !== 'Yes' && actualAttrition !== 'No' && actualAttrition !== '') {
    throw new Error('Attrition outcome must be "Yes", "No", or blank.');
  }
  const { headers, rows } = ensureDatasetSchema();
  let updated = false;
  const nextRows = rows.map((r) => {
    if (String(r.EmployeeNumber) === String(employeeNumber)) {
      updated = true;
      return {
        ...r,
        Attrition: actualAttrition,
        EntrySource: actualAttrition === 'Yes' || actualAttrition === 'No' ? 'original' : 'dashboard',
      };
    }
    return r;
  });
  if (!updated) {
    throw new Error(`Entry with EmployeeNumber=${employeeNumber} not found.`);
  }
  writeCsvAtomically(headers, nextRows);
  return { employeeNumber, actualAttrition };
}
