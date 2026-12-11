// تطبيق الويب ديال جاوبني: API ديال الشات والتحميل + الملفات الثابتة (PWA)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const { chatGroq, extractFacts } = require('./groq');
const { download, cleanup, QUALITIES } = require('./downloader');
const { extractUrl, isSupportedUrl } = require('./links');

const ICONS = require('./icons');
const { getWeather } = require('./weather');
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

// ميزانية البانضة الشهرية (فالذاكرة): كنوقفو التحميلات قبل ما الخدمة المجانية تتسد
let budgetMonth = new Date().toISOString().slice(0, 7);
let budgetBytes = 0;
function budgetLeft() {
  const m = new Date().toISOString().slice(0, 7);
  if (m !== budgetMonth) { budgetMonth = m; budgetBytes = 0; }
  return config.monthlyBudgetMB * 1048576 - budgetBytes;
}
const jobs = new Map(); // id -> { status, size, url, error, started }
const files = new Map(); // id -> { file, dir, size, name, timer }
let activeDownloads = 0;
const MAX_ACTIVE = 2;
const TTL_MS = 20 * 60 * 1000;

function dropFile(id) {
  const f = files.get(id);
  if (!f) return;
  clearTimeout(f.timer); files.delete(id); cleanup(f.dir);
}

// عداد مجهول: كل جهاز عندو معرّف عشوائي، ما كنسجلو لا IP لا محتوى لا معلومات شخصية
const CNT = 'https://abacus.jasoncameron.dev';
const NS = 'jawbni-u7k3q9x2';
const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca' }).format(d);
// العدّاد الخارجي بطيء بزاف بعض المرات: كنعطيوه 12 ثانية، وكنحتفظو بآخر قيمة ناجحة
const CNT_TIMEOUT = 12000;
const lastGood = new Map(); // key -> { v, t }
let staleUsed = 0;
let lastFetchOk = 0;
async function cget(key) {
  try {
    const r = await fetch(`${CNT}/get/${NS}/${key}`, { signal: AbortSignal.timeout(CNT_TIMEOUT) });
    if (r.status === 404) { lastGood.set(key, { v: 0, t: Date.now() }); lastFetchOk = Date.now(); return 0; }
    if (!r.ok) throw new Error('bad status ' + r.status);
    const v = (await r.json()).value;
    if (typeof v === 'number') { lastGood.set(key, { v, t: Date.now() }); lastFetchOk = Date.now(); }
    return typeof v === 'number' ? v : null;
  } catch {
    const lg = lastGood.get(key);
    if (lg) { staleUsed++; return lg.v; }
    return null;
  }
}
async function chit(key) {
  try { const r = await fetch(`${CNT}/hit/${NS}/${key}`, { signal: AbortSignal.timeout(6000) }); return r.ok; } catch { return false; }
}
// عدّاد نقي: كنتجاهلو المتصفحات الآلية (تجارب التطوير)
const isBot = (req) => /headless|puppeteer|playwright|selenium|phantom|lighthouse|bot\b|spider|crawl|curl|python|node-fetch|undici/i.test(String(req.headers['user-agent'] || ''));
// عدّاد محلي (فالذاكرة): كيخدم كاحتياطي إلا ما جاوبش العدّاد الخارجي
const localDev = new Set();
const localDay = new Map(); // day -> Set(ids)
function localHit(id, day) {
  try {
    localDev.add(id);
    if (localDev.size > 5000) localDev.clear();
    let set = localDay.get(day);
    if (!set) { set = new Set(); localDay.set(day, set); }
    set.add(id);
    if (localDay.size > 40) { const ks = [...localDay.keys()].sort(); while (localDay.size > 30) localDay.delete(ks.shift()); }
  } catch {}
}
async function recordPing(id, clean) {
  const day = dayKey();
  localHit(id, day);
  let isNew = false;
  if ((await cget(`dev-${id}`)) === 0) { if (await chit(`dev-${id}`)) { await chit('total'); isNew = true; } }
  if ((await cget(`a-${day}-${id}`)) === 0) { if (await chit(`a-${day}-${id}`)) await chit(`day-${day}`); }
  if (clean) {
    if ((await cget(`cd-${id}`)) === 0) { if (await chit(`cd-${id}`)) await chit('ctotal'); }
    if ((await cget(`ca-${day}-${id}`)) === 0) { if (await chit(`ca-${day}-${id}`)) await chit(`cday-${day}`); }
  }
  return isNew;
}
function countMsg() { const day = dayKey(); chit(`mday-${day}`); chit('mtotal'); }

// زوار: آخر 500 زيارة، كيتحيدو تلقائيا من بعد 24 ساعة. غير الأدمن (STATS_KEY) كيشوفهم.
const VISIT_TTL_MS = 24 * 3600 * 1000;
const VISIT_MAX = 500;
const visits = [];
const geoCache = new Map();
function pruneVisits() {
  const cut = Date.now() - VISIT_TTL_MS;
  while (visits.length && visits[0].t < cut) visits.shift();
  if (visits.length > VISIT_MAX) visits.splice(0, visits.length - VISIT_MAX);
}
const regionNames = (() => { try { return new Intl.DisplayNames(['ar'], { type: 'region' }); } catch { return null; } })();
function countryName(code) { try { return (regionNames && code && regionNames.of(code)) || code || ''; } catch { return code || ''; } }
async function geoOf(ip) {
  if (!ip || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|::1|fc|fd)/i.test(ip)) return null;
  const c = geoCache.get(ip);
  if (c && Date.now() - c.t < (c.v ? 86400000 : 600000)) return c.v;
  let v = null;
  // 1) كود البلد من api.country.is (خفيف وسريع)
  try {
    const r = await fetch('https://api.country.is/' + encodeURIComponent(ip), { signal: AbortSignal.timeout(5000) });
    if (r.ok) {
      const j = await r.json();
      if (j && j.country) v = { country: countryName(j.country), cc: j.country, city: '' };
    }
  } catch {}
  // 2) المدينة (اختياري) من ipwho.is
  if (v) {
    try {
      const r2 = await fetch('https://ipwho.is/' + encodeURIComponent(ip), { signal: AbortSignal.timeout(4000) });
      if (r2.ok) { const j2 = await r2.json(); if (j2 && j2.success !== false && j2.city) v.city = j2.city; }
    } catch {}
  } else {
    // 3) بديل
    try {
      const r3 = await fetch('http://ip-api.com/json/' + encodeURIComponent(ip) + '?fields=status,country,city', { signal: AbortSignal.timeout(5000) });
      if (r3.ok) { const j3 = await r3.json(); if (j3 && j3.status === 'success' && j3.country) v = { country: j3.country, cc: '', city: j3.city || '' }; }
    } catch {}
  }
  geoCache.set(ip, { t: Date.now(), v });
  if (geoCache.size > 1000) geoCache.clear();
  if (v) for (const e of visits) if (e.ip === ip && !e.country) { e.country = v.country; e.city = v.city; }
  return v;
}
function recordVisit(ip, ua) {
  if (!ip || ip === 'x') return;
  const e = { t: Date.now(), ip, ua: String(ua || '').slice(0, 120), country: '', city: '' };
  visits.push(e); pruneVisits();
  geoOf(ip).then((g) => { if (g) { e.country = g.country; e.city = g.city; } }).catch(() => {});
}
function visitorsView() {
  pruneVisits();
  return {
    retention_hours: 24,
    note: 'غير الأدمن كيشوف هادشي. كيتحيد من بعد 24 ساعة.',
    count: visits.length,
    unique_ips: new Set(visits.map((v) => v.ip)).size,
    items: visits.slice(-100).reverse().map((v) => ({
      time: new Date(v.t).toISOString(),
      ip: v.ip,
      country: v.country || '؟',
      city: v.city || '',
      device: /mobile|android|iphone|ipad/i.test(v.ua) ? 'phone' : 'desktop',
    })),
  };
}

let statsCache = null;
async function getStats() {
  if (statsCache && Date.now() - statsCache.t < 60000) return statsCache.v;
  const days = [];
  for (let i = 0; i < 7; i++) days.push(dayKey(new Date(Date.now() - i * 86400000)));
  staleUsed = 0;
  const [total, ctotal, mtotal, ...vals] = await Promise.all([cget('total'), cget('ctotal'), cget('mtotal'), ...days.map((d) => cget(`day-${d}`)), ...days.map((d) => cget(`cday-${d}`)), ...days.map((d) => cget(`mday-${d}`))]);
  // احتياطي محلي: إلا رجع null كنعوضو بالقيم لي حسبنا هنا من بعد آخر تشغيل
  let localUsed = false;
  const pick = (up, loc) => {
    if (up !== null && up !== undefined) return up;
    localUsed = true;
    return loc;
  };
  const today = pick(vals[0], (localDay.get(days[0]) || new Set()).size);
  const tot = pick(total, localDev.size);
  const v = {
    total: tot, today,
    days: days.map((d, i) => ({ day: d, active: pick(vals[i], (localDay.get(d) || new Set()).size) })),
    since: '2026-12-08',
    updated: lastFetchOk ? new Date(lastFetchOk).toISOString() : null,
    stale: staleUsed > 0,
    local: localUsed,
    clean: { note: 'من v63: بلا تجارب آلية', total: ctotal, days: days.map((d, i) => ({ day: d, devices: vals[7 + i], questions: vals[14 + i] })), questions_total: mtotal },
  };
  if (tot !== null) statsCache = { t: Date.now(), v };
  return v;
}

let sumBusy = 0;
function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readJson(req, limit = 96 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function readRaw(req, max) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('big')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  return (xf ? String(xf).split(',')[0].trim() : req.socket.remoteAddress) || 'x';
}

let ttsBusy = 0;
async function handleApi(req, res, url) {
  const ip = clientIp(req);
  if (req.method === 'POST' && url.pathname === '/api/ping') {
    if (limited(ip, 'ping', 6)) return json(res, 429, { ok: false });
    let b = '';
    for await (const c of req) { b += c; if (b.length > 500) break; }
    let id = ''; try { id = String(JSON.parse(b).id || ''); } catch {}
    if (!/^[a-z0-9]{10,32}$/.test(id)) return json(res, 400, { ok: false });
    recordPing(id, !isBot(req)).catch(() => {});
    if (!isBot(req)) recordVisit(ip, req.headers['user-agent']);
    return json(res, 200, { ok: true });
  }
  if (req.method === 'GET' && url.pathname === '/api/stats') {
    // المفتاح كيوصل غير فالهيدر x-stats-key، ماشي فالـ URL، باش ما يتسجلش فالتاريخ ولا فاللوغات
    if (limited(ip, 'stats', 30, 3600000)) return json(res, 429, { error: 'بطئ شوية' });
    const key = process.env.STATS_KEY || '';
    const given = String(req.headers['x-stats-key'] || '');
    const ok = key.length >= 16 && given.length === key.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(key));
    if (!ok) return json(res, 404, { error: 'not found' });
    const s = await getStats();
    s.visitors = visitorsView();
    res.setHeader('cache-control', 'no-store');
    return json(res, 200, s);
  }
  if (req.method === 'GET' && url.pathname === '/api/news') {
    if (limited(ip, 'news', 30)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const news = require('./news');
      await news.refresh(false);
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, { updated: new Date().toISOString(), source: 'هسبريس', items: news.publicItems(12) });
    } catch (e) {
      console.error('news error:', e.message);
      return json(res, 502, { error: 'الأخبار ما جاوش دابا، عاود جرب من بعد.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/news/article') {
    if (limited(ip, 'nart', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const a = await require('./news').getArticle(String(url.searchParams.get('id') || ''));
      if (!a) return json(res, 404, { error: 'ما لقيتش هاد الخبر.' });
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, a);
    } catch (e) {
      console.error('news article error:', e.message);
      return json(res, 502, { error: 'ما قدرتش نجيب هاد الخبر دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/movies') {
    if (limited(ip, 'mv', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 80);
      const free = url.searchParams.get('free') === '1';
      const cat = String(url.searchParams.get('cat') || '');
      const movies = await require('./movies').getMovies(free ? 'free' : (q ? 'search' : 'top'), q, cat);
      res.setHeader('cache-control', 'public, max-age=300');
      return json(res, 200, { movies });
    } catch (e) {
      console.error('movies error:', e.message);
      return json(res, 502, { error: 'الأفلام ما جاوش دابا، عاود جرب من بعد.' });
    }
  }
  // بروكسي صور المانغا: الأغلفة والصفحات كيدوزو من سيرفر جاوبني باش يبانو فالتيليفون (بعض شبكات *6 كتحجب نطاق MangaDex مباشرة)
  async function proxyImg(res, imgUrl) {
    const r = await fetch(imgUrl, { headers: { 'user-agent': 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('img ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(200, { 'content-type': r.headers.get('content-type') || 'image/jpeg', 'cache-control': 'public, max-age=3600' });
    res.end(buf);
  }
  const mgCover = url.pathname.match(/^\/api\/manga\/cover\/([0-9a-f-]{36})\/([A-Za-z0-9._-]+)$/);
  if (req.method === 'GET' && mgCover) {
    try { await proxyImg(res, 'https://uploads.mangadex.org/covers/' + mgCover[1] + '/' + mgCover[2] + '.256.jpg'); return; }
    catch (e) { res.writeHead(502); res.end(); return; }
  }
  if (req.method === 'GET' && url.pathname === '/api/manga/page') {
    const u = String(url.searchParams.get('u') || '');
    let host = '';
    try { host = new URL(u).hostname; } catch (e) {}
    if (!host.endsWith('.mangadex.network') && host !== 'uploads.mangadex.org') { res.writeHead(400); res.end(); return; }
    try { await proxyImg(res, u); return; }
    catch (e) { res.writeHead(502); res.end(); return; }
  }
  if (req.method === 'GET' && url.pathname === '/api/anime/catalog') {
    if (limited(ip, 'ancat', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const q = String(url.searchParams.get('q') || '');
      const d = await require('./anime').getCatalog(q);
      res.setHeader('cache-control', 'public, max-age=600');
      return json(res, 200, d);
    } catch (e) {
      return json(res, 502, { error: 'الكتالوج ما جاش دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/anime/episodes') {
    if (limited(ip, 'aneps', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const id = String(url.searchParams.get('id') || '');
      const d = await require('./anime').getEpisodes(id);
      res.setHeader('cache-control', 'public, max-age=1800');
      return json(res, 200, d);
    } catch (e) {
      return json(res, 502, { error: 'الحلقات ما جاوش دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/anime-custom') {
    if (limited(ip, 'anc', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const c = await require('./anime').getCustomCode();
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, { code: c.code || '', branch: c.branch || '', updated: c.at ? new Date(c.at).toISOString() : null });
    } catch (e) {
      console.error('anime-custom error:', e.message);
      return json(res, 200, { code: '', branch: '', updated: null });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/anime') {
    if (limited(ip, 'an', 30)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const an = require('./anime');
      await an.refresh(false);
      const titles = await an.publicTitles();
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, {
        updated: new Date().toISOString(),
        news: an.publicNews(8),
        titles,
        platforms: an.PLATFORMS,
        sources: ['Anime News Network', 'Kitsu'],
      });
    } catch (e) {
      console.error('anime error:', e.message);
      return json(res, 502, { error: 'الأنمي ما جاش دابا، عاود جرب من بعد.' });
    }
  }
    if (req.method === 'GET' && url.pathname === '/api/football/table') {
    if (limited(ip, 'fbt', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const lg = String(url.searchParams.get('league') || 'eng.1').slice(0, 30);
      const t = await require('./football').getTable(lg);
      res.setHeader('cache-control', 'public, max-age=300');
      return json(res, 200, t);
    } catch (e) {
      return json(res, 502, { error: 'الترتيب ما جاش دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/football') {
    if (limited(ip, 'fb', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const league = String(url.searchParams.get('league') || 'eng.1').slice(0, 30);
      const dates = String(url.searchParams.get('dates') || '').slice(0, 8);
      const fb = await require('./football').getFootball(league, dates);
      res.setHeader('cache-control', 'public, max-age=60');
      return json(res, 200, fb);
    } catch (e) {
      console.error('football error:', e.message);
      return json(res, 502, { error: 'المباريات ما جاوش دابا، عاود جرب من بعد.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/football/botola') {
    if (limited(ip, 'fb', 60)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const d = await require('./football').getBotola();
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, d);
    } catch (e) {
      console.error('botola error:', e.message);
      return json(res, 502, { error: 'البطولة المغربية ما جاتش دابا، عاود جرب من بعد.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/football/botola/match') {
    if (limited(ip, 'fbm', 60)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const d = await require('./football').getBotolaMatch(String(url.searchParams.get('id') || ''));
      if (d && d.error === 'notfound') return json(res, 404, { error: 'ما لقيتش هاد الماتش.' });
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, d);
    } catch (e) {
      console.error('botola match error:', e.message);
      return json(res, 502, { error: 'تفاصيل الماتش ما جاوش دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/football/botola/summary') {
    if (limited(ip, 'fbs', 30)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const s = await require('./football').getBotolaSummary();
      res.setHeader('cache-control', 'no-store');
      return json(res, 200, s);
    } catch (e) {
      console.error('botola summary error:', e.message);
      return json(res, 502, { error: 'الملخص ما جاش دابا.' });
    }
  }
  if (req.method === 'GET' && url.pathname === '/api/manga') {
    if (limited(ip, 'mg', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const q = String(url.searchParams.get('q') || '').trim().slice(0, 80);
      const type = ['top', 'search', 'manga', 'manhwa', 'manhua'].includes(url.searchParams.get('type')) ? url.searchParams.get('type') : 'top';
      const manga = await require('./manga').getManga(q ? 'search' : type, q);
      res.setHeader('cache-control', 'public, max-age=300');
      return json(res, 200, { manga });
    } catch (e) {
      console.error('manga error:', e.message);
      return json(res, 502, { error: 'المانغا ما جاتش دابا، عاود جرب من بعد.' });
    }
  }
  const mgCh = url.pathname.match(/^\/api\/manga\/([0-9a-f-]{36})\/chapters$/);
  if (req.method === 'GET' && mgCh) {
    if (limited(ip, 'mg', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const chapters = await require('./manga').getChapters(mgCh[1]);
      return json(res, 200, { chapters });
    } catch (e) { return json(res, 502, { error: 'الفصول ما جاوش دابا.' }); }
  }
  const mgPg = url.pathname.match(/^\/api\/manga\/chapter\/([0-9a-f-]{36})\/pages$/);  if (req.method === 'GET' && mgPg) {
    if (limited(ip, 'mg', 20)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const pages = await require('./manga').getPages(mgPg[1]);
      return json(res, 200, { pages });
    } catch (e) { return json(res, 502, { error: 'الصفحات ما جاوش دابا.' }); }
  }
  if (req.method === 'GET' && url.pathname === '/api/weather') {
    if (limited(ip, 'wx', 40)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    try {
      const d = await getWeather(url.searchParams.get('lat'), url.searchParams.get('lon'));
      res.setHeader('cache-control', 'public, max-age=300');
      return json(res, 200, d);
    } catch (e) {
      if (e.code === 400) return json(res, 400, { error: 'مكان ماشي فالمغرب' });
      return json(res, 502, { error: 'الطقس ما جاش دابا، عاود جرب من بعد.' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/summarize') {
    if (limited(ip, 'sum', 4)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    if (sumBusy >= 3) return json(res, 429, { error: 'بزاف د الناس كيلخصو دابا، عاود جرب من بعد شوية.' });
    let body;
    try { body = await readJson(req, 4 * 1024); } catch { return json(res, 400, { error: 'الطلب ماشي صحيح.' }); }
    sumBusy++;
    try {
      const r = await require('./summarize').summarize({ url: typeof body.url === 'string' ? body.url : '' });
      return json(res, 200, r);
    } catch (e) {
      if (e.user) return json(res, 400, { error: e.user });
      console.error('summarize error:', e.message);
      return json(res, 502, { error: 'وقع مشكل فالتلخيص، عاود جرب.' });
    } finally { sumBusy--; }
  }
  if (req.method === 'POST' && url.pathname === '/api/chat') {
    if (limited(ip, 'chat', 15)) return json(res, 429, { error: 'بطئ شوية، بزاف د الرسائل. عاود بعد دقيقة.' });
    let body;
    try { body = await readJson(req, 6 * 1024 * 1024); } catch { return json(res, 400, { error: 'طلب ماشي صحيح أو الصورة كبيرة بزاف' }); }
    try {
      const memory = Array.isArray(body.memory) ? body.memory : [];
      const admin = body.mode === 'admin';
      const images = (Array.isArray(body.images) ? body.images : []).filter((u) => typeof u === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(u) && u.length < 2200000).slice(0, 3);
      if (images.length && limited(ip, 'vision', 8)) return json(res, 429, { error: 'بزاف د الصور، عاود بعد دقيقة.' });
      if (!admin && !images.length) {
        const lastUser = Array.isArray(body.messages) ? [...body.messages].reverse().find((m) => m && m.role === 'user' && typeof m.content === 'string') : null;
        if (lastUser && require('./news').isNewsRequest(lastUser.content)) {
          try {
            const nr = await require('./news').newsAnswer(lastUser.content);
            if (!isBot(req)) countMsg();
            return json(res, 200, { reply: nr, memory_add: [] });
          } catch (e) { console.error('news chat:', e.message); }
        }
      }
      let wxExtra = '';
      if (!admin && !images.length) { try { wxExtra = await require('./wxchat').weatherContext(body.messages, body.wx); } catch (e) { console.error('wxchat:', e.message); } }
      const reply = await chatGroq(body.messages, fetch, memory, admin ? 'admin' : '', images, wxExtra);
      const last = Array.isArray(body.messages) && body.messages.length ? body.messages[body.messages.length - 1] : null;
      const facts = !admin && !body.nomem && !images.length && last && last.role === 'user' && typeof last.content === 'string' ? await extractFacts(last.content, memory) : [];
      if (!isBot(req) && Array.isArray(body.messages) && body.messages.length && body.messages[body.messages.length - 1].role === 'user') countMsg();
      return json(res, 200, { reply, memory_add: facts });
    } catch (e) {
      console.error('chat error:', e.message);
      if (/Groq 429/.test(e.message)) return json(res, 429, { error: 'الذكاء الاصطناعي مشغول شوية (الحصة المجانية). عاود جرب من بعد دقيقة.' });
      return json(res, 502, { error: 'وقع مشكل فالذكاء الاصطناعي، عاود جرب.', detail: String(e.message).slice(0, 1200) });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/tts') {
    if (limited(ip, 'tts', 12)) return json(res, 429, { error: 'بطئ شوية، عاود بعد دقيقة.' });
    if (ttsBusy >= 2) return json(res, 429, { error: 'القراءة مشغولة شوية، عاود جرب.' });
    let body;
    try { body = await readJson(req, 8 * 1024); } catch { return json(res, 400, { error: 'الطلب ماشي صحيح.' }); }
    ttsBusy++;
    try {
      const buf = await require('./tts').synth(typeof body.text === 'string' ? body.text : '');
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-length': buf.length, 'cache-control': 'private, max-age=3600' });
      return res.end(buf);
    } catch (e) {
      if (e.user) return json(res, 400, { error: e.user });
      console.error('tts error:', e.message);
      return json(res, 502, { error: 'وقع مشكل فالصوت.' });
    } finally { ttsBusy--; }
  }
  if (req.method === 'POST' && url.pathname === '/api/stt') {
    if (limited(ip, 'stt', 10)) return json(res, 429, { error: 'بزاف د التسجيلات، عاود بعد دقيقة.' });
    if (!config.groqKey) return json(res, 503, { error: 'الميكرو الذكي ماشي مفعل' });
    let buf;
    try { buf = await readRaw(req, 1800 * 1024); } catch { return json(res, 413, { error: 'التسجيل طويل بزاف' }); }
    if (buf.length < 800) return json(res, 400, { error: 'التسجيل خاوي' });
    const ct = String(req.headers['content-type'] || 'audio/webm').split(';')[0];
    const ext = /mp4|m4a|aac/.test(ct) ? 'm4a' : /ogg/.test(ct) ? 'ogg' : /wav/.test(ct) ? 'wav' : /mpeg|mp3/.test(ct) ? 'mp3' : 'webm';
    try {
      const fd = new FormData();
      fd.append('file', new Blob([buf], { type: ct }), 'voice.' + ext);
      fd.append('model', config.groqSttModel);
      fd.append('language', 'ar');
      fd.append('temperature', '0');
      fd.append('response_format', 'json');
      fd.append('prompt', 'هادشي كلام بالدارجة المغربية: كيفاش، شنو، بغيت، دابا، واش، فين، علاش، مزيان.');
      const r = await fetch(config.groqUrl.replace('/chat/completions', '/audio/transcriptions'), { method: 'POST', headers: { Authorization: `Bearer ${config.groqKey}` }, body: fd });
      if (!r.ok) { const t = await r.text(); console.error('stt error', r.status, t.slice(0, 200)); return json(res, r.status === 429 ? 429 : 502, { error: r.status === 429 ? 'الميكرو مشغول شوية، عاود بعد دقيقة.' : 'وقع مشكل فالميكرو' }); }
      const j = await r.json();
      let text = String(j.text || '').trim().slice(0, 2000);
      if (buf.length < 40000 && /نانسي|قنقر|اشتر[كك]وا|ترجمة|المشاهدة|للمشاهدة|subtitle|amara|thank(s| you)/i.test(text)) text = '';
      return json(res, 200, { text });
    } catch (e) {
      console.error('stt error:', e.message);
      return json(res, 502, { error: 'وقع مشكل فالميكرو' });
    }
  }
  if (req.method === 'POST' && url.pathname === '/api/download') {
    if (limited(ip, 'dl', 4)) return json(res, 429, { error: 'بزاف د التحميلات. عاود بعد دقيقة.' });
    let body;
    try { body = await readJson(req); } catch { return json(res, 400, { error: 'طلب ماشي صحيح' }); }
    const link = extractUrl(String(body.url || ''));
    if (link) { let h = ''; try { h = new URL(link).hostname; } catch (e) {} if (/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(h)) return json(res, 400, { error: 'يوتيوب كيمنع التحميل من السيرفر، وهاد الخدمة ما تقدرش تحمل منو. جرب TikTok ولا Instagram ولا Facebook. وإلا بغيتي تعرف شنو فيديو يوتيوب، استعمل تاب "لخص".' }); }
    if (!link || !isSupportedUrl(link)) return json(res, 400, { error: 'الرابط ماشي مدعوم. كندعمو TikTok و Instagram و Facebook.' });
    if (activeDownloads >= MAX_ACTIVE) return json(res, 503, { error: 'السيرفر مشغول، عاود جرب من بعد شوية.' });
    // التحميل كيدوز فالخلفية (الفيديوهات الكبار كياخدو دقايق) والواجهة كتسول على الحالة
    if (budgetLeft() < config.maxVideoMB * 1048576) return json(res, 503, { error: 'سالات الحصة الشهرية ديال التحميل فالخدمة المجانية. عاود فالشهر الجاي.' });
    activeDownloads++;
    const jobId = crypto.randomBytes(12).toString('hex');
    const quality = QUALITIES.includes(body.quality) ? body.quality : 'best';
    const job = { status: 'running', started: Date.now(), progress: 0, quality };
    jobs.set(jobId, job);
    const jt = setTimeout(() => jobs.delete(jobId), TTL_MS + 3600000); jt.unref();
    download(link, { quality, onChild: (c) => { job.child = c; }, onProgress: (p) => { job.progress = p; }, onTitle: (t) => { job.title = t; } }).then((r) => {
      if (job.cancelled) { dropFile(jobId); return; }
      const timer = setTimeout(() => dropFile(jobId), TTL_MS); timer.unref();
      files.set(jobId, { file: r.file, dir: r.dir, size: r.size, ext: r.ext, timer });
      budgetBytes += r.size;
      job.status = 'done'; job.progress = 100; job.ext = r.ext; job.size = r.size; job.url = `/api/file/${jobId}`;
    }).catch((e) => {
      console.error('download error:', String(e.message).slice(0, 200));
      if (job.cancelled) { job.status = 'cancelled'; return; }
      job.status = 'error';
      const em = String(e.message);
      job.error = e.code === 'SLOW' ? 'الموقع ما جاوبش فوقت قصير (يوتيوب غالبا كيمنع التحميل من السيرفر). تأكد من الرابط ولا جرب رابط آخر.'
        : /private|login|sign in|confirm you|cookies|bot/i.test(em) ? 'الفيديو خاص، ولا الموقع طالب تسجيل الدخول وما قدرناش نوصلو ليه.'
        : /unavailable|not exist|removed|deleted|not found|404|unable to extract|unsupported url|no video/i.test(em) ? 'الرابط ما كيوري حتى فيديو (غالط ولا تمسح).'
        : /timed out|resolve|network|connection/i.test(em) ? 'السيرفر ما قدرش يوصل للموقع دابا. عاود من بعد.'
        : e.code === 'TOO_BIG' ? `الفيديو كبير بزاف (الحد ${config.maxVideoMB} ميغا).`
        : 'ما قدرتش نحمل هاد الفيديو. تأكد أن الرابط عام (ماشي خاص)، ولا عاود جرب من بعد.';
    }).finally(() => { activeDownloads--; });
    return json(res, 202, { job: jobId });
  }
  const cm = url.pathname.match(/^\/api\/job\/([a-f0-9]{24})\/cancel$/);
  if (req.method === 'POST' && cm) {
    const j = jobs.get(cm[1]);
    if (j && j.status === 'running') { j.cancelled = true; j.status = 'cancelled'; try { j.child && j.child.kill('SIGKILL'); } catch {} }
    return json(res, 200, { ok: true });
  }
  const jm = url.pathname.match(/^\/api\/job\/([a-f0-9]{24})$/);
  if (req.method === 'GET' && jm) {
    const j = jobs.get(jm[1]);
    if (!j) return json(res, 404, { error: 'الطلب سالا. عاود حمل الفيديو.' });
    return json(res, 200, { status: j.status, progress: j.progress, title: j.title, quality: j.quality, ext: j.ext, size: j.size, url: j.url, error: j.error, seconds: Math.round((Date.now() - j.started) / 1000) });
  }
  const m = url.pathname.match(/^\/api\/file\/([a-f0-9]{24})$/);
  if (req.method === 'GET' && m) {
    const f = files.get(m[1]);
    if (!f) return json(res, 404, { error: 'الملف سالا. عاود حمل الفيديو.' });
    // دعم Range باش التحميل الكبير يتكمل إلا تقطع
    let start = 0, end = f.size - 1, code = 200;
    const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (rg && (rg[1] || rg[2])) {
      if (rg[1]) { start = Number(rg[1]); if (rg[2]) end = Math.min(Number(rg[2]), end); }
      else { start = Math.max(0, f.size - Number(rg[2])); }
      if (start > end || start >= f.size) { res.writeHead(416, { 'content-range': `bytes */${f.size}` }); return res.end(); }
      code = 206;
    }
    const h = {
      'content-type': f.ext === 'mp3' ? 'audio/mpeg' : 'video/mp4', 'content-length': end - start + 1, 'accept-ranges': 'bytes',
      'content-disposition': `attachment; filename="jawbni-${f.ext === 'mp3' ? 'audio.mp3' : 'video.mp4'}"`, 'cache-control': 'no-store',
    };
    if (code === 206) h['content-range'] = `bytes ${start}-${end}/${f.size}`;
    res.writeHead(code, h);
    fs.createReadStream(f.file, { start, end }).pipe(res);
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
