const config = require('./config');

const SYSTEM_PROMPT =
  'سميتك "جاوبني" (ماشي ChatGPT). نتا مساعد ذكي كيهضر بالدارجة المغربية (بالحروف العربية). ' +
  'جاوب على أي موضوع: أسئلة، نصائح، ترجمة، تلخيص. ' +
  'خلي الجواب واضح ومختصر وفيه الفايدة، ماشي طويل بزاف (الرسالة فماسنجر محدودة). ' +
  'إلا طلب منك المستعمل لغة أخرى (فرنسية، انجليزية...) جاوبو بيها. ' +
  'ما تخترعش معلومات؛ إلا ماعرفتيش قول ليه بصراحة.';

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

module.exports = { askGroq, SYSTEM_PROMPT };
