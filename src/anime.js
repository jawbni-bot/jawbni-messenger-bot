// الأنمي: بيانات من Kitsu API المفتوح (بلا مفتاح) — معلومات ومقطع دعائي رسمي فقط.
// ما كاين حتى ستريم غير رسمي هنا؛ المشاهدة الكاملة عبر منصات قانونية (روابط فالواجهة).
const cache = new Map();
const inflight = new Map();
const UA = 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com';
const TTL = 10 * 60 * 1000;
const BASE = 'https://kitsu.io/api/edge';

function norm(a, id) {
  const t = a.titles || {};
  return {
    id: String(id),
    title: a.canonicalTitle || t.en || t.en_jp || '',
    year: String(a.startDate || '').slice(0, 4),
    genre: (a.ageRatingGuide || '') + (a.showType ? ' · ' + a.showType : ''),
    poster: (a.posterImage && (a.posterImage.large || a.posterImage.medium)) || '',
    desc: String(a.synopsis || '').slice(0, 600),
    rating: a.averageRating ? (Math.round(+a.averageRating) / 10).toFixed(1) + '/10' : '',
    episodes: a.episodeCount ? String(a.episodeCount) + ' حلقة' : '',
    status: a.status || '',
    trailer: a.youtubeVideoId || '',
  };
}
async function getJson(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('anime ' + r.status);
  return r.json();
}
async function fetchList(kind, q) {
  let url;
  if (kind === 'search') url = BASE + '/anime?filter[text]=' + encodeURIComponent(q) + '&page[limit]=20';
  else url = BASE + '/trending/anime?page[limit]=20';
  const j = await getJson(url);
  return ((j.data || []).map((d) => norm(d.attributes || {}, d.id))).filter((m) => m.title);
}
async function getAnime(kind, q) {
  const key = kind + ':' + (q || '').toLowerCase();
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (inflight.has(key)) return inflight.get(key);
  const p = fetchList(kind, q)
    .then((data) => { if (cache.size > 100) cache.delete(cache.keys().next().value); cache.set(key, { data, exp: Date.now() + TTL }); return data; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
module.exports = { getAnime };
