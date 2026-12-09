// الأفلام: بروكسي لـ iTunes (Apple) — بلا مفتاح، بلا حساب.
// كيجيب الأفلام الرائجة والبحث، مع البوستر والوصف ومقطع دعائي قصير.
// + أفلام كاملة مجانية للمشاهدة داخل جاوبني من أرشيف الإنترنت (ملكية عامة).
// المصادر رسمية وقانونية؛ ما كاين حتى ستريم غير رسمي هنا.
const cache = new Map(); // key -> { data, exp }
const inflight = new Map();
const UA = 'Jawbni/1.0 https://jawbni-messenger-bot.onrender.com';
const TTL = 10 * 60 * 1000;

function norm(it) {
  const art = String(it.artworkUrl100 || '').replace('100x100bb.jpg', '600x600bb.jpg');
  const year = it.releaseDate ? String(it.releaseDate).slice(0, 4) : '';
  return {
    id: String(it.trackId || it.collectionId || ''),
    title: it.trackName || it.collectionName || '',
    year,
    genre: it.primaryGenreName || '',
    poster: art,
    desc: (it.longDescription || it.shortDescription || '').slice(0, 600),
    preview: it.previewUrl || '',
    link: it.trackViewUrl || it.collectionViewUrl || '',
    artist: it.artistName || '',
  };
}

async function getJson(url) {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('movies ' + r.status);
  return r.json();
}

async function fetchTop() {
  const j = await getJson('https://itunes.apple.com/us/rss/topmovies/limit=20/json');
  const entries = (j.feed && j.feed.entry) || [];
  return entries.map((e) => {
    const img = ((e['im:image'] || []).slice(-1)[0] || {}).label || '';
    const rel = ((e['im:releaseDate'] || {}).label || '').slice(0, 4);
    return {
      id: ((e.id || {}).attributes || {})['im:id'] || '',
      title: ((e['im:name'] || {}).label || ''),
      year: rel,
      genre: (((e.category || {}).attributes || {}).term || ''),
      poster: img.replace(/\/\d+x\d+bb\.(png|jpg)$/, '/600x600bb.jpg'),
      desc: ((e.summary || {}).label || '').slice(0, 600),
      preview: (((e.link || []).find((l) => l.attributes && l.attributes.rel === 'enclosure') || {}).attributes || {}).href || '',
      link: (((e.link || []).find((l) => l.attributes && l.attributes.rel === 'alternate') || {}).attributes || {}).href || '',
      artist: ((e['im:artist'] || {}).label || ''),
    };
  }).filter((m) => m.title);
}

async function fetchSearch(q) {
  // ملاحظة: media=movie كيرجع 0 فهاد الـ API، فكنبحثو بلا media وكنصفّيو feature-movie
  const j = await getJson('https://itunes.apple.com/search?term=' + encodeURIComponent(q) + '&limit=20&country=US&lang=en_us');
  return ((j.results || []).filter((r) => r.kind === 'feature-movie').map(norm)).filter((m) => m.title);
}

async function getMovies(kind, q, cat) {
  const key = kind === 'search' ? 's:' + q.toLowerCase() : kind === 'free' ? 'f:' + (q || '').toLowerCase() + ':' + (cat || '') : 'top';
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return hit.data;
  if (inflight.has(key)) return inflight.get(key);
  const p = (kind === 'search' ? fetchSearch(q) : kind === 'free' ? fetchFree(q, cat) : fetchTop())
    .then((data) => { if (cache.size > 100) cache.delete(cache.keys().next().value); cache.set(key, { data, exp: Date.now() + TTL }); return data; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// أفلام كاملة مجانية وقانونية: أرشيف الإنترنت (أفلام الملكية العامة).
// المشاهدة داخل جاوبني بمشغّل archive.org الرسمي، بلا ستريم غير رسمي.
const FREE_CATS = { animation: 'animation', scifi: '"science fiction"', horror: 'horror', comedy: 'comedy', drama: 'drama', western: 'western' };
async function fetchFree(q, cat) {
  const catQ = cat && FREE_CATS[cat] ? ' AND subject:' + FREE_CATS[cat] : '';
  const query = q
    ? 'collection:feature_films AND mediatype:movies AND title:(' + q.replace(/[^a-zA-Z0-9 ]/g, ' ') + ')' + catQ
    : 'collection:feature_films AND mediatype:movies' + catQ;
  const sort = q ? '' : '&sort[]=downloads+desc';
  const j = await getJson('https://archive.org/advancedsearch.php?q=' + encodeURIComponent(query) + '&fl[]=identifier&fl[]=title&fl[]=description&fl[]=year&rows=20&output=json' + sort);
  return ((j.response && j.response.docs) || []).map((d) => ({
    id: 'ia:' + d.identifier,
    title: d.title || d.identifier,
    year: String(d.year || '').slice(0, 4),
    genre: 'فيلم مجاني',
    poster: 'https://archive.org/services/img/' + d.identifier,
    desc: String(d.description || '').slice(0, 600),
    preview: '',
    link: 'https://archive.org/details/' + d.identifier,
    artist: '',
    embed: 'https://archive.org/embed/' + d.identifier,
  })).filter((m) => m.title);
}

module.exports = { getMovies };
