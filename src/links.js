// كيستخرج الروابط المدعومة من نص الرسالة
const SUPPORTED = [
  /(^|\.)tiktok\.com$/i,
  /(^|\.)youtube\.com$/i,
  /(^|\.)youtu\.be$/i,
  /(^|\.)instagram\.com$/i,
  /(^|\.)facebook\.com$/i,
  /(^|\.)fb\.watch$/i,
  /(^|\.)fb\.com$/i,
];

function extractUrl(text) {
  if (!text) return null;
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0] : null;
}

function isSupportedUrl(u) {
  try {
    const { hostname, protocol } = new URL(u);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    return SUPPORTED.some((r) => r.test(hostname));
  } catch {
    return false;
  }
}

module.exports = { extractUrl, isSupportedUrl };
