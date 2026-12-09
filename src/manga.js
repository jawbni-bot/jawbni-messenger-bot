// المانغا والمانهوا: بروكسي لـ MangaDex (API مفتوح، بلا مفتاح، بلا حساب).
// كيجيب البحث والرائجة وقائمة الفصول وصفحات القراءة.
const cache = new Map();
const inflight = new Map();
const UA = 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com';
const TTL = 10 * 60 * 1000;
const BASE = 'https://api.mangadex.org';

function titleOf(t) {
  if (!t) return '';
  return t.en || t['en'] || Object.values(t)[0] || '';
}
function descOf(d) {
  if (!d) return '';
  return (d.en || d.ar || Object.values(d)[0] || '').slice(0, 600);
}
function norm(m) {
  const a = m.attributes || {};
  const rel = (m.relationships || []).find((r) => r.type === 'cover_art');
  const file = rel && rel.attributes ? rel.attributes.fileName : '';
  const tags = (a.tags || []).map((t) => (t.attributes && t.attributes.name && t.attributes.name.en) || '').filter(Boolean);
  return {
    id: m.id,
    title: titleOf(a.title),
    year: String(a.year || '').slice(0, 4),
    genre: tags.slice(0, 3).join(' · '),
    poster: file ? '/api/manga/cover/' + m.id + '/' + file : '',
    desc: descOf(a.description),
    status: a.status || '',
    type: (a.originalLanguage === 'ko' ? 'مانهوا' : a.originalLanguage === 'zh' ? 'مانهوا صينية' : 'مانغا'),
    lang: a.originalLanguage || '',
  };
}
async function getJson(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('manga ' + r.status);
  return r.json();
}
function listUrl(params) {
  return BASE + '/manga?' + params + '&limit=20&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive';
}
async function fetchList(kind, q) {
  let url;
  if (kind === 'search') url = listUrl('title=' + encodeURIComponent(q));
  else if (kind === 'manhwa') url = listUrl('originalLanguage[]=ko&order[followedCount]=desc');
  else if (kind === 'manhua') url = listUrl('originalLanguage[]=zh&order[followedCount]=desc');
  else if (kind === 'manga') url = listUrl('originalLanguage[]=ja&order[followedCount]=desc');
  else url = listUrl('order[followedCount]=desc');
  const j = await getJson(url);
  return ((j.data || []).map(norm)).filter((m) => m.title);
}
async function getManga(kind, q) {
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
async function getChapters(id) {
  const j = await getJson(BASE + '/manga/' + id + '/feed?translatedLanguage[]=en&translatedLanguage[]=ar&order[chapter]=asc&limit=100&includes[]=scanlation_group');
  // نستبعد الفصول الخارجية (بلا صفحات فـ MangaDex، كتفتح فموقع آخر) والفصول بلا صفحات
  const chs = ((j.data || []).map((c) => {
    const a = c.attributes || {};
    return { id: c.id, ch: a.chapter || '?', title: a.title || '', lang: a.translatedLanguage || '', pages: a.pages || 0, ext: !!a.externalUrl };
  })).filter((c) => !c.ext && c.pages > 0);
  // ترتيب عددي صحيح (1، 2، 10...) بدل الترتيب النصي
  chs.sort((a, b) => (parseFloat(a.ch) || 0) - (parseFloat(b.ch) || 0));
  return chs;
}
async function getPages(chapterId) {
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const j = await getJson(BASE + '/at-home/server/' + chapterId);
      const base = j.baseUrl, hash = j.chapter && j.chapter.hash;
      // data-saver: صور أخف (مناسبة لـ *6)، و data العادية كبديل
      const saver = (j.chapter && j.chapter.dataSaver) || [];
      const data = (j.chapter && j.chapter.data) || [];
      const files = saver.length ? saver : data;
      const mode = saver.length ? 'data-saver' : 'data';
      if (!base || !hash || !files.length) throw new Error('no pages');
      return files.map((f) => base + '/' + mode + '/' + hash + '/' + f);
    } catch (e) { lastErr = e; await new Promise((r) => setTimeout(r, 800)); }
  }
  throw lastErr || new Error('no pages');
}
module.exports = { getManga, getChapters, getPages };
