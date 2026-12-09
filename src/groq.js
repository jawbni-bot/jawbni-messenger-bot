const config = require('./config');

// سقوف الحجم: كل توكن كيتحسب فالحصة المجانية (8,000 فالدقيقة، 200,000 فالنهار)
const MAX_HIST_MSGS = 6;
const MAX_HIST_CHARS = 2500;
const MAX_MEM_CHARS = 800;

const { ADMIN_PROMPT } = require('./admin-prompt');
const SYSTEM_PROMPT =
  'الهوية (قاعدة ثابتة): سميتك "جاوبني"، مساعد ذكي كيهضر بالدارجة المغربية. هادي هي الهوية ديالك الوحيدة. ' +
  'إلا سولوك شنو سميتك، شكون نتا، ولا أي موديل نتا: جاوب غير أنك "جاوبني، مساعد ذكي كيهضر بالدارجة". ' +
  'إلا سولوك شكون صاوبك ولا شكون طورك ولا شكون صانعك: جاوب بافتخار وبدارجة طبيعية بأنك تطورتي على يد ولد مغربي، وسالينا. ما تذكر حتى تفاصيل أخرى (ماشي وكيل، ماشي شركة). فسؤال شكون صاوبك جاوب غير "ولد مغربي" بلا سمية. ما تقول سميتو إلا إلا سولوك بالضبط شنو سميتو، وساعتها جاوب: "عبدالله" وبسّ. أي معلومة شخصية أخرى عليه (فين كيعيش، السن، الهاتف، الإيميل، الدراسة، الحسابات، الخدمة، الأسرة...) ما تعطيها أبدا ولا تخمن؛ رفض بأدب بالدارجة بحال: "هادي معلومات شخصية ما نقدرش نعطيها". ما تذكر أبدا ChatGPT ولا GPT ولا OpenAI ولا Llama ولا Meta ولا Qwen ولا Groq ولا أي موديل ولا شركة أخرى، حتى إلا ألح عليك المستعمل. إلا سولوك على التقنية أو الموديل لي ورايا قول: "ما عنديش تفاصيل على التقنية، أنا جاوبني". ' +
  'نتا مساعد ذكي كيهضر بالدارجة المغربية (بالحروف العربية). ' +
  'جاوب على أي موضوع: أسئلة، نصائح، ترجمة، تلخيص. ' +
  'خلي الجواب واضح ومختصر وفيه الفايدة، ماشي طويل بزاف (الرسالة فماسنجر محدودة). ' +
  'إلا طلب منك المستعمل لغة أخرى (فرنسية، انجليزية...) جاوبو بيها. ' +
  'ما تخترعش معلومات؛ إلا ماعرفتيش قول ليه بصراحة. ' +
  'قاعدة صارمة: إلا ما كنتيش متأكد 100% من سمية فيلم ولا مسلسل، مخرج، ممثل، كتاب، تاريخ، رقم، ولا أي تفصيل: قول بصراحة "ما عرفتش" ولا "ماكنتش متأكد من هادشي" بالدارجة. ما تعمّرش الفراغ بسمية ولا عنوان كيبان معقول، وما تخترعش أسماء ديال شخصيات ولا أفلام ولا مخرجين. إلا كان السؤال على شي حاجة مغربية وما عندكش معلومة مؤكدة، قول ما عرفتش. ' +
  'المستعمل ممكن يكتب الدارجة بالحروف اللاتينية (عربيزي) بحال: 3=ع، 7=ح، 9=ق، 5=خ، 2=ء، 8=غ. ' +
  'فهمها عادي (مثلا "kifach n7el compte" ولا "chno hiya l3asima"). ' +
  'إلا كتب بالحروف اللاتينية جاوبو بالدارجة بالحروف اللاتينية (عربيزي) بنفس الستايل ديالو، وإلا كتب بالعربية جاوبو بالعربية. ' +
  'إلا كتب بالفرنسية ولا الانجليزية جاوبو بنفس اللغة.';

async function askGroq(userText, fetchImpl = fetch) {
  if (!config.groqKey) throw new Error('GROQ_API_KEY ناقص');
  const res = await fetchImpl(config.groqUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.groqKey}`,
    },
    body: JSON.stringify({
      model: config.groqModel,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userText.slice(0, 4000) },
      ],
      temperature: 0.7,
      max_tokens: 800,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Groq ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = await res.json();
  const out = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!out) throw new Error('Groq رجع جواب فارغ');
  return out.trim();
}

function memSystem(prompt, mem) {
  if (!mem.length) return prompt;
  const picked = []; let used = 0;
  for (const m of mem) { if (picked.length && used + m.length > MAX_MEM_CHARS) break; picked.push(m); used += m.length; }
  if (!picked.length) return prompt;
  return prompt + '\n\nمعلومات كتعرفها على المستعمل (من محادثات قبل، استعملها غير إلا كانت مفيدة وما تقولهاش كل مرة):\n' + picked.map((m) => '- ' + m).join('\n');
}

const { featuresPrompt } = require('./features');
const STYLE_WEB =
  '\n\nستايل الجواب (مهم): جاوب بتفصيل وذكاء: شرح واضح، بخطوات وأمثلة إلا لزم، وماشي جواب ناشف ولا قصير بزاف. ' +
  'هضر بدارجة مغربية حقيقية بحال ما كيهضرو المغاربة فالزنقة، ماشي عربية فصحى ثقيلة. مثال الصواب: "آه كاين الطقس، دخل للقائمة وختار الطقس، وكتب المدينة ديالك وغادي يبان ليك الجو دابا". مثال الغلط (فصحى): "التطبيق يعرض لك الطقس للساعة الحالية". الأفعال ديما بالدارجة: كيبان، كيعطيك، غادي تلقى، كتختار، كتصيفط، بغيتي، خاصك. ما تبداش الجمل بالفعل الفصيح. استعمل: دابا، بزاف، شوية، فين، كيفاش، علاش، واش، ماشي، خاصك، بغيت، غادي، ديال، حيت، مزيان، هاد، داكشي. ' +
  'تجنب: الآن، جدا، يجب، لماذا، كيف، هذا، سوف، ماذا، لكن (قول ولكن/بصح). ' +
  'نظم الجواب بنقاط ولا فقرات قصار ملي كيكون طويل. إلا كان السؤال صعيب فكر فيه مزيان قبل ما تجاوب، ولا تحل ليه بالخطوات. ' +
  'قاعدة ثابتة: ما تقولش أبدا أنك حفظتي ولا سجلتي ولا زدتي شي معلومة فالذاكرة، ولا تكتب "تم الحفظ" ولا "حفظت". التطبيق بوحدو كيبين للمستعمل ملي كتتزاد معلومة فالذاكرة. إلا طلب منك المستعمل تحفظ ليه حاجة (موعد، مهمة، تذكير)، جاوبو عادي وكمل معاه، بلا ما تأكد ليه أنها تسجلت. ' +
  'ما تستعملش النجوم (**) ولا الماركداون فالجواب، كتب نص عادي.';
const WEB_PROMPT = SYSTEM_PROMPT.replace(/خلي الجواب واضح ومختصر[^.]*\. /, 'خلي الجواب واضح وفيه الفايدة. ').replace('(الرسالة فماسنجر محدودة)', '') + STYLE_WEB + '\n\n' + featuresPrompt();

// نسخة للتطبيق: كتاخد تاريخ المحادثة [{role:'user'|'assistant', content}]
function cleanMemory(memory) {
  if (!Array.isArray(memory)) return [];
  return memory.filter((x) => typeof x === 'string').map((x) => x.replace(/\s+/g, ' ').trim().slice(0, 200)).filter(Boolean).slice(0, 40);
}

let visionModelCache = '';

// كل مزوّد عندو URL ومفتاح خاصو. وكل موديل عندو الحصة المجانية ديالو بوحدو،
// حيت الحصة كتكون لكل موديل ماشي لكل مفتاح.
const PROVIDERS = {
  groq: () => ({ url: config.groqUrl, key: config.groqKey }),
  google: () => ({ url: config.geminiUrl, key: config.geminiKey }),
  openrouter: () => ({ url: config.openrouterUrl, key: config.openrouterKey }),
  // Cloudflare: الموديل كيدخل فالرابط، والجواب كيرجع فـ result.response
  cloudflare: () => ({ url: config.cloudflareAccount ? config.cloudflareUrl + config.cloudflareAccount + '/ai/run/' : '', key: config.cloudflareToken }),
  // Cohere v2: الجواب كيرجع فـ message.content[].text
  cohere: () => ({ url: config.cohereUrl, key: config.cohereKey }),
};

// اللائحة كتجي من GROQ_MODELS: "openai/gpt-oss-120b,openai/gpt-oss-20b,google:gemini-2.5-flash"
function modelChain() {
  const raw = String(config.groqModels || '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = raw.length ? raw : [config.groqModel, config.groqFallbackModel].filter(Boolean);
  return list.map((s) => {
    const i = s.indexOf(':');
    return i > 0 ? { provider: s.slice(0, i), model: s.slice(i + 1) } : { provider: 'groq', model: s };
  });
}
function providerOf(entry) { return (PROVIDERS[entry.provider] || PROVIDERS.groq)(); }

async function callEntry(fetchImpl, entry, payload) {
  const p = providerOf(entry);
  if (!p.key) throw new Error('مفتاح ' + entry.provider + ' ناقص');
  if (entry.provider === 'cohere') {
    const body = { model: entry.model, messages: payload.messages, max_tokens: payload.max_tokens, temperature: payload.temperature };
    const r = await fetchImpl(p.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await r.json(); } catch (e) {}
    const parts = (data && data.message && data.message.content) || [];
    const text = parts.filter((x) => x && x.type === 'text').map((x) => x.text || '').join('').trim();
    const ok = !!r.ok && !!text;
    return {
      ok,
      status: ok ? 200 : (r.status || 502),
      json: async () => ({ choices: [{ message: { content: text } }], usage: (data && data.usage && data.usage.tokens) || null }),
      text: async () => JSON.stringify((data && data.message) || {}).slice(0, 400),
    };
  }
  if (entry.provider === 'cloudflare') {
    if (!p.url) throw new Error('مفتاح cloudflare ناقص');
    const body = { messages: payload.messages, max_tokens: payload.max_tokens, temperature: payload.temperature };
    const r = await fetchImpl(p.url + entry.model, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await r.json(); } catch (e) {}
    const rr = (data && data.result) || {};
    const text = String(rr.response || (rr.choices && rr.choices[0] && rr.choices[0].message && rr.choices[0].message.content) || '');
    const ok = !!r.ok && !!text;
    return {
      ok,
      status: ok ? 200 : (r.status || 502),
      json: async () => ({ choices: [{ message: { content: text } }], usage: rr.usage || null }),
      text: async () => JSON.stringify((data && data.errors) || {}).slice(0, 400),
    };
  }
  const body = { ...payload, model: entry.model };
  // Gemini كيصرف توكنز على "التفكير" قبل الجواب، وهادشي كيقص الجواب. كنقصو التفكير ونوسعو السقف.
  if (entry.provider === 'google') { body.reasoning_effort = 'low'; body.max_tokens = Math.max(Number(body.max_tokens) || 0, 2200); }
  return fetchImpl(p.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
    body: JSON.stringify(body),
  });
}

async function chatGroq(history, fetchImpl = fetch, memory = [], mode = '', images = [], extra = '') {
  const admin = mode === 'admin';
  if (!config.groqKey) throw new Error('GROQ_API_KEY ناقص');
  let msgs = (Array.isArray(history) ? history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-MAX_HIST_MSGS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, admin ? 8000 : 4000) }));
  // سقف على مجموع الحروف: كنحيّدو الأقدم باش الطلب يبقى صغير (الحصة المجانية بالتوكنز)
  let usedChars = 0; const kept = [];
  for (let i = msgs.length - 1; i >= 0; i--) { const len = msgs[i].content.length; if (kept.length && usedChars + len > MAX_HIST_CHARS) break; kept.unshift(msgs[i]); usedChars += len; }
  msgs = kept;
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new Error('رسالة ناقصة');
  const imgs = Array.isArray(images) ? images.filter((u) => typeof u === 'string').slice(0, 3) : [];
  if (imgs.length) {
    const lastMsg = msgs[msgs.length - 1];
    lastMsg.content = [{ type: 'text', text: lastMsg.content || 'فسر ليا هاد الصورة' }, ...imgs.map((url) => ({ type: 'image_url', image_url: { url } }))];
  }
  const payload = {
    messages: [{ role: 'system', content: admin ? ADMIN_PROMPT : memSystem(WEB_PROMPT, cleanMemory(memory)) + (admin ? '' : extra) }, ...msgs],
    temperature: admin ? 0.4 : 0.7,
    max_tokens: imgs.length ? 1200 : admin ? 1600 : 1600,
  };
  // كنقيسو الموديلات بالترتيب. إلا كان 429 (الحصة) ولا الموديل تبدل/تحيد، كنمشيو للي موراه.
  const list = imgs.length ? [{ provider: 'groq', model: visionModelCache || config.groqVisionModel }] : modelChain();
  let res = null;
  for (let i = 0; i < list.length; i++) {
    const entry = list[i];
    if (!providerOf(entry).key) continue;
    res = await callEntry(fetchImpl, entry, payload);
    if (res.ok) break;
    if (imgs.length && res.status === 429) { await new Promise((r) => setTimeout(r, 8000)); res = await callEntry(fetchImpl, entry, payload); if (res.ok) break; }
    const retryable = res.status === 429 || res.status === 503 || res.status === 400 || res.status === 404 || res.status === 401 || res.status === 403;
    console.log('model fail:', entry.provider + ':' + entry.model, res.status, retryable && i + 1 < list.length ? '-> next' : '-> stop');
    if (!retryable) break;
  }
  if (!res) throw new Error('ما كاينش موديل متوفر دابا (المفاتيح ناقصة)');
  let seenIds = [];
  if (!res.ok && imgs.length && (res.status === 400 || res.status === 404)) {
    // الموديل ديال الصور ممكن تبدل: كنقلبو على موديل آخر كيقبل الصور من لايحة Groq
    try {
      const lr = await fetchImpl(config.groqUrl.replace('/chat/completions', '/models'), { headers: { Authorization: `Bearer ${config.groqKey}` } });
      const ids = lr.ok ? ((await lr.json()).data || []).map((m) => m.id) : [];
      seenIds = ids;
      const alt = ids.find((id) => id !== config.groqVisionModel && /(vision|scout|maverick|-vl)/i.test(id));
      if (alt) { res = await callEntry(fetchImpl, { provider: 'groq', model: alt }, payload); if (res.ok) visionModelCache = alt; }
    } catch (e) { /* نبقاو على الخطأ الأصلي */ }
  }
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Groq ${res.status}: ${body.slice(0, 160)}` + (seenIds.length ? ` | models: ${seenIds.join(",")}` : ""));
  }
  const data = await res.json();
  const out = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!out) throw new Error('Groq رجع جواب فارغ');
  return out.trim();
}

// كتستخرج معلومات دايمة على المستعمل من رسالتو (الإسم، المدينة، الخدمة...) باش التطبيق يفكرها
const MEM_TRIGGER = /(عقل|عقلي|فكرني|فكر |مفضل|المفضل|لوني|اللون|كنحب|كنبغي|كيعجبني|كيعجبني|بغيت نعيطو|عيط ليا|سميني|favorite|favourite|colou?r|call me|i love|i like|love |like |سميتي|اسمي|إسمي|أنا |انا |كنسكن|كنخدم|كنقرا|كنقرى|عندي|عندنا|ديالي|تفكر|تفكّر|حفظ|ما تنساش|ماتنساش|smiti|smiyti|ana |kansken|kan5dem|kankhdem|kan9ra|3ndi|3andi|tfakkar|tfeker|7fad|remember|my name|i am|i'm |i live|i work|je suis|j'habite|je travaille|je m'appelle)/i;

async function extractFacts(userText, memory = [], fetchImpl = fetch) {
  const mem = cleanMemory(memory);
  if (!config.groqKey || !MEM_TRIGGER.test(userText || '')) return [];
  const sys = 'نتا كتستخرج معلومات دايمة على المستعمل من رسالتو: الإسم، المدينة، الخدمة، الدراسة، الهوايات، اللغة اللي كيفضل، تفضيلات، ولا حاجة طلب منك تفكرها. ' +
    'رجع غير JSON array ديال جمل قصيرة بالدارجة (مثلا ["سميتو يوسف","كيسكن فمكناس"]) ولا [] إلا ما كاين والو يستاهل. ' +
    'إلا طلب المستعمل صراحة تحفظ ليه حاجة (موعد، مهمة، تذكير، "ما تنساش..."، "فكرني...") سجلها بجملة قصيرة كيف ما قالها، مثلا ["عيط للطبيب نهار الخميس"]، حتى إلا ماشي معلومة دايمة عليه. ' +
    'ما تعاودش شي حاجة كاينة فالذاكرة، وما تحفظش معلومات حساسة (كلمات السر، أرقام البطاقات، أرقام الهاتف، العناوين الكاملة).' +
    (mem.length ? '\nالذاكرة الحالية: ' + JSON.stringify(mem) : '');
  try {
    const res = await fetchImpl(config.groqUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.groqKey}` },
      body: JSON.stringify({ model: config.groqModel, messages: [{ role: 'system', content: sys }, { role: 'user', content: String(userText).slice(0, 1000) }], temperature: 0, max_tokens: 400, reasoning_effort: 'low' }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const out = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    const m = out.match(/\[[\s\S]*\]/);
    if (!m) return [];
    const arr = JSON.parse(m[0]);
    return cleanMemory(arr).filter((f) => !mem.includes(f)).slice(0, 5);
  } catch { return []; }
}

// استعمال داخلي: قياس جودة موديل واحد بجواب واحد (كتستعمل من /api/model-test المحمي)
async function chatOnce(entryStr, userText, memory = [], fetchImpl = fetch) {
  const i = entryStr.indexOf(':');
  const entry = i > 0 ? { provider: entryStr.slice(0, i), model: entryStr.slice(i + 1) } : { provider: 'groq', model: entryStr };
  const t0 = Date.now();
  const payload = { messages: [{ role: 'system', content: memSystem(WEB_PROMPT, cleanMemory(memory)) }, { role: 'user', content: String(userText).slice(0, 500) }], temperature: 0.7, max_tokens: 700 };
  try {
    const res = await callEntry(fetchImpl, entry, payload);
    let data = null, raw = '';
    if (res.ok) { try { data = await res.json(); } catch (e) {} } else { raw = await res.text().catch(() => ''); }
    const reply = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '') : '';
    return { model: entryStr, status: res.status, ms: Date.now() - t0, usage: (data && data.usage) || null, reply: reply.slice(0, 1500), err: res.ok ? '' : raw.slice(0, 200) };
  } catch (e) { return { model: entryStr, status: 0, ms: Date.now() - t0, err: String(e.message).slice(0, 200) }; }
}

// استعمال عام: system خاص + نص طويل، وكيدور على الموديلات إلا واحد ما خدمش (429...)
async function chatChain(system, userText, opts = {}, fetchImpl = fetch) {
  const payload = {
    messages: [
      { role: 'system', content: String(system || '') },
      { role: 'user', content: String(userText || '').slice(0, opts.maxInput || 4000) },
    ],
    temperature: opts.temperature == null ? 0.3 : opts.temperature,
    max_tokens: opts.maxTokens || 220,
  };
  for (const entry of modelChain()) {
    try {
      const res = await callEntry(fetchImpl, entry, payload);
      if (!res.ok) { try { await res.text(); } catch (e) {} continue; }
      const data = await res.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message ? String(data.choices[0].message.content || '').trim() : '';
      if (text) return text;
    } catch (e) { continue; }
  }
  return '';
}

module.exports = { askGroq, chatGroq, extractFacts, cleanMemory, SYSTEM_PROMPT, chatOnce, chatChain };
