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

// فيديوهات مجانية قانونا: روابط مباشرة (mp4/webm...) وأرشيف الإنترنت (archive.org)
const DIRECT_VIDEO = /\.(mp4|webm|m4v|mov|ogv|mkv)$/i;

function isDirectVideo(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'http:' && x.protocol !== 'https:') return false;
    return DIRECT_VIDEO.test(x.pathname);
  } catch { return false; }
}

function isArchiveUrl(u) {
  try { return /(^|\.)archive\.org$/i.test(new URL(u).hostname); } catch { return false; }
}

module.exports = { extractUrl, isSupportedUrl, isDirectVideo, isArchiveUrl };
