// تلخيص + ترجمة لأي نص ولا مقال بالدارجة المغربية (بلا يوتيوب)
const dns = require('dns').promises;
const net = require('net');
const config = require('./config');

const MAX_CHARS = 12000;
const BLOCKED_HOST = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i;

const PROMPT = `نتا جاوبني، مساعد كيلخص ويترجم بالدارجة المغربية.
غادي تعطيك نص (ممكن يكون بالعربية الفصحى، الفرنسية، الإنجليزية ولا أي لغة). خدمتك: تفهمو مزيان وتكتب الخلاصة بالدارجة المغربية بحروف عربية، بجمل بسيطة وواضحة.
الشكل ديال الجواب:
العنوان: سطر واحد.
الخلاصة: جوج لتلاتة د الجمل.
النقط المهمة: من 3 حتى 7 نقط، كل نقطة تبدا بـ "- ".
قواعد: ما تزيدش معلومات ماكايناش فالنص. الأرقام والأسماء والتواريخ كيبقاو كيف هوما. إلا كان النص قصير بزاف ولا ما فيهش معنى، قول ليه بكل بساطة. ما تذكرش حتى شي موديل ولا شركة ديال الذكاء الاصطناعي. ما تعاودش تكتب النص الأصلي.`;

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const l = ip.toLowerCase();
  return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80') || l.startsWith('::ffff:');
}

async function assertSafeUrl(u) {
  let url;
  try { url = new URL(u); } catch { throw Object.assign(new Error('bad'), { user: 'الرابط ماشي صحيح.' }); }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw Object.assign(new Error('bad'), { user: 'الرابط ماشي صحيح.' });
  if (BLOCKED_HOST.test(url.hostname)) throw Object.assign(new Error('yt'), { user: 'ما كندعموش روابط يوتيوب. لصق النص ولا رابط مقال.' });
  if (url.port && !['80', '443'].includes(url.port)) throw Object.assign(new Error('bad'), { user: 'هاد الرابط ما مسموحش.' });
  const addrs = net.isIP(url.hostname) ? [{ address: url.hostname }] : await dns.lookup(url.hostname, { all: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw Object.assign(new Error('bad'), { user: 'ما قدرناش نوصلو لهاد الرابط.' });
  return url;
}

function htmlToText(html) {
  let h = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|nav|footer|header|aside|form|iframe)[\s\S]*?<\/\1>/gi, ' ');
  const art = h.match(/<article[\s\S]*?<\/article>/i) || h.match(/<main[\s\S]*?<\/main>/i);
  if (art && art[0].length > 800) h = art[0];
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
  h = h.replace(/<\/(p|div|li|h[1-6]|br|tr)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const ent = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };
  h = h.replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (m) => ent[m] || ' ');
  const text = h.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length > 1).join('\n');
  return (title.replace(/\s+/g, ' ').trim() + '\n' + text).trim();
}

async function fetchArticle(u) {
  let url = await assertSafeUrl(u);
  for (let i = 0; i < 4; i++) {
    let res;
    try {
      res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; JawbniBot/1.0)', accept: 'text/html,text/plain;q=0.9', 'accept-language': 'ar,fr;q=0.8,en;q=0.7' } });
    } catch { throw Object.assign(new Error('fetch'), { user: 'ما قدرناش نحلو هاد الرابط. جرب تلصق النص مباشرة.' }); }
    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location');
      if (!loc) break;
      url = await assertSafeUrl(new URL(loc, url).toString());
      continue;
    }
    if (!res.ok) throw Object.assign(new Error('http ' + res.status), { user: 'الموقع ما بغاش يعطينا المقال. جرب تلصق النص مباشرة.' });
    const ct = res.headers.get('content-type') || '';
    if (!/text\/html|text\/plain|application\/xhtml/i.test(ct)) throw Object.assign(new Error('ct'), { user: 'هاد الرابط ماشي مقال (نص). لصق النص مباشرة.' });
    const chunks = []; let got = 0;
    for await (const c of res.body) { chunks.push(c); got += c.length; if (got > 2.5 * 1024 * 1024) break; }
    const buf = Buffer.concat(chunks);
    const cs = (ct.match(/charset=([\w-]+)/i) || [])[1] || 'utf-8';
    let html; try { html = new TextDecoder(cs).decode(buf); } catch { html = buf.toString('utf8'); }
    const text = /text\/plain/i.test(ct) ? html : htmlToText(html);
    if (text.length < 200) throw Object.assign(new Error('short'), { user: 'ما لقيناش نص كافي فهاد الصفحة (يمكن خاصها تسجيل الدخول). لصق النص مباشرة.' });
    return text;
  }
  throw Object.assign(new Error('redirects'), { user: 'الرابط كيدور بزاف. لصق النص مباشرة.' });
}

async function viaGemini(text) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(40000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 1500 } }),
  });
  if (!r.ok) throw new Error('Gemini ' + r.status);
  const j = await r.json();
  const out = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts.map((p) => p.text || '').join('');
  if (!out) throw new Error('Gemini empty');
  return out.trim();
}

async function viaGroq(text) {
  if (!config.groqKey) throw new Error('GROQ_API_KEY ناقص');
  const r = await fetch(config.groqUrl, {
    method: 'POST', signal: AbortSignal.timeout(45000),
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.groqKey}` },
    body: JSON.stringify({ model: config.groqModel, messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: text }], temperature: 0.3, max_tokens: 1500, reasoning_effort: 'low' }),
  });
  if (!r.ok) throw new Error('Groq ' + r.status + ' ' + (await r.text().catch(() => '')).slice(0, 120));
  const j = await r.json();
  const out = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  if (!out) throw new Error('Groq empty');
  return out.trim();
}


const YT = /^(https?:\/\/)?((www|m)\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{11}/i;
async function viaGeminiVideo(link) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(100000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: PROMPT }] }, contents: [{ role: 'user', parts: [{ fileData: { fileUri: link } }, { text: 'لخص هاد الفيديو بالدارجة المغربية حسب الشكل المطلوب.' }] }], generationConfig: { temperature: 0.3, maxOutputTokens: 1500 } }),
  });
  if (!r.ok) { const b = await r.text().catch(() => ''); throw Object.assign(new Error('GeminiVideo ' + r.status + ' ' + b.slice(0, 200)), { status: r.status }); }
  const j = await r.json();
  const out = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).map((p) => p.text || '').join('');
  if (!out) throw new Error('GeminiVideo empty ' + JSON.stringify(j).slice(0, 200));
  return out.trim();
}

async function summarize({ text, url }) {
  if (url && YT.test(url.trim())) {
    if (!process.env.GEMINI_API_KEY) throw Object.assign(new Error('noyt'), { user: 'تلخيص يوتيوب مازال ما خدامش. لصق النص ولا رابط مقال.' });
    try { return { summary: await viaGeminiVideo(url.trim()), truncated: false, engine: 'gemini-video' }; }
    catch (e) { console.error('gemini video fail:', e.message); throw Object.assign(new Error('yt'), { user: 'ما قدرناش نلخصو هاد الفيديو (يمكن خاص ولا طويل بزاف). لصق النص ديالو.' }); }
  }
  let src = '';
  if (url) src = await fetchArticle(url);
  else src = String(text || '');
  src = src.replace(/\r/g, '').trim();
  if (src.length < 40) throw Object.assign(new Error('short'), { user: 'النص قصير بزاف. لصق نص كثر.' });
  const cut = src.length > MAX_CHARS;
  src = src.slice(0, MAX_CHARS);
  let out, engine = 'groq';
  if (process.env.GEMINI_API_KEY) { try { out = await viaGemini(src); engine = 'gemini'; } catch (e) { console.error('gemini fail:', e.message); } }
  if (!out) out = await viaGroq(src);
  return { summary: out, truncated: cut, engine };
}

module.exports = { summarize, htmlToText, isPrivateIp };
