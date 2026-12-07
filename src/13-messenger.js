const fs = require('fs');
const config = require('./config');

// كل الإرسال كيمشي غير لـ PSID ديال اللي كتب للصفحة (جواب فنفس المحادثة)
async function callSend(body, fetchImpl = fetch) {
  const res = await fetchImpl(`${config.graphUrl}/me/messages?access_token=${encodeURIComponent(config.pageToken)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Send API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

function chunk(text, size = 1900) {
  const parts = [];
  let rest = text;
  while (rest.length > size) {
    let cut = rest.lastIndexOf('\n', size);
    if (cut < size / 2) cut = rest.lastIndexOf(' ', size);
    if (cut < size / 2) cut = size;
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}

async function sendText(psid, text, fetchImpl) {
  for (const part of chunk(text)) {
    await callSend({ recipient: { id: psid }, messaging_type: 'RESPONSE', message: { text: part } }, fetchImpl);
  }
}

async function sendAction(psid, action, fetchImpl) {
  try { await callSend({ recipient: { id: psid }, sender_action: action }, fetchImpl); } catch {}
}

async function sendVideo(psid, filePath, fetchImpl = fetch) {
  const form = new FormData();
  form.append('recipient', JSON.stringify({ id: psid }));
  form.append('messaging_type', 'RESPONSE');
  form.append('message', JSON.stringify({ attachment: { type: 'video', payload: { is_reusable: false } } }));
  form.append('filedata', new Blob([fs.readFileSync(filePath)], { type: 'video/mp4' }), 'video.mp4');
  const res = await fetchImpl(`${config.graphUrl}/me/messages?access_token=${encodeURIComponent(config.pageToken)}`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) throw new Error(`Send video ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

module.exports = { sendText, sendAction, sendVideo, chunk };
