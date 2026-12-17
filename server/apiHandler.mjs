import fs from 'node:fs';
import {
  BACKUP_DIR,
  CSV_PATH,
  FORM_FEATURE_FIELDS,
  ensureDatasetSchema,
  loadOrTrainModels,
  predictAndSaveEmployee,
  predictOnlyEmployee,
  updateDashboardEntryAttrition,
} from './attritionEngine.mjs';

const MAX_JSON_BODY_BYTES = 1024 * 1024; // 1 MB guard

const ERROR_STATUS_MAP = {
  DATA_FILE_MISSING: 404,
  VALIDATION_ERROR: 400,
  INVALID_JSON: 400,
  PAYLOAD_TOO_LARGE: 413,
  DUPLICATE_ENTRY: 409,
  FILE_LOCKED: 423,
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BODY_BYTES) {
        const err = new Error('Request payload exceeds 1 MB limit.');
        err.code = 'PAYLOAD_TOO_LARGE';
        reject(err);
        req.destroy();
        return;
      }
      raw += chunk;
    });

    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const err = new Error('Invalid JSON request body.');
        err.code = 'INVALID_JSON';
        reject(err);
      }
    });

    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

/**
 * Shared HTTP API request handler used by both Vite dev middleware and the standalone production server.
 * Expects req.url to start with '/api/'.
 */
export async function handleApiRequest(req, res) {
  const urlPath = (req.url || '').split('?')[0];

  try {
    if (req.method === 'GET' && urlPath === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'pulsehr-attrition-api' });
    }

    if (req.method === 'GET' && urlPath === '/api/dataset') {
      const { headers, rows } = ensureDatasetSchema();
      const backups = fs.existsSync(BACKUP_DIR)
        ? fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.csv'))
        : [];
      const originalCount = rows.filter(
        (r) => r.EntrySource === 'original' || r.Attrition === 'Yes' || r.Attrition === 'No'
      ).length;
      const dashboardCount = rows.filter((r) => r.EntrySource === 'dashboard').length;
      return sendJson(res, 200, {
        headers,
        rows,
        totalRows: rows.length,
        originalCount,
        dashboardCount,
        backups,
      });
    }

    if (req.method === 'GET' && urlPath === '/api/models') {
      const artifact = loadOrTrainModels();
      return sendJson(res, 200, {
        trainedAt: artifact.trainedAt,
        datasetRowCount: artifact.datasetRowCount,
        trainCount: artifact.trainCount,
        testCount: artifact.testCount,
        testPositiveCount: artifact.testPositiveCount,
        metrics: artifact.metrics,
        numericStats: artifact.preprocessor.numericStats,
        categoricalStats: artifact.preprocessor.categoricalStats,
        formFields: FORM_FEATURE_FIELDS,
      });
    }

    if (req.method === 'POST' && urlPath === '/api/predict') {
      const body = await readJsonBody(req);
      const artifact = loadOrTrainModels();
      const prediction = predictOnlyEmployee(body.employeeInput ?? {}, artifact);
      return sendJson(res, 200, prediction);
    }

    if (req.method === 'POST' && urlPath === '/api/predict-and-save') {
      const body = await readJsonBody(req);
      const artifact = loadOrTrainModels();
      const result = predictAndSaveEmployee(body.employeeInput ?? {}, artifact, {
        allowDuplicate: Boolean(body.allowDuplicate),
      });
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && urlPath === '/api/update-attrition') {
      const body = await readJsonBody(req);
      const updated = updateDashboardEntryAttrition(body.employeeNumber, body.actualAttrition ?? '');
      return sendJson(res, 200, { ok: true, ...updated });
    }

    if (req.method === 'GET' && urlPath === '/api/download-csv') {
      if (!fs.existsSync(CSV_PATH)) {
        return sendJson(res, 404, {
          code: 'DATA_FILE_MISSING',
          error: 'Dataset file not found in /data.',
        });
      }
      const csvText = fs.readFileSync(CSV_PATH, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Employee_Attrition_dataset_updated.csv"'
      );
      return res.end(csvText);
    }

    return sendJson(res, 404, { error: 'Unknown API endpoint' });
  } catch (err) {
    const code = err?.code || 'SERVER_ERROR';
    const status = ERROR_STATUS_MAP[code] ?? 500;
    return sendJson(res, status, {
      code,
      error: err?.message || 'Unexpected server error',
    });
  }
}
