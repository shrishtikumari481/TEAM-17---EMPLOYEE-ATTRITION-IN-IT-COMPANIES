import { toPng } from 'html-to-image';
import { EmployeeRecord } from '../types/attrition';

export function exportEmployeesToCsv(
  employees: EmployeeRecord[],
  filename = 'employee-attrition-filtered.csv'
) {
  const headers = [
    'EmployeeNumber',
    'Age',
    'Attrition',
    'Department',
    'JobRole',
    'JobLevel',
    'Gender',
    'MonthlyIncome',
    'OverTime',
    'BusinessTravel',
    'DistanceFromHome',
    'JobSatisfaction',
    'EnvironmentSatisfaction',
    'WorkLifeBalance',
    'TotalWorkingYears',
    'YearsAtCompany',
    'YearsInCurrentRole',
    'YearsSinceLastPromotion',
    'YearsWithCurrManager',
    'EntrySource',
    'EntryTimestamp',
    'PredictedAttrition_LR',
    'PredictedProbability_LR',
    'PredictedAttrition_RF',
    'PredictedProbability_RF',
    'RF_Threshold',
  ];

  const escapeCell = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = employees.map((e) =>
    [
      e.EmployeeNumber,
      e.Age,
      e.Attrition,
      e.Department,
      e.JobRole,
      e.JobLevel,
      e.Gender,
      e.MonthlyIncome,
      e.OverTime,
      e.BusinessTravel,
      e.DistanceFromHome,
      e.JobSatisfaction,
      e.EnvironmentSatisfaction,
      e.WorkLifeBalance,
      e.TotalWorkingYears,
      e.YearsAtCompany,
      e.YearsInCurrentRole,
      e.YearsSinceLastPromotion,
      e.YearsWithCurrManager,
      e.EntrySource,
      e.EntryTimestamp,
      e.PredictedAttrition_LR,
      e.PredictedProbability_LR,
      e.PredictedAttrition_RF,
      e.PredictedProbability_RF,
      e.RF_Threshold,
    ]
      .map(escapeCell)
      .join(',')
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportDashboardToPng(
  element: HTMLElement | null,
  filename = 'pulsehr-dashboard.png'
) {
  if (!element) return;
  const isDark = document.documentElement.classList.contains('dark');
  const dataUrl = await toPng(element, {
    cacheBust: true,
    pixelRatio: 2,
    skipFonts: true,
    backgroundColor: isDark ? '#060b19' : '#f1f5f9',
  });
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}
