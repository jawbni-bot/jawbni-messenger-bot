// الطقس: بروكسي لـ MET Norway (Locationforecast 2.0) بكاش وكيحترم Expires
const UA = 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com';
const BASE = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const cache = new Map(); // key -> { data, exp, lm }
const inflight = new Map();
let lastCall = 0;

function dayKey(ms) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms)); }
  catch { return new Date(ms + 3600e3).toISOString().slice(0, 10); }
}
function hourOf(ms) {
  try { return +new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', hour12: false }).format(new Date(ms)) % 24; }
  catch { return new Date(ms + 3600e3).getUTCHours(); }
}
const r1 = (x) => Math.round(x * 10) / 10;

function feels(t, windMs, rh) {
  const v = windMs * 3.6;
  if (t <= 10 && v >= 4.8) { const p = Math.pow(v, 0.16); return 13.12 + 0.6215 * t - 11.37 * p + 0.3965 * t * p; }
  if (t >= 27 && rh >= 40) {
    const T = t * 9 / 5 + 32;
    const hi = -42.379 + 2.04901523 * T + 10.14333127 * rh - 0.22475541 * T * rh - 0.00683783 * T * T - 0.05481717 * rh * rh + 0.00122874 * T * T * rh + 0.00085282 * T * rh * rh - 0.00000199 * T * T * rh * rh;
    return (hi - 32) * 5 / 9;
  }
  return t;
}
const symOf = (d) => (d.next_1_hours || d.next_6_hours || d.next_12_hours || { summary: {} }).summary.symbol_code || 'cloudy';
const precOf = (d) => {
  const n = d.next_1_hours || d.next_6_hours;
  return n && n.details && typeof n.details.precipitation_amount === 'number' ? n.details.precipitation_amount : 0;
};

function shape(raw) {
  const ts = (raw.properties && raw.properties.timeseries) || [];
  if (!ts.length) throw new Error('empty');
  const now = Date.now();
  let i0 = 0;
  for (let i = 0; i < ts.length; i++) { if (Date.parse(ts[i].time) <= now) i0 = i; else break; }
  const c = ts[i0], cd = c.data.instant.details;
  const cur = {
    t: r1(cd.air_temperature), feels: r1(feels(cd.air_temperature, cd.wind_speed, cd.relative_humidity)),
    wind: Math.round(cd.wind_speed * 3.6), dir: Math.round(cd.wind_from_direction || 0),
    hum: Math.round(cd.relative_humidity), cloud: Math.round(cd.cloud_area_fraction || 0),
    rain: r1(precOf(c.data)), sym: symOf(c.data),
  };
  const hourly = [];
  for (let i = i0; i < ts.length && hourly.length < 24; i++) {
    const d = ts[i].data;
    if (!d.next_1_hours) break;
    hourly.push({ ts: Date.parse(ts[i].time), t: r1(d.instant.details.air_temperature), sym: symOf(d), rain: r1(precOf(d)), wind: Math.round(d.instant.details.wind_speed * 3.6) });
  }
  const days = new Map();
  for (let i = i0; i < ts.length; i++) {
    const ms = Date.parse(ts[i].time), k = dayKey(ms), d = ts[i].data, t = d.instant.details.air_temperature;
    let o = days.get(k);
    if (!o) { o = { date: k, ts: ms, min: t, max: t, rain: 0, wind: 0, best: null, bd: 99 }; days.set(k, o); }
    o.min = Math.min(o.min, t); o.max = Math.max(o.max, t);
    o.rain += precOf(d); o.wind = Math.max(o.wind, d.instant.details.wind_speed * 3.6);
    const dist = Math.abs(hourOf(ms) - 13);
    if (dist < o.bd && (d.next_6_hours || d.next_1_hours)) { o.bd = dist; o.best = (d.next_6_hours || d.next_1_hours).summary.symbol_code; }
  }
  const daily = [...days.values()].slice(0, 9).map((o) => ({ date: o.date, ts: o.ts, min: Math.round(o.min), max: Math.round(o.max), rain: r1(o.rain), wind: Math.round(o.wind), sym: (o.best || 'cloudy').replace(/_(night|polartwilight)$/, '_day') }));
  return { cur, hourly, daily, updated: ts[i0].time };
}

async function fetchMet(lat, lon, key) {
  const old = cache.get(key);
  const headers = { 'user-agent': UA, 'accept-encoding': 'gzip' };
  if (old && old.lm) headers['if-modified-since'] = old.lm;
  // حد أدنى بين الطلبات الخارجية (بعيد بزاف على 20 فالثانية)
  const at = Math.max(Date.now(), lastCall + 100); lastCall = at;
  if (at > Date.now()) await new Promise((r) => setTimeout(r, at - Date.now()));
  const go = () => fetch(`${BASE}?lat=${lat}&lon=${lon}`, { headers, signal: AbortSignal.timeout(15000) });
  let res;
  try { res = await go(); } catch { await new Promise((r) => setTimeout(r, 400)); res = await go(); } // اتصال قديم تسد، نعاودو مرة
  const exp = Date.parse(res.headers.get('expires') || '') || Date.now() + 15 * 60e3;
  if (res.status === 304 && old) { old.exp = Math.max(exp, Date.now() + 60e3); return old.data; }
  if (!res.ok) throw new Error('met ' + res.status);
  const data = shape(await res.json());
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(key, { data, exp: Math.max(exp, Date.now() + 60e3), lm: res.headers.get('last-modified') || '' });
  return data;
}

// lat/lon: أرقام فالمغرب تقريبا، كنقربوهم لرقمين (حوالي 1 كلم) باش الكاش يخدم مزيان
async function getWeather(latIn, lonIn) {
  const lat = Math.round(+latIn * 100) / 100, lon = Math.round(+lonIn * 100) / 100;
  if (!(lat >= 20 && lat <= 37 && lon >= -18 && lon <= 0)) { const e = new Error('range'); e.code = 400; throw e; }
  const key = lat + ',' + lon;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (inflight.has(key)) return inflight.get(key);
  const p = fetchMet(lat, lon, key).catch((e) => { if (hit) return hit.data; throw e; }).finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
module.exports = { getWeather };
