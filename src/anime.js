// الأنمي: أخبار من Anime News Network (فيد RSS رسمي) ملخصة بالدارجة،
// تريلرات رسمية من Kitsu (YouTube رسمي)، ومنصات المشاهدة القانونية المتوفرة فالمغرب.
// ما كاين حتى ستريم غير قانوني هنا، وما كنعاودوش ننشرو نص الخبر: غير ملخص بالدارجة + رابط المصدر.
const config = require('./config');

const FEED_URL = 'https://www.animenewsnetwork.com/all/rss.xml?ann-edition=us';
const UA = 'Jawbni/1.0 (+https://jawbni-messenger-bot.onrender.com)';
const FEED_TTL_MS = 30 * 60 * 1000;
const SUMMARY_TOP = 5;

let feed = { t: 0, items: [], okAt: 0 };
let refreshing = null;
let summaryBusy = false;
const summaries = new Map(); // link -> { text, at }

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#8217;|&#039;|&apos;/g, "'")
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&#8230;/g, '…')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function stripHtml(s) {
  return decodeEntities(String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function cdata(s) { const m = String(s || '').match(/<!\[CDATA\[([\s\S]*?)\]\]>/); return m ? m[1] : String(s || ''); }

function parseFeed(xml) {
  const items = [];
  for (const raw of String(xml).split('<item>').slice(1)) {
    const part = raw.split('</item>')[0];
    const pick = (tag) => { const m = part.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')); return m ? m[1] : ''; };
    const title = stripHtml(cdata(pick('title')));
    const link = stripHtml(cdata(pick('link')));
    if (!title || !link) continue;
    const cats = [...part.matchAll(/<category>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/category>/g)].map((m) => stripHtml(m[1])).filter(Boolean).slice(0, 3);
    items.push({
      id: link.replace(/[^a-zA-Z0-9]+/g, '-').slice(-40),
      title, link,
      published: stripHtml(cdata(pick('pubDate'))),
      cats,
      text: stripHtml(cdata(pick('description'))).slice(0, 4000),
    });
  }
  return items;
}

async function fetchFeed() {
  const r = await fetch(FEED_URL, {
    headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8' },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error('ann feed ' + r.status);
  const xml = await r.text();
  const items = parseFeed(xml);
  if (!items.length) throw new Error('ann feed empty');
  return items;
}

const ANIME_SYS = 'نتا مغربي كتهضر بالدارجة المغربية ديال كل نهار، ماشي بالفصحى وماشي بأسلوب نشرة الأخبار. ' +
  'غادي نعطيك عنوان خبر ديال الأنمي من Anime News Network مع وصف قصير، ونتا كتكتب جوج جمل بالدارجة كيفاش غادي تحكي هاد الخبر لصاحبك اللي كيتفرج فالأنمي. ' +
  'قواعد صارمة:\n' +
  '1. استعمل الدارجة: "كي"، "كت"، "ديال"، "باش"، "هادشي"، "بزاف"، "شي"، "دابا"، "واخا"، "غير"، "على حساب"، "غادي"، "ماشي".\n' +
  '2. ممنوع: شهدت، أعلنت، أكد، شدد، أوضح، بشكل كبير، خلال، في إطار، تجدر الإشارة، يُذكر أن، سجلت.\n' +
  '3. غير المعلومات اللي فالنص. لا أسماء ولا أرقام ولا تواريخ ماشي فيه.\n' +
  '4. بلا عنوان، بلا رموز، بلا نقاط فالبداية، وبلا ما تقول "الملخص".\n' +
  '5. إلا كان النص ناقص، كتب غير: ما قدرتش نلخص هاد الخبر.';

async function summarize(item) {
  if (!item.text || item.text.length < 40) return '';
  const out = await require('./groq').chatChain(ANIME_SYS, item.title + '\n\n' + item.text, { maxInput: 2500, maxTokens: 180, temperature: 0.3 });
  return String(out || '').replace(/^[*\-•\s]+/gm, '').replace(/\*\*/g, '').trim();
}

async function ensureSummaries() {
  if (summaryBusy) return;
  summaryBusy = true;
  try {
    for (const it of feed.items.slice(0, SUMMARY_TOP)) {
      if (summaries.has(it.link)) continue;
      try {
        const s = await summarize(it);
        summaries.set(it.link, { text: s && !/ما قدرتش نلخص/.test(s) ? s : '', at: Date.now() });
      } catch (e) { console.error('ann summary:', e.message); break; }
    }
  } finally { summaryBusy = false; }
}

async function refresh(force) {
  if (!force && feed.items.length && Date.now() - feed.t < FEED_TTL_MS) return feed.items;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const items = await fetchFeed();
      feed = { t: Date.now(), items, okAt: Date.now() };
      ensureSummaries().catch(() => {});
      return items;
    } catch (e) {
      console.error('ann feed:', e.message);
      return feed.items;
    } finally { refreshing = null; }
  })();
  return refreshing;
}

function publicNews(n) {
  return feed.items.slice(0, n || 8).map((it) => ({
    id: it.id, title: it.title, url: it.link, published: it.published, cats: it.cats,
    summary: (summaries.get(it.link) || {}).text || '',
  }));
}

// منصات المشاهدة القانونية. كل واحدة متحققة فالمغرب (شوف evidence).
const PLATFORMS = [
  {
    id: 'crunchyroll', name: 'Crunchyroll', url: 'https://www.crunchyroll.com/',
    search: 'https://www.crunchyroll.com/search?q=',
    note: 'أكبر مكتبة أنمي، وحتى الأنميات الجديدة كتنزل فيه ساعات بعد اليابان. عندو ترجمة عربية فبعض الأعمال.',
    evidence: 'المغرب مذكور فقائمة الدول اللي خفضت فيها كرانشي رول الأسعار، من موقعهم الرسمي.',
  },
  {
    id: 'netflix', name: 'Netflix', url: 'https://www.netflix.com/ma/',
    search: 'https://www.netflix.com/search?q=',
    note: 'كيخدم فالمغرب بثمن بالدرهم. عندو أنميات أصلية وبعض السلاسل المشهورة، ولكن المكتبة أصغر من كرانشي رول.',
    evidence: 'صفحة Netflix المغربية (netflix.com/ma) خدامة بالدرهم.',
  },
  {
    id: 'prime', name: 'Prime Video', url: 'https://www.primevideo.com/',
    search: 'https://www.primevideo.com/search/ref=atv_nb_sr?phrase=',
    note: 'متوفر فالمغرب، فيه شي أنميات حصرية (بحال أعمال Amazon) وبعض الأفلام.',
    evidence: 'أمازون علنت بلي Prime Video متوفر ف أكثر من 200 دولة من 2016.',
  },
  {
    id: 'disney', name: 'Disney+', url: 'https://www.disneyplus.com/',
    search: 'https://www.disneyplus.com/search?q=',
    note: 'متوفر فالمغرب من 2022 (33.99 درهم فالشهر). فيه أنمي قليل (Ghost in the Shell، Sand Land...) ولكن ماشي مكتبة كبيرة.',
    evidence: 'بلاغ ديزني الرسمي ديال إطلاق الشرق الأوسط وشمال إفريقيا كيذكر المغرب بالثمن بالدرهم.',
  },
  {
    id: 'shahid', name: 'Shahid', url: 'https://shahid.mbc.net/',
    search: 'https://shahid.mbc.net/ar/search?q=',
    note: 'منصة عربية (MBC) كتخدم فالمغرب، فيها أنمي مدبلج بالعربية، وشي حلقات مجانية بالإعلانات.',
    evidence: 'شاهد كتعلن بلي كتخدم فدول شمال إفريقيا، والكتالوغ ديال الأنمي فيها كيبان للمغرب.',
  },
];

async function getTitles() {
  const url = 'https://kitsu.io/api/edge/trending/anime?page[limit]=12';
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/vnd.api+json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('kitsu ' + r.status);
  const j = await r.json();
  return (j.data || []).map((d) => {
    const a = d.attributes || {};
    const t = a.titles || {};
    const title = a.canonicalTitle || t.en || t.en_jp || '';
    if (!title) return null;
    return {
      id: String(d.id),
      title,
      titleAr: '',
      year: String(a.startDate || '').slice(0, 4),
      poster: (a.posterImage && (a.posterImage.medium || a.posterImage.large)) || '',
      episodes: a.episodeCount || null,
      rating: a.averageRating ? (Math.round(+a.averageRating) / 10).toFixed(1) : '',
      trailer: a.youtubeVideoId || '',
      synopsis: String(a.synopsis || '').slice(0, 220),
    };
  }).filter(Boolean);
}

const titlesCache = { t: 0, data: [] };
async function publicTitles() {
  if (titlesCache.data.length && Date.now() - titlesCache.t < 6 * 3600 * 1000) return titlesCache.data;
  try {
    const data = await getTitles();
    if (data.length) { titlesCache.data = data; titlesCache.t = Date.now(); }
  } catch (e) { console.error('anime titles:', e.message); }
  return titlesCache.data;
}

const timer = setInterval(() => { refresh(true).catch(() => {}); }, 60 * 60 * 1000);
if (timer.unref) timer.unref();

// ===== خانة التجربة: كود المستعمل من الفرع practice (كيتنفذ فإطار محمي فالمتصفح) =====
const CUSTOM_BRANCH_URL = 'https://raw.githubusercontent.com/jawbni-bot/jawbni-messenger-bot/practice/public/anime-custom.js';
const CUSTOM_MAIN_URL = 'https://raw.githubusercontent.com/jawbni-bot/jawbni-messenger-bot/main/public/anime-custom.js';
let customCache = { at: 0, code: '', branch: '' };

async function getCustomCode() {
  if (customCache.code && Date.now() - customCache.at < 20000) return customCache;
  for (const u of [CUSTOM_BRANCH_URL, CUSTOM_MAIN_URL]) {
    try {
      const r = await fetch(u + '?cb=' + Date.now(), {
        cache: 'no-store',
        headers: { 'cache-control': 'no-cache', pragma: 'no-cache' },
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) continue;
      const code = await r.text();
      if (!code || code.length > 200000) continue;
      customCache = { at: Date.now(), code, branch: u === CUSTOM_BRANCH_URL ? 'practice' : 'main' };
      return customCache;
    } catch (e) { /* جرب اللي من بعدو */ }
  }
  return customCache;
}

// ===== كتالوج الأنمي (Kitsu: معلومات فقط، بلا أي ستريم) =====
const KITSU_API = 'https://kitsu.io/api/edge';
const kCache = new Map();
async function kitsuGet(path) {
  const r = await fetch(KITSU_API + path, {
    headers: { accept: 'application/vnd.api+json' },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error('kitsu ' + r.status);
  return r.json();
}
function kitsuItem(a) {
  const t = a.attributes || {};
  const titles = t.titles || {};
  const poster = (t.posterImage && (t.posterImage.medium || t.posterImage.small || t.posterImage.original)) || '';
  return {
    id: a.id,
    title: t.canonicalTitle || titles.en || titles.en_jp || titles.ja_jp || '',
    poster,
    score: t.averageRating ? (Number(t.averageRating) / 10).toFixed(1) : null,
    episodes: t.episodeCount || null,
    year: t.startDate ? String(t.startDate).slice(0, 4) : null,
    type: t.subtype || '',
  };
}
async function getCatalog(q) {
  const key = String(q || '').trim().slice(0, 60);
  const ck = 'c:' + (key || 'top');
  const c = kCache.get(ck);
  if (c && Date.now() - c.at < 10 * 60 * 1000) return c.data;
  const path = key
    ? '/anime?filter[text]=' + encodeURIComponent(key) + '&page[limit]=12'
    : '/trending/anime?page[limit]=12';
  const j = await kitsuGet(path);
  const items = (j.data || []).map(kitsuItem).filter((x) => x.id && x.title);
  const data = { q: key, items };
  kCache.set(ck, { at: Date.now(), data });
  return data;
}
async function getEpisodes(id) {
  const key = String(id || '').replace(/[^0-9]/g, '').slice(0, 12);
  if (!key) throw new Error('bad id');
  const ck = 'e:' + key;
  const c = kCache.get(ck);
  if (c && Date.now() - c.at < 30 * 60 * 1000) return c.data;
  let eps = [];
  try {
    const j = await kitsuGet('/anime/' + key + '/episodes?page[limit]=60');
    eps = (j.data || []).map((e, i) => {
      const at = e.attributes || {};
      return { n: at.number || (i + 1), title: at.canonicalTitle || '' };
    }).filter((x) => x.n).slice(0, 60);
  } catch (e) { /* كنكملو بلائحة الأرقام */ }
  if (!eps.length) {
    // ما كانش وصف الحلقات: كنعطيوا غير الأرقام من عدد الحلقات
    let total = 0;
    try {
      const meta = await kitsuGet('/anime/' + key);
      total = (meta.data && meta.data.attributes && meta.data.attributes.episodeCount) || 0;
    } catch (e) {}
    for (let i = 1; i <= Math.min(total, 60); i++) eps.push({ n: i, title: '' });
  }
  const data = { id: key, eps };
  kCache.set(ck, { at: Date.now(), data });
  return data;
}

module.exports = { refresh, publicNews, ensureSummaries, publicTitles, PLATFORMS, FEED_URL, getCustomCode, getCatalog, getEpisodes };
