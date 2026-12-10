// أنمي ليست (AniList): بيانات قانونية من AniList GraphQL المفتوح (بلا مفتاح) —
// معلومات، تقييم، حلقات، وروابط منصات رسمية فقط. ما كاين حتى ستريم غير رسمي.
// إلا كان AniList محجوب من السيرفر، كنرجعو لبيانات Kitsu (نفس مصدر تبويب الأنمي).
const cache = new Map();
const inflight = new Map();
const UA = 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com';
const TTL = 10 * 60 * 1000;
const EP = 'https://graphql.anilist.co';

function stripHtml(s) {
  return String(s || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").trim();
}
function norm(m) {
  const t = m.title || {};
  const trailer = m.trailer || {};
  return {
    id: String(m.id),
    title: t.english || t.romaji || t.native || '',
    titleRomaji: t.romaji || '',
    year: m.seasonYear ? String(m.seasonYear) : (m.startDate && m.startDate.year ? String(m.startDate.year) : ''),
    genre: Array.isArray(m.genres) ? m.genres.slice(0, 3).join('، ') : '',
    poster: (m.coverImage && m.coverImage.large) || '',
    desc: stripHtml(m.description || '').slice(0, 600),
    rating: m.averageScore ? (Math.round(m.averageScore) / 10).toFixed(1) + '/10' : '',
    score: m.averageScore || 0,
    episodes: m.episodes ? String(m.episodes) + ' حلقة' : '',
    status: m.status || '',
    trailer: trailer.site === 'youtube' ? (trailer.id || '') : '',
    siteUrl: m.siteUrl || '',
  };
}
async function gql(query, variables) {
  const r = await fetch(EP, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': UA },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error('anilist ' + r.status);
  const j = await r.json();
  if (j.errors && j.errors.length) throw new Error('anilist gql');
  return j.data;
}
const LIST_Q = 'query ($page: Int, $perPage: Int, $search: String, $sort: [MediaSort]) { Page(page: $page, perPage: $perPage) { media(type: ANIME, search: $search, sort: $sort) { id title { romaji english native } coverImage { large } averageScore episodes seasonYear startDate { year } genres description status siteUrl trailer { id site } } } }';
const DETAIL_Q = 'query ($id: Int) { Media(id: $id, type: ANIME) { id title { romaji english native } coverImage { large } averageScore episodes seasonYear startDate { year } genres description status siteUrl trailer { id site } } }';

async function fetchList(kind, q) {
  const vars = kind === 'search'
    ? { page: 1, perPage: 20, search: q, sort: ['SEARCH_MATCH'] }
    : { page: 1, perPage: 20, search: null, sort: ['TRENDING_DESC'] };
  const data = await gql(LIST_Q, vars);
  return ((data.Page && data.Page.media) || []).map(norm).filter((m) => m.title);
}
async function fetchDetail(id) {
  const data = await gql(DETAIL_Q, { id: parseInt(id, 10) });
  return data.Media ? norm(data.Media) : null;
}
async function cached(key, fn) {
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (inflight.has(key)) return inflight.get(key);
  const p = fn()
    .then((data) => { if (cache.size > 100) cache.delete(cache.keys().next().value); cache.set(key, { data, exp: Date.now() + TTL }); return data; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
async function getAnilist(kind, q) {
  const key = 'list:' + kind + ':' + (q || '').toLowerCase();
  return cached(key, async () => {
    try {
      return await fetchList(kind, q);
    } catch (e) {
      // رجوع لـ Kitsu إلا كان AniList محجوب
      const { getAnime } = require('./anime');
      return getAnime(kind, q);
    }
  });
}
async function getAnilistDetail(id) {
  const key = 'detail:' + id;
  return cached(key, async () => {
    try {
      return await fetchDetail(id);
    } catch (e) {
      return null;
    }
  });
}
module.exports = { getAnilist, getAnilistDetail };
