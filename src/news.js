// أخبار هسبريس: كنقراو الفيد الرسمي ديالهم (RSS)، وكنلخصو بالدارجة بكلامنا.
// ما كنعاودوش ننشرو نصهم، وما كنخزنوش الصور: غير العنوان والصورة من الفيد والرابط الأصلي.
const config = require('./config');

const FEED_URL = 'https://www.hespress.com/feed';
const UA = 'Mozilla/5.0 (compatible; Jawbni/1.0; +https://jawbni-messenger-bot.onrender.com)';
const FEED_TTL_MS = 30 * 60 * 1000; // الفيد كيتعاود يجيب من بعد 30 دقيقة
const SUMMARY_TOP = 5; // قداش من خبر كنلخصو فكل تحديث (باش ما ناكلوش الحصة المجانية)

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
  return decodeEntities(String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function cdata(s) {
  const m = String(s || '').match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  return m ? m[1] : String(s || '');
}

function parseFeed(xml) {
  const items = [];
  const chunks = String(xml).split('<item>').slice(1);
  for (const raw of chunks) {
    const part = raw.split('</item>')[0];
    const pick = (tag) => { const m = part.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)</' + tag + '>')); return m ? m[1] : ''; };
    const title = stripHtml(cdata(pick('title')));
    const link = stripHtml(cdata(pick('link')));
    if (!title || !link) continue;
    const imgM = part.match(/<media:content[^>]*url="([^"]+)"/i) || part.match(/<enclosure[^>]*url="([^"]+)"/i);
    const body = stripHtml(cdata(pick('content:encoded')) || cdata(pick('description')));
    const cats = [...part.matchAll(/<category>\s*(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?\s*<\/category>/g)].map((m) => stripHtml(m[1])).filter(Boolean).slice(0, 4);
    items.push({
      id: link.replace(/[^a-zA-Z0-9]+/g, '-').slice(-40),
      title, link,
      image: imgM ? decodeEntities(imgM[1]) : '',
      published: stripHtml(cdata(pick('pubDate'))),
      cats,
      text: body.slice(0, 6000),
    });
  }
  return items;
}

async function fetchFeed() {
  const r = await fetch(FEED_URL, {
    headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8' },
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok) throw new Error('feed ' + r.status);
  const xml = await r.text();
  const items = parseFeed(xml);
  if (!items.length) throw new Error('feed empty');
  return items;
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
      console.error('hespress feed:', e.message);
      return feed.items;
    } finally { refreshing = null; }
  })();
  return refreshing;
}

const NEWS_SYS = 'نتا مغربي كتهضر بالدارجة المغربية ديال كل نهار، ماشي بالفصحى وماشي بأسلوب نشرة الأخبار. ' +
  'غادي نعطيك نص خبر من هسبريس، ونتا كتكتب ملخص ديال جوج ولا 3 جمل بالدارجة، كيفاش غادي تحكي هاد الخبر لصاحبك. ' +
  'قواعد صارمة:\n' +
  '1. استعمل الدارجة: "كي"، "كت"، "ديال"، "باش"، "هادشي"، "بزاف"، "شي"، "دابا"، "واخا"، "غير"، "على حساب"، "كيتكلمو"، "خدامين"، "ماشي"، "واخا هكاك".\n' +
  '2. ممنوع هاد الكلمات ديال الفصحى: شهدت، أعلنت، أكد، شدد، أوضح، بشكل كبير، خلال، في إطار، تجدر الإشارة، يُذكر أن، من جهة أخرى، حجب الخدمة الموزعة، سجلت، ارتفعت وتيرة.\n' +
  '3. ماتقلبش الجمل ديالهم بحال ما هي، ماتترجمش حرفيا، كتبها بكلامك نتا بالدارجة.\n' +
  '4. غير المعلومات اللي فالنص. لا أرقام ولا أسماء ولا أسباب ماشي فيه.\n' +
  '5. بلا عنوان، بلا رموز، بلا نقاط فالبداية، وبلا ما تقول "الملخص".\n' +
  '6. إلا كان النص ناقص ولا ما فيهش معلومات كافية، كتب غير: ما قدرتش نلخص هاد الخبر.';

async function summarize(item) {
  if (!item.text || item.text.length < 80) return '';
  const out = await require('./groq').chatChain(NEWS_SYS, item.title + '\n\n' + item.text, { maxInput: 3500, maxTokens: 220, temperature: 0.3 });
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
        if (s && !/ما قدرتش نلخص/.test(s)) summaries.set(it.link, { text: s, at: Date.now() });
        else summaries.set(it.link, { text: '', at: Date.now() });
      } catch (e) { console.error('hespress summary:', e.message); break; }
    }
  } finally { summaryBusy = false; }
}

const ARTICLE_SYS = 'نتا مغربي كتهضر بالدارجة المغربية ديال كل نهار، ماشي بالفصحى وماشي بأسلوب نشرة الأخبار. ' +
  'غادي نعطيك نص خبر من هسبريس، ونتا كتكتب النسخة الكاملة ديالو بالدارجة: 4 حتى 8 مقاطع قصيرة، كل مقطع 2 حتى 4 جمل. ' +
  'قواعد صارمة:\n' +
  '1. كل تفصيل فالنص ديالك خاصو يكون فالنص الأصلي: شكون، شنو، فين، امتى، علاش، الأرقام، الأسماء، التصريحات. ما تزيدش حتى حاجة.\n' +
  '2. ممنوع تطول الكلام بلا فايدة: ماتعاودش نفس المعلومة بجوج طرق، وماتزيدش تفسيرات ولا آراء ديالك.\n' +
  '3. إلا كان النص الأصلي قصير، كتب نص قصير، وزيد فآخر سطر: "الخبر قصير، هادشي اللي فيه".\n' +
  '4. دارجة ديال الشارع: "كي"، "كت"، "ديال"، "باش"، "هادشي"، "بزاف"، "دابا"، "واخا"، "على حساب"، "كيتكلمو". ماتستعملش: شهدت، أعلنت، أكد، بشكل كبير، خلال، في إطار، تجدر الإشارة.\n' +
  '5. بلا عنوان، بلا رموز، بلا ترقيم فبداية المقاطع، وبلا ---.\n' +
  '6. إلا كان النص ما فيهش معلومات كافية، كتب غير: ما قدرتش نكتب هاد الخبر.';

const articles = new Map(); // link -> نص طويل بالدارجة

async function getArticle(id) {
  await refresh(false);
  const key = String(id || '');
  const it = feed.items.find((x) => x.id === key) || feed.items.find((x) => x.link === key);
  if (!it) return null;
  const base = { id: it.id, title: it.title, url: it.link, image: it.image, published: it.published, cats: it.cats, source: 'هسبريس' };
  if (articles.has(it.link)) return { ...base, body: articles.get(it.link) };
  let body = '';
  try {
    body = await require('./groq').chatChain(ARTICLE_SYS, it.title + '\n\n' + it.text, { maxInput: 6000, maxTokens: 900, temperature: 0.35 });
  } catch (e) { console.error('news article groq:', e.message); }
  body = String(body || '').replace(/\*\*/g, '').trim();
  if (body && !/ما قدرتش نكتب/.test(body)) articles.set(it.link, body);
  return { ...base, body: body && !/ما قدرتش نكتب/.test(body) ? body : '' };
}

function publicItems(n) {
  return feed.items.slice(0, n || 12).map((it) => ({
    id: it.id, title: it.title, url: it.link, image: it.image, published: it.published,
    cats: it.cats, summary: (summaries.get(it.link) || {}).text || '',
  }));
}

const NEWS_RE = /(هسبريس|أخبار|اخبار|خبر|الخبار|آخر الأخبار|اخر الاخبار|hespress|\bnews\b)/i;
function isNewsRequest(t) { return NEWS_RE.test(String(t || '')); }

async function newsAnswer(text) {
  await refresh(false);
  if (!feed.items.length) return 'ما قدرتش نجيب الأخبار دابا من هسبريس. عاود جرب من بعد شوية.';
  const want = 3;
  const picks = feed.items.slice(0, want);
  const lines = [];
  for (const it of picks) {
    let s = (summaries.get(it.link) || {}).text;
    if (!s) {
      try { s = await summarize(it); if (s && !/ما قدرتش نلخص/.test(s)) summaries.set(it.link, { text: s, at: Date.now() }); else s = ''; }
      catch (e) { s = ''; }
    }
    lines.push('• ' + it.title + (s ? '\n' + s : ''));
  }
  return 'آخر الأخبار من هسبريس:\n\n' + lines.join('\n\n') + '\n\nالمصدر: هسبريس';
}

// تحديث فالفيد كل ساعة فالخلفية (بلا ما نضربو الفيد مع كل طلب)
const timer = setInterval(() => { refresh(true).catch(() => {}); }, 60 * 60 * 1000);
if (timer.unref) timer.unref();

module.exports = { refresh, publicItems, ensureSummaries, isNewsRequest, newsAnswer, getArticle, FEED_URL };
