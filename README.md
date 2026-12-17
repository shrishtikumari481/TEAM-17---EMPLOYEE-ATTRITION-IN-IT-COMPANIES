# PulseHR — Employee Attrition Analytics

An interactive workforce analytics and attrition-prediction dashboard built with **React 18**, **TypeScript**, **Vite 6**, **Tailwind CSS v4**, **Recharts**, and a **Node.js data & ML backend** backed strictly by `/data/Employee Attrition dataset.csv`.

> **Live Dashboard:** `https://<your-render-app>.onrender.com` *(Deploy this GitHub repository on Render using `render.yaml`, then replace this link with your live URL.)*

---

## Architecture & Data Flow

```text
/data/Employee Attrition dataset.csv   (real 1,470 IBM HR records + dashboard entries)
        │
        ├──► /data/backups/            (automatic timestamped backup before schema upgrade)
        │
        ▼
server/attritionEngine.mjs             (CSV parser, atomic temp-file writer, duplicate guard,
        │                               80/20 stratified trainer, SHAP decomposition)
        ▼
/models/attrition_models.json          (persisted Logistic Regression + 90-tree Random Forest
        │                               artifacts, scalers, medians/modes, ROC & CM metrics)
        ▼
server/apiHandler.mjs                  (shared /api/* endpoints used by Vite dev & production)
        ├──► vite.config.ts            (dev middleware)
        └──► server/server.mjs         (production HTTP server: serves dist/ + /api/*)
                │
                ▼
        src/utils/data.ts              (central real-data loader, no mock fallback)
                ├──► Overview & Workforce Analytics  (uses ONLY labelled ground-truth rows)
                ├──► Employee Directory              (Original Dataset vs. New Entries (predicted))
                ├──► Model Comparison                (LR vs. Initial RF vs. Tuned RF cards, ROC, CM)
                ├──► New Employee Prediction         (17-field form, dual predictions, SHAP, CSV save)
                └──► Final Prediction (Best Model)   (criterion-based LR vs Tuned RF selection & SHAP)
```

---

## Pages & Features

1. **Overview (`src/views/OverviewView.tsx`)**
   - 5 KPI cards computed strictly from labelled ground-truth rows (`Attrition Rate`, `Labelled Workforce`, `OverTime Exit Rate`, `Avg Monthly Income`, `New Entries Added`).
   - Clickable **Attrition Rate by Job Role** and **Department Attrition & Headcount** charts that cross-filter the dashboard.

2. **Workforce Analytics (`src/views/AnalyticsView.tsx`)**
   - **Overtime Impact Across Tenure Cohorts**, **Attrition by Business Travel**, **Attrition & Retention by Income Band**, and **Department × Job Satisfaction Attrition Matrix**.

3. **Employee Directory (`src/views/DirectoryView.tsx`)**
   - Toggle between **Original Dataset** (searchable, sortable, paginated) and **New Entries (predicted)** (`EntrySource = "dashboard"`).
   - Inspect full employee details in [`src/components/EmployeeDrawer.tsx`](src/components/EmployeeDrawer.tsx), optionally update real `Attrition` outcomes (`Yes`/`No`) later, and download the updated CSV.

4. **Model Comparison (`src/views/ModelComparisonView.tsx`)**
   - Side-by-side metric cards (`Accuracy`, `Precision`, `Recall`, `F1`, `ROC-AUC`) for **Logistic Regression**, **Initial Random Forest (`t = 0.50`)**, and **Tuned Random Forest (`t = 0.21`)**.
   - Grouped bar chart with metric view selector, ROC curves, confusion matrix heatmaps, and an honest recall-focused summary.

5. **New Employee Prediction (`src/views/NewEmployeePredictionView.tsx`)**
   - 17-field form (`src/components/EmployeeForm.tsx`) using ranges and options derived from the real dataset (with remaining 13 model features auto-filled from dataset medians/modes and disclosed on screen).
   - Cross-field validation (`YearsInCurrentRole <= YearsAtCompany <= TotalWorkingYears`, `TotalWorkingYears <= Age - 14`, etc.).
   - Outputs dual **Logistic Regression** + **Tuned Random Forest** model-estimated probabilities, risk badge (`Low < 20%`, `Medium 20–44.9%`, `High ≥ 45%`), and **Why this prediction?** real SHAP waterfall + feature contribution table.

6. **Final Prediction (Best Model) (`src/views/FinalPredictionView.tsx`)**
   - **Criterion-based Model Selection**: Choose the best candidate between **Logistic Regression (`t = 0.50`)** and **Tuned Random Forest (`t = 0.21`)** by **F1-score** (default), **Recall**, **ROC-AUC** (automatically excluding models without reported AUC), or **Accuracy** (with an explicit imbalanced-data caution banner).
   - **Dual Verification & Agreement**: Runs both models on the shared 17-field form (`GET FINAL PREDICTION`), displays both gauges side-by-side, flags whether both models agree or disagree (`Borderline case: models disagree, treat with caution`), highlights the selected model's **FINAL OUTPUT** (`Attrition likely` / `Attrition unlikely`, Risk Tier, `"Decided by: <model> (selected by <criterion>)"`), and plots **real SHAP contributions for whichever model was selected**.
   - **Optional Save to Dataset**: Includes a **Save to dataset** button reusing the existing atomic CSV append pipeline (`EntrySource = "dashboard"`, blank `Attrition`).

---

## New-Entry Save Behaviour & Ground-Truth Isolation

- On first run, `ensureDatasetSchema()` creates a timestamped backup in `/data/backups/` and adds `EntrySource = "original"` plus 6 tracking columns (`EntryTimestamp`, `PredictedAttrition_LR`, `PredictedProbability_LR`, `PredictedAttrition_RF`, `PredictedProbability_RF`, `RF_Threshold`) to existing rows.
- Every new prediction appended via **PREDICT EMPLOYEE ATTRITION**:
  - Leaves `Attrition` **blank (`""`)**—never fabricating a ground-truth outcome.
  - Assigns `EntrySource = "dashboard"`, an ISO timestamp, unique `EmployeeNumber = max + 1`, and both models' predictions/probabilities.
  - Prevents consecutive duplicate submissions and writes atomically (`*.tmp` → rename) with clear file-lock error messages.
  - Immediately refreshes frontend state so **New entries added** and **New Entries (predicted)** update live without restarting, while all EDA charts, KPIs, and model metrics remain strictly isolated to labelled ground-truth rows.
- If `/data/Employee Attrition dataset.csv` is missing, the app displays an explicit error banner asking you to add it—never falling back to fake data.

---

## Running Locally

### Development Mode
```powershell
# 1. Install dependencies
npm.cmd install

# 2. Start the development server + API middleware
npm.cmd run dev -- --port 5173 --host 127.0.0.1
```
Open **http://127.0.0.1:5173/** in your browser (or double-click `start-dashboard.bat` on Windows).

### Production Mode (Local Preview of Cloud Build)
```powershell
npm.cmd run build
npm.cmd start
```
Then open **http://127.0.0.1:3000/**.

---

## Deploying Live from GitHub (Render)

1. Push this repository to GitHub (`git init`, `git add .`, `git commit`, `git push -u origin main`).
2. Log in to [Render](https://render.com) → **New +** → **Blueprint** (or **Web Service**) and connect your GitHub repository.
3. Render automatically reads `render.yaml` (`Build Command: npm install && npm run build`, `Start Command: npm start`, `Health Check: /api/health`).
4. Once live, copy your `https://...onrender.com` URL into the **Live Dashboard** link at the top of this README.

> **Note on Ephemeral Disks:** On Render's free plan, newly saved CSV rows live in the running container until the service restarts/redeploys (use **Export / Download Updated CSV** anytime to save locally, or attach a Render Persistent Disk mounted at `/data` for permanent cloud storage).
