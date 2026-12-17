export type Department = 'Sales' | 'Research & Development' | 'Human Resources';

export type AttritionOutcome = 'Yes' | 'No' | '';

export type EntrySource = 'original' | 'dashboard';

export type SalaryBand = 'Entry' | 'Mid' | 'Senior' | 'Executive';

export interface EmployeeRecord {
  id: string; // e.g. EMP-1
  EmployeeNumber: number;
  Age: number;
  Attrition: AttritionOutcome;
  BusinessTravel: string;
  DailyRate: number;
  Department: string;
  DistanceFromHome: number;
  Education: number;
  EducationField: string;
  EmployeeCount: number;
  EnvironmentSatisfaction: number;
  Gender: string;
  HourlyRate: number;
  JobInvolvement: number;
  JobLevel: number;
  JobRole: string;
  JobSatisfaction: number;
  MaritalStatus: string;
  MonthlyIncome: number;
  MonthlyRate: number;
  NumCompaniesWorked: number;
  Over18: string;
  OverTime: 'Yes' | 'No' | string;
  PercentSalaryHike: number;
  PerformanceRating: number;
  RelationshipSatisfaction: number;
  StandardHours: number;
  StockOptionLevel: number;
  TotalWorkingYears: number;
  TrainingTimesLastYear: number;
  WorkLifeBalance: number;
  YearsAtCompany: number;
  YearsInCurrentRole: number;
  YearsSinceLastPromotion: number;
  YearsWithCurrManager: number;
  // Dashboard-added tracking columns
  EntrySource: EntrySource;
  EntryTimestamp: string;
  PredictedAttrition_LR: string;
  PredictedProbability_LR: string;
  PredictedAttrition_RF: string;
  PredictedProbability_RF: string;
  RF_Threshold: string;
  // Derived display helpers (from real fields only)
  salaryBand: SalaryBand;
  isLabelled: boolean;
}

export type NavTab =
  | 'overview'
  | 'analytics'
  | 'directory'
  | 'model-comparison'
  | 'new-prediction'
  | 'final-prediction';

export interface GlobalFilters {
  department: string; // 'All' or exact Department from CSV
  attrition: 'All' | 'Yes' | 'No';
  overTime: 'All' | 'Yes' | 'No';
  businessTravel: string; // 'All' or exact value
  searchQuery: string;
  selectedJobRole: string | null;
  selectedTenureBucket: string | null;
}

export interface KpiSummary {
  totalLabelled: number;
  attritedCount: number;
  retainedCount: number;
  attritionRate: number;
  overtimeAttritionRate: number;
  nonOvertimeAttritionRate: number;
  avgMonthlyIncome: number;
  avgTenureAtCompany: number;
  avgJobSatisfaction: number;
  newEntriesAdded: number;
}

export interface ConfusionMatrixCounts {
  tn: number;
  fp: number;
  fn: number;
  tp: number;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
}

export interface ModelMetricEntry {
  name: string;
  threshold: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
  confusionMatrix: ConfusionMatrixCounts;
  rocCurve: RocPoint[];
}

export interface ModelArtifactsSummary {
  trainedAt: string;
  datasetRowCount: number;
  trainCount: number;
  testCount: number;
  testPositiveCount: number;
  metrics: {
    logisticRegression: ModelMetricEntry;
    initialRandomForest: ModelMetricEntry;
    tunedRandomForest: ModelMetricEntry;
  };
  numericStats: Record<string, { min: number; max: number; median: number; mean: number; std: number }>;
  categoricalStats: Record<string, { options: string[]; mode: string }>;
  formFields: string[];
}

export interface ShapContribution {
  feature: string;
  value: string;
  rfContribution: number; // percentage points
  lrContribution: number; // percentage points
  lrLogOddsContribution: number;
}

export interface SinglePredictionResult {
  normalizedInput: Record<string, string | number>;
  filledAutoFields: { field: string; value: string | number; method: 'median' | 'mode' }[];
  probLr: number;
  predLr: 'Yes' | 'No';
  probRf: number;
  predRf: 'Yes' | 'No';
  rfThreshold: number;
  rfBaseProb: number;
  lrBaseProb: number;
  lrBaseLogOdds: number;
  contributions: ShapContribution[];
}

export interface PredictionSaveResponse {
  savedRowNumber: number;
  employeeNumber: number;
  savedRow: Record<string, string>;
  prediction: SinglePredictionResult;
}
