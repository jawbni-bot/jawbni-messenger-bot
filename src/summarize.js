// تلخيص فيديوهات يوتيوب بالدارجة: كنجيبو الترجمة (الكابشن) بـ yt-dlp وكنلخصو بالموديلات المجانية اللي عندنا.
// بلا مفاتيح مدفوعة وبلا حساب.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('./config');

const YT = /^https?:\/\/((www|m)\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{11}([&?#/].*)?$/i;

const PROMPT = `نتا جاوبني، مساعد كيلخص الفيديوهات بالدارجة المغربية.
هاك ترجمة (كابشن) ديال فيديو يوتيوب. كتب الخلاصة بالدارجة المغربية بحروف عربية، بجمل بسيطة وواضحة.
الشكل ديال الجواب (نص عادي، بلا نجوم ولا رموز ماركداون):
العنوان: سطر واحد.
الخلاصة: جوج لتلاتة د الجمل.
النقط المهمة: من 4 حتى 8 نقط، كل نقطة تبدا بـ "- ".
قواعد: ما تزيدش معلومات ماكايناش فالنص. الأرقام والأسماء كيبقاو كيف هوما. ما تذكرش حتى شي موديل ولا شركة ديال الذكاء الاصطناعي. ما تبدا بحتى جملة تمهيدية.`;

const MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'qwen/qwen3.8-27b'];

function isYoutube(u) { return YT.test(String(u || '').trim()); }

function run(args, timeoutMs) {
  return new Promise((resolve, reject) => {
    let p;
    try { p = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return reject(e); }
    let out = '', err = '';
    const t = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) {} reject(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })); }, timeoutMs);
    p.stdout.on('data', (c) => { if (out.length < 200000) out += c.toString(); });
    p.stderr.on('data', (c) => { if (err.length < 4000) err += c.toString(); });
    p.on('error', (e) => { clearTimeout(t); reject(e); });
    p.on('close', (code) => { clearTimeout(t); resolve({ code, out, err }); });
  });
}

// كتحول ملف VTT لنص عادي بلا تكرار
function vttToText(raw) {
  const lines = String(raw || '').replace(/\r/g, '').split('\n');
  const out = [];
  for (const line of lines) {
    const l = line.trim();
    if (!l) continue;
    if (/^WEBVTT/i.test(l) || /^(Kind|Language|NOTE)\b/i.test(l)) continue;
    if (l.includes('-->')) continue;
    if (/^\d+$/.test(l)) continue;
    const clean = l.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
    if (!clean) continue;
    if (out.length && out[out.length - 1] === clean) continue;
    out.push(clean);
  }
  // الكابشن الأوتوماتيكي كيعاود نفس الجملة بزيادات، كانحيّدو التكرار المتقارب
  const dedup = [];
  for (const s of out) {
    if (dedup.length && (dedup[dedup.length - 1].endsWith(s) || s.endsWith(dedup[dedup.length - 1]))) {
      if (s.length > dedup[dedup.length - 1].length) dedup[dedup.length - 1] = s;
      continue;
    }
    dedup.push(s);
  }
  return dedup.join(' ').replace(/\s+/g, ' ').trim();
}

async function getCaptions(link) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jawbni-sub-'));
  const passes = [
    ['--write-subs', '--sub-langs', 'ar,en,fr'],
    ['--write-auto-subs', '--sub-langs', 'en,ar,fr'],
  ];
  let lastErr = '';
  try {
    for (const extra of passes) {
      const r = await run(['--skip-download', ...extra, '--sub-format', 'vtt', '--no-playlist', '--no-warnings', '-o', path.join(dir, 's.%(ext)s'), link], 70000);
      lastErr = r.err || lastErr;
      const files = fs.readdirSync(dir).filter((f) => /\.vtt$/i.test(f));
      if (!files.length) continue;
      const pick = files.find((f) => /\.ar\./i.test(f)) || files.find((f) => /\.en\./i.test(f)) || files.find((f) => /\.fr\./i.test(f)) || files[0];
      const text = vttToText(fs.readFileSync(path.join(dir, pick), 'utf8'));
      if (text.length >= 120) return text.slice(0, 9000);
    }
    const blocked = /confirm you|not a bot|sign in to confirm|HTTP Error 429|Too Many Requests|unable to extract|Sign in/i.test(lastErr);
    throw Object.assign(new Error(blocked ? 'blocked' : 'nocaps'), { code: blocked ? 'BLOCKED' : 'NOCAPS', detail: lastErr.slice(-300) });
  } finally {
    try { for (const f of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, f)); fs.rmdirSync(dir); } catch (e) {}
  }
}

async function summarizeText(text) {
  let last = null;
  for (const model of MODELS) {
    try {
      const res = await fetch(config.groqUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(60000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.groqKey}` },
        body: JSON.stringify({
          model,
          messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: 'النص:\n' + text }],
          temperature: 0.3, max_tokens: 900,
        }),
      });
      if (!res.ok) { last = Object.assign(new Error('groq ' + res.status), { status: res.status }); continue; }
      const j = await res.json();
      const out = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      const clean = out.trim().replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
      if (clean.length > 60) return clean;
      last = Object.assign(new Error('empty'), { status: 0 });
    } catch (e) { last = e; }
  }
  throw Object.assign(new Error('model fail'), { code: 'MODEL', detail: String(last && last.message).slice(0, 120) });
}

async function summarize({ url }) {
  const link = String(url || '').trim();
  if (!isYoutube(link)) throw Object.assign(new Error('notyt'), { user: 'لصق رابط فيديو ديال يوتيوب (youtube.com ولا youtu.be).' });
  if (!config.groqKey) throw Object.assign(new Error('nokey'), { user: 'الخدمة مازال ما واجداش.' });
  let text;
  try { text = await getCaptions(link); }
  catch (e) {
    if (e.code === 'BLOCKED') throw Object.assign(new Error('blocked'), { user: 'يوتيوب ما خلاناش نجيبو ترجمة هاد الفيديو دابا. عاود جرب من بعد شوية ولا جرب فيديو آخر.' });
    if (e.code === 'NOCAPS') throw Object.assign(new Error('nocaps'), { user: 'هاد الفيديو ما عندوش ترجمة (كابشن)، وما قدرناش نقراو الصوت. جرب فيديو فيه ترجمة.' });
    if (e.code === 'TIMEOUT') throw Object.assign(new Error('slow'), { user: 'الفيديو واخا علينا بزاف، عاود جرب فيديو أقصر.' });
    console.error('summarize captions:', e.message);
    throw Object.assign(new Error('fail'), { user: 'ما قدرناش نقراو ترجمة هاد الفيديو دابا. عاود جرب من بعد شوية.' });
  }
  try { return { summary: await summarizeText(text) }; }
  catch (e) {
    console.error('summarize model:', e.message, e.detail || '');
    throw Object.assign(new Error('model'), { user: 'الحصة المجانية مشغولة دابا، عاود جرب من بعد شوية.' });
  }
}

module.exports = { summarize, isYoutube };
