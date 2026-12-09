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

module.exports = { getFootball, LEAGUES };
