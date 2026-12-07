// تطبيق الويب ديال جاوبني: API ديال الشات والتحميل + الملفات الثابتة (PWA)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { chatGroq } = require('./groq');
const { download, cleanup } = require('./downloader');
const { extractUrl, isSupportedUrl } = require('./links');

const ICONS = require('./icons');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
};

// حدود ضد السبام لكل IP (فالذاكرة)
const hits = new Map();
function limited(ip, key, max, windowMs = 60000) {
  const k = key + ':' + ip;
  const now = Date.now();
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) { hits.set(k, arr); return true; }
  arr.push(now); hits.set(k, arr); return false;
}
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.some((t) => now - t < 3600000)) hits.delete(k); }, 600000).unref();

const files = new Map(); // id -> { file, dir, size, name, timer }
let activeDownloads = 0;
const MAX_ACTIVE = 2;
const TTL_MS = 10 * 60 * 1000;

function dropFile(id) {
  const f = files.get(id);
  if (!f) return;
  clearTimeout(f.timer); files.delete(id); cleanup(f.dir);
}

function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readJson(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  return (xf ? String(xf).split(',')[0].trim() : req.socket.remoteAddress) || 'x';
}

async function handleApi(req, res, url) {
  const ip = clientIp(req);
  if (req.method === 'POST' && url.pathname === '/api/chat') {
    if (limited(ip, 'chat', 15)) return json(res, 429, { error: 'بطئ شوية، بزاف د الرسائل. عاود بعد دقيقة.' });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error: 'طلب ماشي صحيح' }); }
    try {
      const reply = await chatGroq(body.messages);
      return json(res, 200, { reply });
    } catch (e) {
      console.error('chat error:', e.message);
      return json(res, 502, { error: 'وقع مشكل فالذكاء الاصطناعي، عاود جرب.' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/download') {
    if (limited(ip, 'dl', 4)) return json(res, 429, { error: 'بزاف د التحميلات. عاود بعد دقيقة.' });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error: 'طلب ماشي صحيح' }); }
    const link = extractUrl(String(body.url || ''));
    if (!link || !isSupportedUrl(link)) return json(res, 400, { error: 'الرابط ماشي مدعوم. كندعمو TikTok و YouTube و Instagram و Facebook.' });
    if (activeDownloads >= MAX_ACTIVE) return json(res, 503, { error: 'السيرفر مشغول، عاود جرب من بعد شوية.' });
    activeDownloads++;
    try {
      const r = await download(link);
      const id = crypto.randomBytes(12).toString('hex');
      const timer = setTimeout(() => dropFile(id), TTL_MS); timer.unref();
      files.set(id, { file: r.file, dir: r.dir, size: r.size, timer });
      return json(res, 200, { id, size: r.size, url: `/api/file/${id}` });
    } catch (e) {
      console.error('download error:', String(e.message).slice(0, 200));
      if (e.code === 'TOO_BIG') return json(res, 413, { error: `الفيديو كبير بزاف (الحد ${config.maxVideoMB} ميغا).` });
      return json(res, 422, { error: 'ما قدرتش نحمل هاد الفيديو. تأكد أن الرابط عام (ماشي خاص)، ولا عاود جرب من بعد.' });
    } finally { activeDownloads--; }
  }
  const m = url.pathname.match(/^\/api\/file\/([a-f0-9]{24})$/);
  if (req.method === 'GET' && m) {
    const f = files.get(m[1]);
    if (!f) return json(res, 404, { error: 'الملف سالا. عاود حمل الفيديو.' });
    res.writeHead(200, {
      'content-type': 'video/mp4', 'content-length': f.size,
      'content-disposition': 'attachment; filename="jawbni-video.mp4"', 'cache-control': 'no-store',
    });
    fs.createReadStream(f.file).pipe(res);
    return;
  }
  return json(res, 404, { error: 'not found' });
}

function serveStatic(req, res, url) {
  let p = url.pathname === '/' ? '/index.html' : url.pathname;
  const icon = ICONS[p.slice(1)];
  if (icon) {
    res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' });
    res.end(Buffer.from(icon, 'base64'));
    return true;
  }
  let full;
  try { full = path.join(PUBLIC_DIR, decodeURIComponent(p)); } catch { res.writeHead(400); return res.end(); }
  if (!full.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) return false;
  const headers = { 'content-type': MIME[path.extname(full)] || 'application/octet-stream' };
  if (p === '/sw.js') headers['cache-control'] = 'no-cache';
  res.writeHead(200, headers);
  fs.createReadStream(full).pipe(res);
  return true;
}

module.exports = { handleApi, serveStatic, limited, files, dropFile };
