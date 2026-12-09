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

const NEWS_SYS = 'نتا كتلخص الأخبار بالدارجة المغربية (بالحروف العربية). غادي نعطيك نص خبر من هسبريس. ' +
  'كتب ملخص ديال جوج ولا 3 جمل بالدارجة، بكلامك نتا، ماشي ترجمة حرفية وماشي نقل ديال الجمل. ' +
  'ما تزيدش حتى معلومة ماشي فالنص: لا أرقام، لا أسماء، لا أسباب، لا توقعات. ' +
  'إلا كان النص ناقص وما فيهش معلومات كافية، كتب غير: ما قدرتش نلخص هاد الخبر. ' +
  'بلا عنوان، بلا رموز، بلا نقاط فالبداية، وبلا ما تقول "الملخص".';

async function summarize(item) {
  if (!config.groqKey || !item.text || item.text.length < 80) return '';
  const res = await fetch(config.groqUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.groqKey}` },
    body: JSON.stringify({
      model: config.groqModel,
      messages: [
        { role: 'system', content: NEWS_SYS },
        { role: 'user', content: item.title + '\n\n' + item.text.slice(0, 3500) },
      ],
      temperature: 0.3,
      max_tokens: 220,
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error('groq ' + res.status);
  const j = await res.json();
  const out = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  return String(out).replace(/^[*\-•\s]+/gm, '').replace(/\*\*/g, '').trim();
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

module.exports = { refresh, publicItems, ensureSummaries, isNewsRequest, newsAnswer, FEED_URL };
