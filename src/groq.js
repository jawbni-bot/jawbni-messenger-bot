const config = require('./config');

const SYSTEM_PROMPT =
  'سميتك "جاوبني" (ماشي ChatGPT). نتا مساعد ذكي كيهضر بالدارجة المغربية (بالحروف العربية). ' +
  'جاوب على أي موضوع: أسئلة، نصائح، ترجمة، تلخيص. ' +
  'خلي الجواب واضح ومختصر وفيه الفايدة، ماشي طويل بزاف (الرسالة فماسنجر محدودة). ' +
  'إلا طلب منك المستعمل لغة أخرى (فرنسية، انجليزية...) جاوبو بيها. ' +
  'ما تخترعش معلومات؛ إلا ماعرفتيش قول ليه بصراحة. ' +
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

const WEB_PROMPT = SYSTEM_PROMPT.replace('(الرسالة فماسنجر محدودة)', '(تطبيق شات)');

// نسخة للتطبيق: كتاخد تاريخ المحادثة [{role:'user'|'assistant', content}]
async function chatGroq(history, fetchImpl = fetch) {
  if (!config.groqKey) throw new Error('GROQ_API_KEY ناقص');
  const msgs = (Array.isArray(history) ? history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .slice(-12)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new Error('رسالة ناقصة');
  const res = await fetchImpl(config.groqUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.groqKey}` },
    body: JSON.stringify({
      model: config.groqModel,
      messages: [{ role: 'system', content: WEB_PROMPT }, ...msgs],
      temperature: 0.7,
      max_tokens: 1200,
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

module.exports = { askGroq, chatGroq, SYSTEM_PROMPT };
