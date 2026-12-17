import {
  AttritionOutcome,
  EmployeeRecord,
  EntrySource,
  GlobalFilters,
  KpiSummary,
  ModelArtifactsSummary,
  PredictionSaveResponse,
  SalaryBand,
  SinglePredictionResult,
} from '../types/attrition';

export interface DatasetApiResponse {
  headers: string[];
  rows: Record<string, string>[];
  totalRows: number;
  originalCount: number;
  dashboardCount: number;
  backups: string[];
}

function deriveSalaryBand(monthlyIncome: number): SalaryBand {
  if (monthlyIncome < 4000) return 'Entry';
  if (monthlyIncome < 7500) return 'Mid';
  if (monthlyIncome < 13000) return 'Senior';
  return 'Executive';
}

function toNum(val: string | undefined, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function normalizeCsvRow(raw: Record<string, string>): EmployeeRecord {
  const empNum = toNum(raw.EmployeeNumber, 0);
  const monthlyIncome = toNum(raw.MonthlyIncome, 0);
  const attrition = (raw.Attrition === 'Yes' || raw.Attrition === 'No' ? raw.Attrition : '') as AttritionOutcome;
  const entrySource = (raw.EntrySource === 'dashboard' ? 'dashboard' : 'original') as EntrySource;

  return {
    id: `EMP-${empNum}`,
    EmployeeNumber: empNum,
    Age: toNum(raw.Age),
    Attrition: attrition,
    BusinessTravel: raw.BusinessTravel ?? '',
    DailyRate: toNum(raw.DailyRate),
    Department: raw.Department ?? '',
    DistanceFromHome: toNum(raw.DistanceFromHome),
    Education: toNum(raw.Education),
    EducationField: raw.EducationField ?? '',
    EmployeeCount: toNum(raw.EmployeeCount, 1),
    EnvironmentSatisfaction: toNum(raw.EnvironmentSatisfaction),
    Gender: raw.Gender ?? '',
    HourlyRate: toNum(raw.HourlyRate),
    JobInvolvement: toNum(raw.JobInvolvement),
    JobLevel: toNum(raw.JobLevel),
    JobRole: raw.JobRole ?? '',
    JobSatisfaction: toNum(raw.JobSatisfaction),
    MaritalStatus: raw.MaritalStatus ?? '',
    MonthlyIncome: monthlyIncome,
    MonthlyRate: toNum(raw.MonthlyRate),
    NumCompaniesWorked: toNum(raw.NumCompaniesWorked),
    Over18: raw.Over18 ?? 'Y',
    OverTime: raw.OverTime ?? 'No',
    PercentSalaryHike: toNum(raw.PercentSalaryHike),
    PerformanceRating: toNum(raw.PerformanceRating),
    RelationshipSatisfaction: toNum(raw.RelationshipSatisfaction),
    StandardHours: toNum(raw.StandardHours, 80),
    StockOptionLevel: toNum(raw.StockOptionLevel),
    TotalWorkingYears: toNum(raw.TotalWorkingYears),
    TrainingTimesLastYear: toNum(raw.TrainingTimesLastYear),
    WorkLifeBalance: toNum(raw.WorkLifeBalance),
    YearsAtCompany: toNum(raw.YearsAtCompany),
    YearsInCurrentRole: toNum(raw.YearsInCurrentRole),
    YearsSinceLastPromotion: toNum(raw.YearsSinceLastPromotion),
    YearsWithCurrManager: toNum(raw.YearsWithCurrManager),
    EntrySource: entrySource,
    EntryTimestamp: raw.EntryTimestamp ?? '',
    PredictedAttrition_LR: raw.PredictedAttrition_LR ?? '',
    PredictedProbability_LR: raw.PredictedProbability_LR ?? '',
    PredictedAttrition_RF: raw.PredictedAttrition_RF ?? '',
    PredictedProbability_RF: raw.PredictedProbability_RF ?? '',
    RF_Threshold: raw.RF_Threshold ?? '',
    salaryBand: deriveSalaryBand(monthlyIncome),
    isLabelled: attrition === 'Yes' || attrition === 'No',
  };
}

/**
 * Central real-data loader reading from /data/Employee Attrition dataset.csv via Vite API.
 * Never falls back to fake or mock data.
 */
export async function fetchRealDataset(): Promise<{
  records: EmployeeRecord[];
  headers: string[];
  originalCount: number;
  dashboardCount: number;
  backups: string[];
}> {
  const res = await fetch('/api/dataset', { cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to load dataset from /data.');
  }
  const typed = data as DatasetApiResponse;
  return {
    records: typed.rows.map(normalizeCsvRow),
    headers: typed.headers,
    originalCount: typed.originalCount,
    dashboardCount: typed.dashboardCount,
    backups: typed.backups ?? [],
  };
}

export async function fetchModelArtifacts(): Promise<ModelArtifactsSummary> {
  const res = await fetch('/api/models', { cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to load trained model artifacts.');
  }
  return data as ModelArtifactsSummary;
}

export async function predictEmployeeOnly(
  employeeInput: Record<string, string | number>
): Promise<SinglePredictionResult> {
  const res = await fetch('/api/predict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeInput }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Failed to predict attrition.');
    (err as Error & { code?: string }).code = data?.code;
    throw err;
  }
  return data as SinglePredictionResult;
}

export async function submitNewEmployeePrediction(
  employeeInput: Record<string, string | number>,
  allowDuplicate = false
): Promise<PredictionSaveResponse> {
  const res = await fetch('/api/predict-and-save', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeInput, allowDuplicate }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Failed to predict and save employee.');
    (err as Error & { code?: string }).code = data?.code;
    throw err;
  }
  return data as PredictionSaveResponse;
}

export async function updateEntryAttrition(
  employeeNumber: number,
  actualAttrition: 'Yes' | 'No' | ''
): Promise<void> {
  const res = await fetch('/api/update-attrition', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeNumber, actualAttrition }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to update attrition outcome.');
  }
}

/**
 * Ground-truth rows ONLY: excludes unlabelled dashboard predictions so EDA/KPIs never mix predictions with real outcomes.
 */
export function getLabelledEmployees(allRecords: EmployeeRecord[]): EmployeeRecord[] {
  return allRecords.filter((r) => r.isLabelled && (r.EntrySource === 'original' || r.Attrition === 'Yes' || r.Attrition === 'No'));
}

export function getDashboardEntries(allRecords: EmployeeRecord[]): EmployeeRecord[] {
  return allRecords
    .filter((r) => r.EntrySource === 'dashboard')
    .sort((a, b) => b.EmployeeNumber - a.EmployeeNumber);
}

export const TENURE_BUCKETS = [
  { label: '0–1 yr', min: 0, max: 1.99 },
  { label: '2–4 yrs', min: 2, max: 4.99 },
  { label: '5–9 yrs', min: 5, max: 9.99 },
  { label: '10+ yrs', min: 10, max: 99 },
];

export function filterLabelledEmployees(
  labelled: EmployeeRecord[],
  filters: GlobalFilters
): EmployeeRecord[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return labelled.filter((emp) => {
    if (filters.department !== 'All' && emp.Department !== filters.department) return false;
    if (filters.attrition !== 'All' && emp.Attrition !== filters.attrition) return false;
    if (filters.overTime !== 'All' && emp.OverTime !== filters.overTime) return false;
    if (filters.businessTravel !== 'All' && emp.BusinessTravel !== filters.businessTravel) return false;
    if (filters.selectedJobRole && emp.JobRole !== filters.selectedJobRole) return false;

    if (filters.selectedTenureBucket) {
      const bucket = TENURE_BUCKETS.find((b) => b.label === filters.selectedTenureBucket);
      if (bucket && (emp.YearsAtCompany < bucket.min || emp.YearsAtCompany > bucket.max)) {
        return false;
      }
    }

    if (query) {
      const hay = `${emp.id} ${emp.EmployeeNumber} ${emp.JobRole} ${emp.Department} ${emp.EducationField} ${emp.Gender} ${emp.MaritalStatus}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }

    return true;
  });
}

export function computeRealKpis(
  filteredLabelled: EmployeeRecord[],
  allRecords: EmployeeRecord[]
): KpiSummary {
  const totalLabelled = filteredLabelled.length;
  const attrited = filteredLabelled.filter((e) => e.Attrition === 'Yes');
  const attritedCount = attrited.length;
  const retainedCount = totalLabelled - attritedCount;
  const attritionRate = totalLabelled > 0 ? Number(((attritedCount / totalLabelled) * 100).toFixed(1)) : 0;

  const otPool = filteredLabelled.filter((e) => e.OverTime === 'Yes');
  const nonOtPool = filteredLabelled.filter((e) => e.OverTime === 'No');
  const overtimeAttritionRate =
    otPool.length > 0
      ? Number(((otPool.filter((e) => e.Attrition === 'Yes').length / otPool.length) * 100).toFixed(1))
      : 0;
  const nonOvertimeAttritionRate =
    nonOtPool.length > 0
      ? Number(((nonOtPool.filter((e) => e.Attrition === 'Yes').length / nonOtPool.length) * 100).toFixed(1))
      : 0;

  const avgMonthlyIncome =
    totalLabelled > 0
      ? Math.round(filteredLabelled.reduce((s, e) => s + e.MonthlyIncome, 0) / totalLabelled)
      : 0;

  const avgTenureAtCompany =
    totalLabelled > 0
      ? Number((filteredLabelled.reduce((s, e) => s + e.YearsAtCompany, 0) / totalLabelled).toFixed(1))
      : 0;

  const avgJobSatisfaction =
    totalLabelled > 0
      ? Number((filteredLabelled.reduce((s, e) => s + e.JobSatisfaction, 0) / totalLabelled).toFixed(2))
      : 0;

  const newEntriesAdded = allRecords.filter((e) => e.EntrySource === 'dashboard').length;

  return {
    totalLabelled,
    attritedCount,
    retainedCount,
    attritionRate,
    overtimeAttritionRate,
    nonOvertimeAttritionRate,
    avgMonthlyIncome,
    avgTenureAtCompany,
    avgJobSatisfaction,
    newEntriesAdded,
  };
}

export function buildDepartmentBreakdown(employees: EmployeeRecord[]) {
  const map = new Map<string, EmployeeRecord[]>();
  for (const emp of employees) {
    const arr = map.get(emp.Department) ?? [];
    arr.push(emp);
    map.set(emp.Department, arr);
  }
  return Array.from(map.entries())
    .map(([department, list]) => {
      const attrited = list.filter((e) => e.Attrition === 'Yes').length;
      const retained = list.length - attrited;
      const attritionRate = list.length > 0 ? Number(((attrited / list.length) * 100).toFixed(1)) : 0;
      const avgIncome = list.length > 0 ? Math.round(list.reduce((s, e) => s + e.MonthlyIncome, 0) / list.length) : 0;
      return { department, total: list.length, attrited, retained, attritionRate, avgIncome };
    })
    .sort((a, b) => b.attritionRate - a.attritionRate);
}

export function buildJobRoleBreakdown(employees: EmployeeRecord[]) {
  const map = new Map<string, EmployeeRecord[]>();
  for (const emp of employees) {
    const arr = map.get(emp.JobRole) ?? [];
    arr.push(emp);
    map.set(emp.JobRole, arr);
  }
  return Array.from(map.entries())
    .map(([jobRole, list]) => {
      const attrited = list.filter((e) => e.Attrition === 'Yes').length;
      const retained = list.length - attrited;
      const attritionRate = list.length > 0 ? Number(((attrited / list.length) * 100).toFixed(1)) : 0;
      return { jobRole, total: list.length, attrited, retained, attritionRate };
    })
    .sort((a, b) => b.attritionRate - a.attritionRate);
}

export function buildTenureOvertimeBreakdown(employees: EmployeeRecord[]) {
  return TENURE_BUCKETS.map((b) => {
    const group = employees.filter((e) => e.YearsAtCompany >= b.min && e.YearsAtCompany <= b.max);
    const otGroup = group.filter((e) => e.OverTime === 'Yes');
    const noOtGroup = group.filter((e) => e.OverTime === 'No');

    const overtimeRate =
      otGroup.length > 0
        ? Number(((otGroup.filter((e) => e.Attrition === 'Yes').length / otGroup.length) * 100).toFixed(1))
        : 0;
    const standardRate =
      noOtGroup.length > 0
        ? Number(((noOtGroup.filter((e) => e.Attrition === 'Yes').length / noOtGroup.length) * 100).toFixed(1))
        : 0;

    return {
      tenure: b.label,
      overtimeRate,
      standardRate,
      headcount: group.length,
    };
  });
}

export function buildTravelBreakdown(employees: EmployeeRecord[]) {
  const map = new Map<string, EmployeeRecord[]>();
  for (const emp of employees) {
    const arr = map.get(emp.BusinessTravel) ?? [];
    arr.push(emp);
    map.set(emp.BusinessTravel, arr);
  }
  return Array.from(map.entries()).map(([travel, list]) => {
    const attrited = list.filter((e) => e.Attrition === 'Yes').length;
    const rate = list.length > 0 ? Number(((attrited / list.length) * 100).toFixed(1)) : 0;
    return {
      travel: travel.replace(/_/g, ' '),
      rawTravel: travel,
      total: list.length,
      attrited,
      attritionRate: rate,
    };
  });
}

export function buildSalaryBandBreakdown(employees: EmployeeRecord[]) {
  const bands: SalaryBand[] = ['Entry', 'Mid', 'Senior', 'Executive'];
  return bands.map((band) => {
    const list = employees.filter((e) => e.salaryBand === band);
    const attrited = list.filter((e) => e.Attrition === 'Yes').length;
    const retained = list.length - attrited;
    const attritionRate = list.length > 0 ? Number(((attrited / list.length) * 100).toFixed(1)) : 0;
    return { band, total: list.length, attrited, retained, attritionRate };
  });
}

export function buildDeptSatisfactionMatrix(employees: EmployeeRecord[]) {
  const departments = Array.from(new Set(employees.map((e) => e.Department))).sort();
  const scores = [1, 2, 3, 4] as const;
  return departments.map((department) => {
    const deptRows = employees.filter((e) => e.Department === department);
    const cells = scores.map((score) => {
      const subset = deptRows.filter((e) => e.JobSatisfaction === score);
      const attrited = subset.filter((e) => e.Attrition === 'Yes').length;
      const rate = subset.length > 0 ? Number(((attrited / subset.length) * 100).toFixed(1)) : 0;
      return { score, count: subset.length, attrited, rate };
    });
    return { department, cells };
  });
}
