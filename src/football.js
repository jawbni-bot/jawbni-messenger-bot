// كرة القدم: نتائج ومواعيد المباريات من ESPN Scoreboard (بلا مفتاح، مجاني).
// المصدر ما كيغطيش البطولة المغربية، غير الدوريات الكبرى + السعودي + دوري الأبطال.
const cache = new Map();
const inflight = new Map();
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'; // ESPN كيرفض UA ديال بوت مخصص، خاص UA ديال متصفح عادي
const TTL = 2 * 60 * 1000;
const BASE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';

const LEAGUES = {
  'eng.1': 'الدوري الإنجليزي',
  'esp.1': 'الدوري الإسباني',
  'ita.1': 'الدوري الإيطالي',
  'ger.1': 'الدوري الألماني',
  'fra.1': 'الدوري الفرنسي',
  'uefa.champions': 'دوري أبطال أوروبا',
  'uefa.europa': 'الدوري الأوروبي',
  'ksa.1': 'الدوري السعودي',
};

function timeCasablanca(iso) {
  try {
    return new Intl.DateTimeFormat('ar-MA', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
  } catch (e) { return ''; }
}

function normEvent(e) {
  const c = (e.competitions || [])[0] || {};
  const comps = c.competitors || [];
  const home = comps.find((x) => x.homeAway === 'home') || comps[0] || {};
  const away = comps.find((x) => x.homeAway === 'away') || comps[1] || {};
  const st = (e.status || {}).type || {};
  const state = st.state || 'pre';
  return {
    id: String(e.id || ''),
    date: String(e.date || ''),
    time: timeCasablanca(e.date),
    state: state, // pre | in | post
    status: String(st.detail || ''),
    live: state === 'in',
    done: state === 'post',
    home: { name: (home.team || {}).shortDisplayName || (home.team || {}).displayName || '', logo: (home.team || {}).logo || '', score: home.score != null ? String(home.score) : null },
    away: { name: (away.team || {}).shortDisplayName || (away.team || {}).displayName || '', logo: (away.team || {}).logo || '', score: away.score != null ? String(away.score) : null },
  };
}

async function getJson(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('football ' + r.status);
  return r.json();
}

async function fetchLeague(league, dates) {
  const url = BASE + '/' + league + '/scoreboard' + (dates ? '?dates=' + dates : '');
  const j = await getJson(url);
  const name = ((j.leagues || [])[0] || {}).name || LEAGUES[league] || league;
  const events = (j.events || []).map(normEvent).filter((m) => m.home.name && m.away.name);
  return { league, name: LEAGUES[league] || name, events };
}

async function getFootball(league, dates) {
  if (!LEAGUES[league]) league = 'eng.1';
  if (!/^\d{8}$/.test(dates || '')) dates = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const key = league + ':' + dates;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (inflight.has(key)) return inflight.get(key);
  const p = fetchLeague(league, dates)
    .then((data) => { if (cache.size > 100) cache.delete(cache.keys().next().value); cache.set(key, { data, exp: Date.now() + TTL }); return data; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// ===== البطولة المغربية (Botola Pro) =====
// المصدر: TheSportsDB (مفتاح تجريبي عام مجاني). كيرجع الدورات كاملة بالنتايج والشعارات.
// الترتيب والأرقام كنحسبوهم حنا من النتايج الحقيقية (المفتاح المجاني كيرجع غير 5 صفوف فالجدول).
const TSDB = 'https://www.thesportsdb.com/api/v1/json/123';
const BOTOLA_ID = '4520';
const BOTOLA_TTL = 20 * 60 * 1000;
const BOTOLA_MAX_ROUNDS = 34;
const TSDB_GAP_MS = 2500;

const AR_TEAM_LIST = [
  ['CODM de Meknès', 'النادي المكناسي'], ['COD Meknès', 'النادي المكناسي'],
  ['Kawkab Marrakech', 'الكوكب المراكشي'], ['Wydad Casablanca', 'الوداد الرياضي'],
  ['IR Tanger', 'اتحاد طنجة'], ['Hassania Agadir', 'حسنية أكادير'],
  ['Raja Casablanca', 'الرجاء الرياضي'], ['FAR Rabat', 'الجيش الملكي'],
  ['RS Berkane', 'نهضة بركان'], ['Maghreb Fez', 'المغرب الفاسي'],
  ['Union Touarga Sport', 'اتحاد تواركة'], ['Widad Temara', 'وداد تمارة'],
  ['FUS Rabat', 'الفتح الرياضي'], ['Difaâ Hassani El Jadidi', 'الدفاع الحسني الجديدي'],
  ['Amal Tiznit', 'أمل تزنيت'], ['Moghreb Tétouan', 'المغرب التطواني'],
  ['RCA Zemamra', 'نهضة الزمامرة'], ['Renaissance Zemamra', 'نهضة الزمامرة'],
];

function normName(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
}
const AR_TEAMS = {};
for (const pair of AR_TEAM_LIST) AR_TEAMS[normName(pair[0])] = pair[1];
function arName(s) {
  const n = normName(s);
  if (AR_TEAMS[n]) return AR_TEAMS[n];
  for (const k in AR_TEAMS) { if (n.indexOf(k) === 0 || k.indexOf(n) === 0) return AR_TEAMS[k]; }
  return String(s || '');
}

function botolaSeason(d) {
  const now = d || new Date();
  const y = now.getUTCFullYear();
  const start = now.getUTCMonth() >= 6 ? y : y - 1;
  return start + '-' + (start + 1);
}

let tsdbLast = 0;
let tsdbChain = Promise.resolve();
function tsdbGet(path) {
  const run = async () => {
    const wait = Math.max(0, tsdbLast + TSDB_GAP_MS - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    tsdbLast = Date.now();
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(TSDB + path, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (r.status === 429 && attempt < 2) { await new Promise((x) => setTimeout(x, 12000)); continue; }
      if (!r.ok) throw new Error('tsdb ' + r.status);
      const t = await r.text();
      try { return JSON.parse(t); } catch (e) { throw new Error('tsdb json'); }
    }
    throw new Error('tsdb 429');
  };
  const p = tsdbChain.then(run, run);
  tsdbChain = p.then(() => {}, () => {});
  return p;
}

function normTsdb(e) {
  const home = String(e.strHomeTeam || '').trim();
  const away = String(e.strAwayTeam || '').trim();
  if (!home || !away) return null;
  const hs = e.intHomeScore === null || e.intHomeScore === undefined || e.intHomeScore === '' ? null : Number(e.intHomeScore);
  const as = e.intAwayScore === null || e.intAwayScore === undefined || e.intAwayScore === '' ? null : Number(e.intAwayScore);
  return {
    id: String(e.idEvent || ''),
    ts: String(e.strTimestamp || e.dateEvent || ''),
    date: String(e.dateEvent || ''),
    time: String(e.strTimeLocal || e.strTime || '').slice(0, 5),
    round: Number(e.intRound || 0) || null,
    home, away,
    homeAr: arName(home), awayAr: arName(away),
    hb: String(e.strHomeTeamBadge || ''),
    ab: String(e.strAwayTeamBadge || ''),
    hs: Number.isFinite(hs) ? hs : null,
    as: Number.isFinite(as) ? as : null,
    played: Number.isFinite(hs) && Number.isFinite(as),
  };
}

function computeTable(matches) {
  const t = {};
  const get = (name, badge) => {
    const k = normName(name);
    if (!t[k]) t[k] = { name, ar: arName(name), badge: '', p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
    if (badge && !t[k].badge) t[k].badge = badge;
    return t[k];
  };
  for (const m of matches) {
    if (!m.played) continue;
    const h = get(m.home, m.hb), a = get(m.away, m.ab);
    h.p++; a.p++; h.gf += m.hs; h.ga += m.as; a.gf += m.as; a.ga += m.hs;
    if (m.hs > m.as) { h.w++; h.pts += 3; a.l++; h.form.push('W'); a.form.push('L'); }
    else if (m.hs < m.as) { a.w++; a.pts += 3; h.l++; a.form.push('W'); h.form.push('L'); }
    else { h.d++; a.d++; h.pts++; a.pts++; h.form.push('D'); a.form.push('D'); }
  }
  const rows = Object.keys(t).map((k) => t[k]);
  rows.sort((x, y) => (y.pts - x.pts) || ((y.gf - y.ga) - (x.gf - x.ga)) || (y.gf - x.gf) || x.ar.localeCompare(y.ar));
  return rows.map((r, i) => ({
    rank: i + 1, team: r.name, ar: r.ar, badge: r.badge, played: r.p, win: r.w, draw: r.d, loss: r.l,
    gf: r.gf, ga: r.ga, gd: r.gf - r.ga, pts: r.pts, form: r.form.slice(-5).join(''),
  }));
}

let botola = { t: 0, data: null, busy: null, note: '', summary: null, sumAt: 0, sumBusy: null, all: [], reads: new Map() };

function formOf(matches, teamName, uptoId) {
  const k = normName(teamName);
  const out = [];
  for (const m of matches) {
    if (uptoId && m.id === uptoId) break;
    if (!m.played) continue;
    if (normName(m.home) !== k && normName(m.away) !== k) continue;
    const isHome = normName(m.home) === k;
    const gf = isHome ? m.hs : m.as;
    const ga = isHome ? m.as : m.hs;
    out.push({ id: m.id, opp: isHome ? m.awayAr : m.homeAr, gf, ga, r: gf > ga ? 'W' : (gf === ga ? 'D' : 'L'), round: m.round });
  }
  return out.slice(-5);
}

function teamMatches(matches, teamName) {
  const k = normName(teamName);
  return matches.filter((m) => normName(m.home) === k || normName(m.away) === k);
}

function extrasOf(all, table, results) {
  const played = all.filter((m) => m.played);
  const best = (fn, cmp) => {
    let win = null;
    for (const r of table) { if (!win || cmp(r[fn], win[fn])) win = r; }
    return win ? { ar: win.ar, badge: win.badge, value: win[fn] } : null;
  };
  // فورمة آخر 5 ماتشات: عدد النقاط فآخر 5 ماتشات
  const form = table.map((r) => {
    const f = formOf(all, r.team);
    let pts = 0;
    for (const x of f) pts += x.r === 'W' ? 3 : (x.r === 'D' ? 1 : 0);
    return { ar: r.ar, badge: r.badge, form: f.map((x) => x.r).join(''), pts, n: f.length };
  }).filter((x) => x.n >= 3).sort((a, b) => (b.pts - a.pts) || (b.n - a.n));
  // نجم الجولة: أكبر فوز (فرق الأهداف) فآخر جولة كملات — محسوب من النتايج، ماشي من المصدر
  let star = null;
  const last = results && results[0];
  if (last) {
    for (const m of last.matches) {
      if (!m.played) continue;
      const d = Math.abs(m.hs - m.as);
      const winner = m.hs > m.as ? { ar: m.homeAr, badge: m.hb, gf: m.hs, ga: m.as, opp: m.awayAr } : (m.as > m.hs ? { ar: m.awayAr, badge: m.ab, gf: m.as, ga: m.hs, opp: m.homeAr } : null);
      if (!winner) continue;
      if (!star || d > star.diff) star = Object.assign({ diff: d, round: last.round }, winner);
    }
  }
  return {
    attack: best('gf', (a, b) => a > b),
    defence: (function () { let w = null; for (const r of table) { if (!w || r.ga < w.value) w = { ar: r.ar, badge: r.badge, value: r.ga }; } return w; })(),
    form: form.slice(0, 5),
    star,
    played: played.length,
  };
}

async function botolaBuild() {
  const season = botolaSeason();
  const rounds = [];
  let current = null;
  let fail = 0, note = '';
  for (let r = 1; r <= BOTOLA_MAX_ROUNDS; r++) {
    let j;
    try {
      j = await tsdbGet('/eventsround.php?id=' + BOTOLA_ID + '&r=' + r + '&s=' + season);
      fail = 0;
    } catch (e) {
      fail++; note = 'r' + r + ' ' + e.message;
      console.error('botola round ' + r + ':', e.message);
      if (fail >= 3) break;
      continue;
    }
    const ev = (j.events || []).map(normTsdb).filter(Boolean);
    if (!ev.length) { if (r === 1) continue; break; }
    const done = ev.filter((m) => m.played);
    if (done.length === ev.length) { rounds.push({ r, ev }); continue; }
    current = { r, ev };
    if (done.length) rounds.push({ r, ev: done });
    break;
  }
  const all = [];
  const seen = {};
  for (const rd of rounds) for (const m of rd.ev) { if (!seen[m.id]) { seen[m.id] = 1; all.push(m); } }
  all.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  const table = computeTable(all);
  const last = rounds.slice(-2).reverse();
  const sortTs = (a, b) => String(a.ts).localeCompare(String(b.ts));
  const results = last.map((rd) => ({ round: rd.r, matches: rd.ev.slice().sort(sortTs) }));
  const allRounds = rounds.map((rd) => ({ round: rd.r, matches: rd.ev.slice().sort(sortTs) })).sort((a, b) => b.round - a.round);
  const data = {
    league: 'البطولة المغربية',
    season,
    round: current ? current.r : (rounds.length ? rounds[rounds.length - 1].r : 0),
    current: current ? current.ev.sort((a, b) => String(a.ts).localeCompare(String(b.ts))) : [],
    results,
    rounds: allRounds,
    standings: table,
    extras: extrasOf(all, table, results),
    matches: all.length,
    updated: new Date().toISOString(),
    source: 'TheSportsDB',
    note,
    partial: !!note,
  };
  return { data, all };
}

async function botolaRefresh() {
  const built = await botolaBuild();
  const data = built.data;
  if (!data || !data.standings.length) throw new Error('botola empty');
  botola.data = data;
  botola.all = built.all;
  botola.note = data.note || '';
  botola.t = Date.now();
  botola.summary = null; botola.sumAt = 0;
  return data;
}

async function getBotola() {
  const fresh = botola.data && Date.now() - botola.t < BOTOLA_TTL;
  if (!fresh && !botola.busy) {
    botola.busy = botolaRefresh().catch((e) => { console.error('botola refresh:', e.message); }).finally(() => { botola.busy = null; });
  }
  if (botola.data) return Object.assign({}, botola.data, { stale: !fresh && !!(Date.now() - botola.t >= BOTOLA_TTL) });
  return { loading: true, league: 'البطولة المغربية', source: 'TheSportsDB', note: botola.note || '' };
}

const MATCH_SYS = 'نتا مغربي كتهضر بالدارجة المغربية ديال كل نهار، ماشي بالفصحى وماشي بأسلوب نشرة الأخبار. ' +
  'غادي نعطيك أرقام حقيقية ديال ماتش من البطولة المغربية (الترتيب، النقط، آخر 5 ماتشات، المواجهات ديال هاد الموسم، الأهداف)، ونتا كتكتب قراية قصيرة (3 ولا 4 جمل) على الماتش كيفاش غادي تحكيها لصاحبك. ' +
  'قواعد صارمة:\n' +
  '1. استعمل الدارجة: "كي"، "كت"، "ديال"، "باش"، "هادشي"، "بزاف"، "شي"، "دابا"، "واخا"، "غير"، "على حساب"، "كيتكلمو"، "ماشي"، "غادي"، "عندو".\n' +
  '2. ممنوع: شهدت، أعلنت، أكد، شدد، أوضح، بشكل كبير، خلال، في إطار، تجدر الإشارة، يُذكر أن، سجلت، يحتل، يتصدر.\n' +
  '3. غير الأرقام اللي فالمعطيات. لا تخترع حتى لاعب ولا حتى هداف ولا حتى إحصائية ماشي مكتوبة.\n' +
  '4. ماتديرش تشكيلة ولا رجل الماتش ولا أسماء لاعبين: هاد الحوايج ما كايناش فالمعطيات.\n' +
  '5. بلا عنوان، بلا رموز، بلا نقاط فالبداية.';

function matchDigest(m, home, away, hf, af, h2h) {
  const L = [];
  L.push('الماتش: ' + m.homeAr + ' ضد ' + m.awayAr + ' (الجولة ' + (m.round || '') + ')');
  if (m.played) L.push('النتيجة: ' + m.homeAr + ' ' + m.hs + ' - ' + m.as + ' ' + m.awayAr);
  if (home) L.push(m.homeAr + ': المركز ' + home.rank + '، ' + home.pts + ' نقطة ف' + home.played + ' ماتش، له ' + home.gf + ' عليه ' + home.ga);
  if (away) L.push(m.awayAr + ': المركز ' + away.rank + '، ' + away.pts + ' نقطة ف' + away.played + ' ماتش، له ' + away.gf + ' عليه ' + away.ga);
  if (hf && hf.length) L.push('آخر ماتشات ' + m.homeAr + ': ' + hf.map((x) => x.r + ' ضد ' + x.opp + ' ' + x.gf + '-' + x.ga).join('، '));
  if (af && af.length) L.push('آخر ماتشات ' + m.awayAr + ': ' + af.map((x) => x.r + ' ضد ' + x.opp + ' ' + x.gf + '-' + x.ga).join('، '));
  if (h2h && h2h.length) L.push('مواجهات هاد الموسم: ' + h2h.map((x) => x.homeAr + ' ' + x.hs + '-' + x.as + ' ' + x.awayAr).join('، '));
  else L.push('مواجهات هاد الموسم: ما تلعبو حتى مرة.');
  return L.join('\n').slice(0, 2500);
}

async function getBotolaMatch(id) {
  if (!botola.data) { await getBotola(); return { loading: true }; }
  const want = String(id);
  let m = botola.all.find((x) => x.id === want);
  if (!m && botola.data) {
    m = (botola.data.current || []).find((x) => x.id === want) || null;
    if (!m) for (const rd of (botola.data.results || [])) { m = (rd.matches || []).find((x) => x.id === want); if (m) break; }
  }
  if (!m) return { error: 'notfound' };
  const home = botola.data.standings.find((r) => normName(r.team) === normName(m.home)) || null;
  const away = botola.data.standings.find((r) => normName(r.team) === normName(m.away)) || null;
  const hf = formOf(botola.all, m.home, m.id);
  const af = formOf(botola.all, m.away, m.id);
  const h2h = botola.all.filter((x) => x.played && x.id !== m.id && ((normName(x.home) === normName(m.home) && normName(x.away) === normName(m.away)) || (normName(x.home) === normName(m.away) && normName(x.away) === normName(m.home))));
  // القراية كتتكتب من الأرقام بوحدها (بلا موديل) باش ما يكون حتى تخمين
  const tally = (f) => { let w = 0, d = 0, l = 0; for (const x of f) { if (x.r === 'W') w++; else if (x.r === 'D') d++; else l++; } return 'فاز ' + w + '، تعادل ' + d + '، خسر ' + l; };
  const gAr = (n) => n + ((n >= 3 && n <= 10) ? ' أهداف' : ' هدف');
  const parts = [];
  if (home && away) parts.push(m.homeAr + ' (المركز ' + home.rank + '، ' + home.pts + ' نقطة) ضد ' + m.awayAr + ' (المركز ' + away.rank + '، ' + away.pts + ' نقطة).');
  if (home) parts.push(m.homeAr + ': له ' + gAr(home.gf) + ' وعليه ' + gAr(home.ga) + '، فآخر ' + hf.length + ' ماتشات ' + tally(hf) + '.');
  if (away) parts.push(m.awayAr + ': له ' + gAr(away.gf) + ' وعليه ' + gAr(away.ga) + '، فآخر ' + af.length + ' ماتشات ' + tally(af) + '.');
  if (m.played) parts.push('النتيجة: ' + m.homeAr + ' ' + m.hs + ' - ' + m.as + ' ' + m.awayAr + '.');
  if (h2h.length) { const x = h2h[h2h.length - 1]; parts.push('آخر مواجهة بيناتهم هاد الموسم: ' + x.homeAr + ' ' + x.hs + ' - ' + x.as + ' ' + x.awayAr + '.'); }
  else if (!m.played) parts.push('أول مواجهة بيناتهم هاد الموسم.');
  const read = { text: parts.join(' ') };
  return {
    match: m,
    home, away,
    homeForm: hf, awayForm: af,
    h2h: h2h.map((x) => ({ id: x.id, homeAr: x.homeAr, awayAr: x.awayAr, hs: x.hs, as: x.as, date: x.date })),
    read: read.text,
    source: 'TheSportsDB',
  };
}

const BOTOLA_SYS = 'نتا مغربي كتهضر بالدارجة المغربية ديال كل نهار، ماشي بالفصحى وماشي بأسلوب نشرة الأخبار. ' +
  'غادي نعطيك أرقام حقيقية ديال البطولة المغربية (الترتيب، نتايج الجولة، المباريات الجاية)، ونتا كتكتب ملخص قصير (3 ولا 4 جمل) كيفاش غادي تحكي هادشي لصاحبك. ' +
  'قواعد صارمة:\n' +
  '1. استعمل الدارجة: "كي"، "كت"، "ديال"، "باش"، "هادشي"، "بزاف"، "شي"، "دابا"، "واخا"، "غير"، "على حساب"، "كيتكلمو"، "ماشي"، "واخا هكاك"، "غادي".\n' +
  '2. ممنوع هاد الكلمات ديال الفصحى: شهدت، أعلنت، أكد، شدد، أوضح، بشكل كبير، خلال، في إطار، تجدر الإشارة، يُذكر أن، من جهة أخرى، سجلت، ارتفعت وتيرة، يحتل، يتصدر.\n' +
  '3. غير الأرقام والأسماء اللي فالمعطيات. لا تخترع حتى نتيجة ولا حتى فريق ولا حتى رقم.\n' +
  '4. ماتكتبش جدول ولا لائحة، غير جمل متبوعين. ماتدكورش لاعبين ولا هدافين (ما كايناش عندنا).\n' +
  '5. بلا عنوان، بلا رموز، بلا نقاط فالبداية، وبلا ما تقول "الملخص".';

function botolaDigest(d) {
  const lines = [];
  lines.push('الجولة: ' + d.round + ' — الموسم ' + d.season);
  if (d.standings.length) {
    const top = d.standings.slice(0, 4).map((r) => r.rank + '. ' + r.ar + ': ' + r.pts + ' نقطة ف' + r.played + ' ماتش (فاز ' + r.win + '، تعادل ' + r.draw + '، خسر ' + r.loss + '، له ' + r.gf + ' عليه ' + r.ga + ')');
    lines.push('الترتيب من الفوق:\n' + top.join('\n'));
    const bot = d.standings.slice(-3).map((r) => r.rank + '. ' + r.ar + ': ' + r.pts + ' نقطة ف' + r.played + ' ماتش');
    lines.push('من اللخر:\n' + bot.join('\n'));
  }
  if (d.current && d.current.length) {
    lines.push('مباريات الجولة ' + d.round + ':\n' + d.current.map((m) => m.homeAr + ' ضد ' + m.awayAr + (m.time ? ' (الساعة ' + m.time + ')' : '')).join('\n'));
  }
  for (const rd of (d.results || []).slice(0, 1)) {
    lines.push('نتايج الجولة ' + rd.round + ':\n' + rd.matches.filter((m) => m.played).map((m) => m.homeAr + ' ' + m.hs + '-' + m.as + ' ' + m.awayAr).join('\n'));
  }
  return lines.join('\n\n').slice(0, 3000);
}

async function getBotolaSummary() {
  const d = botola.data;
  if (!d || !d.standings.length) return { summary: '', loading: true };
  if (botola.summary && Date.now() - botola.sumAt < 45 * 60 * 1000) return { summary: botola.summary, updated: d.updated };
  if (!botola.sumBusy) {
    botola.sumBusy = (async () => {
      const out = await require('./groq').chatChain(BOTOLA_SYS, botolaDigest(d), { maxInput: 3000, maxTokens: 320, temperature: 0.35 });
      const txt = String(out || '').replace(/\*\*/g, '').replace(/^[*\-•\s]+/gm, '').trim();
      if (txt && !/ما قدرتش/.test(txt)) { botola.summary = txt; botola.sumAt = Date.now(); }
    })().catch((e) => console.error('botola summary:', e.message)).finally(() => { botola.sumBusy = null; });
  }
  return { summary: botola.summary || '', updated: d.updated, loading: !botola.summary };
}


// ===== ترتيب الدوريات الأجنبية من ESPN (مجاني، بلا مفتاح) =====
const tableCache = new Map(); // league -> { at, data }
async function getTable(league) {
  const lg = String(league || '').slice(0, 30);
  if (!LEAGUES.some((l) => l.id === lg) || lg === 'botola') throw new Error('bad league');
  const c = tableCache.get(lg);
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.data;
  const j = await getJson('https://site.api.espn.com/apis/v2/sports/soccer/' + encodeURIComponent(lg) + '/standings');
  const kids = (j && j.children) || [];
  const entries = (kids[0] && kids[0].standings && kids[0].standings.entries) || [];
  const num = (st, k) => { const x = st.find((s) => s.name === k); return x && x.value != null ? Number(x.value) : 0; };
  const rows = entries.map((e, i) => {
    const st = e.stats || [];
    const gf = num(st, 'pointsFor'), ga = num(st, 'pointsAgainst');
    return {
      rank: num(st, 'rank') || i + 1,
      ar: (e.team && (e.team.shortDisplayName || e.team.displayName || e.team.name)) || '؟',
      badge: (e.team && e.team.logos && e.team.logos[0] && e.team.logos[0].href) || '',
      played: num(st, 'gamesPlayed'), win: num(st, 'wins'), draw: num(st, 'ties'), loss: num(st, 'losses'),
      gf, ga, gd: gf - ga, pts: num(st, 'points'),
    };
  }).sort((a, b) => a.rank - b.rank);
  if (!rows.length) throw new Error('table empty');
  const name = (LEAGUES.find((l) => l.id === lg) || {}).name || lg;
  const data = { league: lg, name, rows, updated: new Date().toISOString(), source: 'ESPN' };
  tableCache.set(lg, { at: Date.now(), data });
  return data;
}

module.exports = { getFootball, LEAGUES, getBotola, getBotolaSummary, getBotolaMatch, getTable };
