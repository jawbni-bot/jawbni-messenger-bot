const http = require('http');
const crypto = require('crypto');
const os = require('os');
const config = require('./config');
const { handleMessage } = require('./bot');
const { handleApi, serveStatic } = require('./web');

function verifySignature(raw, header) {
  if (!config.appSecret) return true; // إلا ما تحطش APP_SECRET ما كنتحققوش (غير للتجريب)
  if (!header || !header.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', config.appSecret).update(raw).digest('hex');
  const got = header.slice(7);
  return got.length === expected.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

// كيعالج الـ webhook ديال ماسنجر. كيرجع عدد الرسائل اللي تعالجات.
async function processBody(body, handler = handleMessage) {
  if (!body || body.object !== 'page') return 0;
  let n = 0;
  for (const entry of body.entry || []) {
    for (const ev of entry.messaging || []) {
      // غير رسائل نصية من مستعمل؛ نتجاهلو echo (رسائل الصفحة نفسها) والباقي
      if (!ev.message || ev.message.is_echo || !ev.sender || !ev.sender.id) continue;
      if (typeof ev.message.text !== 'string') continue;
      n++;
      handler(ev.sender.id, ev.message.text).catch((e) => console.error('handler error:', e.message));
    }
  }
  return n;
}

function createServer(handler) {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    if (req.method === 'GET' && url.pathname === '/webhook') {
      const ok = url.searchParams.get('hub.mode') === 'subscribe' &&
        config.verifyToken && url.searchParams.get('hub.verify_token') === config.verifyToken;
      if (ok) { res.writeHead(200); return res.end(url.searchParams.get('hub.challenge')); }
      res.writeHead(403); return res.end('forbidden');
    }
    if (req.method === 'POST' && url.pathname === '/webhook') {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => { size += c.length; if (size > 1e6) req.destroy(); else chunks.push(c); });
      req.on('end', async () => {
        const raw = Buffer.concat(chunks);
        if (!verifySignature(raw, req.headers['x-hub-signature-256'])) { res.writeHead(403); return res.end(); }
        let body;
        try { body = JSON.parse(raw.toString('utf8')); } catch { res.writeHead(400); return res.end(); }
        res.writeHead(200); res.end('EVENT_RECEIVED');
        await processBody(body, handler);
      });
      return;
    }
    if (req.method === 'GET' && url.pathname === '/selftest') {
      // فحص ذاتي محمي بـ VERIFY_TOKEN: كيجرب Groq و yt-dlp
      if (!config.verifyToken || url.searchParams.get('token') !== config.verifyToken) { res.writeHead(403); return res.end('forbidden'); }
      const { askGroq } = require('./groq');
      const { execFile } = require('child_process');
      const testUrl = url.searchParams.get('url');
      const { isSupportedUrl } = require('./links');
      const dlTest = testUrl && isSupportedUrl(testUrl)
        ? new Promise((r) => execFile(config.ytdlp, ['--ignore-config', '--no-playlist', '--no-warnings', '-s', '--print', '%(title)s | %(duration)ss | %(filesize,filesize_approx)s bytes', '--', testUrl], { timeout: 60000 }, (e, so, se) => r(e ? 'DL ERROR: ' + String(se || e.message).slice(0, 300) : so.trim())))
        : Promise.resolve(null);
      const diskP = new Promise((r) => execFile('df', ['-m', os.tmpdir()], (e, so) => r(e ? 'df error' : so.trim().split('\n').pop())));
      Promise.all([
        askGroq('جاوب بجملة وحدة بالدارجة: شنو سميتك؟').catch((e) => 'GROQ ERROR: ' + e.message),
        new Promise((r) => execFile(config.ytdlp, ['--version'], (e, so) => r(e ? 'YTDLP ERROR' : so.trim()))),
        dlTest,
        diskP,
      ]).then(([groq, ytdlp, download, disk]) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ groq, ytdlp, download, disk, mem_mb: Math.round(require('os').totalmem() / 1048576) })); });
      return;
    }
    if (url.pathname === '/health') { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); return res.end('جاوبني خدام ✅'); }
    if (url.pathname.startsWith('/api/')) { handleApi(req, res, url).catch((e) => { console.error(e); if (!res.headersSent) { res.writeHead(500); } res.end(); }); return; }
    if (req.method === 'GET' && serveStatic(req, res, url)) return;
    res.writeHead(404); res.end();
  });
}

if (require.main === module) {
  createServer(handleMessage).listen(config.port, () => console.log(`jawbni listening on ${config.port}`));
}

module.exports = { createServer, processBody, verifySignature };
