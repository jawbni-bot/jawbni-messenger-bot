// قراءة الأجوبة بصوت جمال (ar-MA-JamalNeural) عبر edge-tts (مجاني، بلا مفتاح). كنشغلوه كعملية بايثون صغيرة.
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const VOICE = 'ar-MA-JamalNeural';
const MAX_CHARS = 600;
const cache = new Map(); // hash -> Buffer (LRU بسيط، سقف 5 ميغا)
let cacheBytes = 0;
const CACHE_MAX = 5 * 1048576;

function clean(t) {
  return String(t || '').replace(/[*_`#>~|]/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
}

function run(text) {
  return new Promise((resolve, reject) => {
    const file = path.join(os.tmpdir(), 'tts-' + crypto.randomBytes(6).toString('hex') + '.mp3');
    const done = (fn, v) => { fs.unlink(file, () => {}); fn(v); };
    const p = spawn('python3', ['-m', 'edge_tts', '--voice', VOICE, '--rate=-5%', '--text=' + text, '--write-media', file], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    const timer = setTimeout(() => { p.kill('SIGKILL'); done(reject, new Error('tts timeout')); }, 20000);
    p.stderr.on('data', (c) => { if (err.length < 500) err += c; });
    p.on('error', (e) => { clearTimeout(timer); done(reject, e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      fs.readFile(file, (e, b) => { if (code === 0 && !e && b.length > 500 && b.length < 2 * 1048576) done(resolve, b); else done(reject, new Error('edge-tts ' + code + ' ' + err.slice(-200))); });
    });
  });
}

async function synth(raw) {
  const text = clean(raw);
  if (text.length < 2) { const e = new Error('empty'); e.user = 'ما كاين والو نقراو.'; throw e; }
  const key = crypto.createHash('sha1').update(text).digest('hex');
  const hit = cache.get(key);
  if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const buf = await run(text);
  cache.set(key, buf); cacheBytes += buf.length;
  while (cacheBytes > CACHE_MAX && cache.size) { const k = cache.keys().next().value; cacheBytes -= cache.get(k).length; cache.delete(k); }
  return buf;
}

module.exports = { synth, clean, VOICE };
