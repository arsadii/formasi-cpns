import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'build', 'client');
const API_URL = 'https://api-rekrutmen.bkn.go.id/portal/api/spf/01a1f6d0-b9de-7098-8ffc-ea929f5ad285';
const CACHE_MS = 6 * 60 * 60 * 1000;
const CACHE_FILE = path.join(__dirname, 'data', 'formasi-cache.json');
let cache = { at: 0, data: null };
let syncPromise = null;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function sendJson(res, status, payload, req) {
  const body = Buffer.from(JSON.stringify(payload));
  if (String(req.headers['accept-encoding'] || '').includes('gzip')) {
    return zlib.gzip(body, (error, compressed) => {
      if (error) return send(res, 500, JSON.stringify({ ok: false, message: 'Gagal menyiapkan data.' }));
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Encoding': 'gzip', 'Cache-Control': 'no-store', 'Vary': 'Accept-Encoding' });
      res.end(compressed);
    });
  }
  return send(res, status, body);
}

async function getFormasi() {
  if (cache.data && Date.now() - cache.at < CACHE_MS) return cache.data;
  if (syncPromise) return syncPromise;
  syncPromise = syncFormasi();
  try { return await syncPromise; } catch (error) {
    if (cache.data) {
      console.error('Using stale formasi cache after sync failure:', error.message);
      return cache.data;
    }
    throw error;
  } finally { syncPromise = null; }
}

async function syncFormasi() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  try {
    const upstream = await fetch(API_URL, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'FormasiCPNS2026/1.0 (public search portal)'
      }
    });
    const payload = await upstream.json();
    if (!upstream.ok || payload.error || !Array.isArray(payload.data)) {
      const message = payload?.message || `Sumber resmi mengembalikan HTTP ${upstream.status}`;
      throw new Error(message);
    }
    cache = { at: Date.now(), data: payload.data };
    await fs.promises.mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await fs.promises.writeFile(CACHE_FILE, JSON.stringify(cache));
    return cache.data;
  } finally {
    clearTimeout(timer);
  }
}

function restoreCache() {
  try {
    const saved = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    if (saved?.at && Array.isArray(saved.data)) cache = saved;
  } catch { /* Cache kosong pada deploy pertama atau setelah storage dibersihkan. */ }
}

function safeFile(urlPath) {
  const clean = urlPath === '/' ? '/index.html' : urlPath;
  const file = path.normalize(path.join(ROOT, clean));
  return file.startsWith(ROOT) ? file : null;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, source: API_URL }, req);
  }
  if (pathname === '/api/formasi') {
    try {
      const data = await getFormasi();
      return sendJson(res, 200, { ok: true, updatedAt: new Date(cache.at).toISOString(), cacheTtlHours: 6, data }, req);
    } catch (error) {
      return sendJson(res, 502, { ok: false, message: error.message, source: API_URL }, req);
    }
  }
  if (pathname.startsWith('/api/')) {
    return sendJson(res, 404, { ok: false, message: 'Rute API tidak ditemukan.' }, req);
  }

  const file = safeFile(pathname);
  if (!file) return send(res, 403, JSON.stringify({ error: 'Forbidden' }));
  fs.readFile(file, (error, buffer) => {
    if (error) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': type.includes('html') ? 'no-cache' : 'public, max-age=300' });
    res.end(buffer);
  });
});

restoreCache();
setInterval(() => {
  if (cache.data && Date.now() - cache.at >= CACHE_MS) syncFormasi().catch((error) => console.error('Scheduled formasi sync failed:', error.message));
}, CACHE_MS);
server.listen(PORT, '0.0.0.0', () => console.log(`Formasi CPNS 2026 listening on ${PORT}`));
