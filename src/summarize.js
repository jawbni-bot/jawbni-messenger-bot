// تلخيص فيديوهات يوتيوب بالدارجة المغربية: Gemini كيقرا الفيديو من عند Google (ماشي من السيرفر ديالنا)
const YT = /^https?:\/\/((www|m)\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{11}([&?#/].*)?$/i;

const PROMPT = `نتا جاوبني، مساعد كيلخص الفيديوهات بالدارجة المغربية.
شوف الفيديو وسمعو مزيان (ممكن يكون بأي لغة) وكتب الخلاصة بالدارجة المغربية بحروف عربية، بجمل بسيطة وواضحة.
الشكل ديال الجواب (نص عادي، بلا نجوم ولا رموز ماركداون):
العنوان: سطر واحد.
الخلاصة: جوج لتلاتة د الجمل.
النقط المهمة: من 4 حتى 8 نقط، كل نقطة تبدا بـ "- ".
قواعد: ما تزيدش معلومات ماكايناش فالفيديو. الأرقام والأسماء كيبقاو كيف هوما. ما تذكرش حتى شي موديل ولا شركة ديال الذكاء الاصطناعي. ما تبدا بحتى جملة تمهيدية.`;

const MODELS = () => [process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];

function isYoutube(u) { return YT.test(String(u || '').trim()); }

async function callGemini(model, link) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', signal: AbortSignal.timeout(110000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: PROMPT }] },
      contents: [{ role: 'user', parts: [{ fileData: { fileUri: link } }, { text: 'لخص هاد الفيديو بالدارجة المغربية حسب الشكل المطلوب.' }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 1200, mediaResolution: 'MEDIA_RESOLUTION_LOW' },
    }),
  });
  if (!r.ok) { const b = await r.text().catch(() => ''); throw Object.assign(new Error(`Gemini ${model} ${r.status} ${b.slice(0, 200)}`), { status: r.status }); }
  const j = await r.json();
  const out = j.candidates && j.candidates[0] && j.candidates[0].content && (j.candidates[0].content.parts || []).filter((p) => !p.thought).map((p) => p.text || '').join('');
  if (!out || !out.trim()) throw Object.assign(new Error('Gemini empty ' + JSON.stringify(j.promptFeedback || j.candidates && j.candidates[0] && j.candidates[0].finishReason || '').slice(0, 120)), { status: 0 });
  return out.trim().replace(/\*\*/g, '').replace(/^#+\s*/gm, '');
}

async function summarize({ url }) {
  const link = String(url || '').trim();
  if (!isYoutube(link)) throw Object.assign(new Error('notyt'), { user: 'لصق رابط فيديو ديال يوتيوب (youtube.com ولا youtu.be).' });
  if (!process.env.GEMINI_API_KEY) throw Object.assign(new Error('nokey'), { user: 'الخدمة مازال ما واجداش.' });
  let last;
  for (const m of MODELS()) {
    try { return { summary: await callGemini(m, link), engine: m }; }
    catch (e) { last = e; console.error('summarize fail:', e.message); if (e.status === 429) break; }
  }
  if (last && last.status === 429) throw Object.assign(new Error('rate'), { user: 'الحصة المجانية د اليوم ولات مشغولة. عاود جرب من بعد شوية.' });
  if (last && last.status === 403) throw Object.assign(new Error('forbidden'), { user: 'ما قدرناش نوصلو لهاد الفيديو (يمكن خاص، محدود بالعمر، ولا ممنوع). جرب فيديو آخر.' });
  if (last && last.status === 400) throw Object.assign(new Error('nocaps'), { user: 'ما قدرناش نلخصو هاد الفيديو حيت ما عندوش ترجمة (كابشن) ولا صوت نقدرو نقراوه. جرب فيديو عندو ترجمة.' });
  throw Object.assign(new Error('fail'), { user: 'ما قدرناش نلخصو هاد الفيديو دابا (يمكن خاص، ما عندوش ترجمة، ولا الخدمة مشغولة). جرب فيديو آخر ولا عاود من بعد.' });
}

module.exports = { summarize, isYoutube };
