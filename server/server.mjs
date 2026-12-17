import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { handleApiRequest } from './apiHandler.mjs';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.statusCode = 200;
  res.setHeader('Content-Type', contentType);
  if (filePath.includes(`${path.sep}assets${path.sep}`)) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const rawUrl = req.url || '/';
  if (rawUrl.startsWith('/api/')) {
    await handleApiRequest(req, res);
    return;
  }

  if (!fs.existsSync(DIST_DIR)) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('Frontend build not found in /dist. Run "npm run build" before starting the production server.');
    return;
  }

  const reqPath = decodeURIComponent(rawUrl.split('?')[0]);
  const safeRelative = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(DIST_DIR, safeRelative);

  // Prevent path traversal outside dist/
  if (resolvedPath.startsWith(DIST_DIR + path.sep) && fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
    serveStaticFile(res, resolvedPath);
    return;
  }

  // SPA fallback for client routes
  const indexHtml = path.resolve(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    serveStaticFile(res, indexHtml);
    return;
  }

  res.statusCode = 404;
  res.end('Not found');
});

server.listen(PORT, HOST, () => {
  console.log(`PulseHR production server listening on http://${HOST}:${PORT}`);
});
