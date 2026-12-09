const { route, HELP_TEXT } = require('./router');
const { askGroq } = require('./groq');
const downloader = require('./downloader');
const messenger = require('./messenger');

// ضد السبام: عدد محدود ديال الرسائل فالدقيقة لكل مستعمل
const hits = new Map();
function allowed(psid, limit) {
  const now = Date.now();
  const arr = (hits.get(psid) || []).filter((t) => now - t < 60000);
  if (arr.length >= limit) { hits.set(psid, arr); return false; }
  arr.push(now);
  hits.set(psid, arr);
  return true;
}

async function handleMessage(psid, text, deps = {}) {
  const d = { ask: askGroq, dl: downloader, msg: messenger, limit: require('./config').rateLimitPerMin, ...deps };
  if (!allowed(psid, d.limit)) {
    await d.msg.sendText(psid, 'شوية على جهدك 🙏 صبر دقيقة وعاود.');
    return 'rate_limited';
  }
  const r = route(text);
  switch (r.type) {
    case 'empty':
      return 'ignored';
    case 'help':
      await d.msg.sendText(psid, HELP_TEXT);
      return 'help';
    case 'no_link':
      await d.msg.sendText(psid, 'صيفط الرابط مع الأمر، مثلا:\n/تحميل https://www.tiktok.com/...');
      return 'no_link';
    case 'bad_link':
      await d.msg.sendText(psid, 'هاد الرابط ما مدعومش. كندعم غير تيك توك، يوتيوب، إنستغرام وفيسبوك.');
      return 'bad_link';
    case 'download': {
      await d.msg.sendAction(psid, 'typing_on');
      await d.msg.sendText(psid, 'تسنى شوية، كنحمل ليك الفيديو... ⏳');
      let res;
      try {
        res = await d.dl.download(r.url);
      } catch (e) {
        console.error('download failed:', e.message);
        await d.msg.sendText(psid, e.code === 'TOO_BIG'
          ? 'الفيديو كبير بزاف على ماسنجر (الحد 25 ميغا). جرب فيديو أقصر.'
          : 'ما قدرتش نحمل هاد الفيديو. تأكد أن الرابط عام (public) وعاود.');
        return 'download_failed';
      }
      try {
        await d.msg.sendVideo(psid, res.file);
        return 'downloaded';
      } catch (e) {
        console.error('send video failed:', e.message);
        await d.msg.sendText(psid, 'وقع مشكل فإرسال الفيديو. عاود من بعد.');
        return 'send_failed';
      } finally {
        d.dl.cleanup(res.dir);
      }
    }
    default: {
      await d.msg.sendAction(psid, 'typing_on');
      try {
        if (require('./news').isNewsRequest(r.text)) {
          const nr = await require('./news').newsAnswer(r.text);
          await d.msg.sendText(psid, nr);
          return 'news';
        }
        const answer = await d.ask(r.text);
        await d.msg.sendText(psid, answer);
        return 'chat';
      } catch (e) {
        console.error('groq failed:', e.message);
        await d.msg.sendText(psid, 'سمح ليا، وقع مشكل مؤقت. عاود من بعد شوية 🙏');
        return 'chat_failed';
      }
    }
  }
}

module.exports = { handleMessage };
