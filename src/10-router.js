const { extractUrl, isSupportedUrl } = require('./links');

const HELP_TEXT = [
  'مرحبا بيك فجاوبني 🤖',
  '',
  'هادو هما الأوامر:',
  '• /تحميل + رابط : كنحمل ليك الفيديو (تيك توك، يوتيوب، إنستغرام، فيسبوك)',
  '• غير صيفط ليا رابط فيديو بوحدو وغادي نحملو ليك',
  '• /مساعدة : كتبين هاد اللائحة',
  '• أي سؤال آخر (نصيحة، ترجمة، تلخيص...) كنجاوبك عليه بالدارجة',
].join('\n');

// كيرجع { type: 'help' | 'download' | 'bad_link' | 'no_link' | 'chat', ... }
function route(text) {
  const t = (text || '').trim();
  if (!t) return { type: 'empty' };
  if (/^\/(مساعدة|help|start)(?=\s|$)/i.test(t)) return { type: 'help' };
  const cmd = /^\/(تحميل|download|dl)(?=\s|$)/i.test(t);
  const url = extractUrl(t);
  if (cmd) {
    if (!url) return { type: 'no_link' };
    if (!isSupportedUrl(url)) return { type: 'bad_link' };
    return { type: 'download', url };
  }
  if (url && isSupportedUrl(url)) return { type: 'download', url };
  return { type: 'chat', text: t };
}

module.exports = { route, HELP_TEXT };
