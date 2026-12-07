const test = require('node:test');
const assert = require('node:assert');
const { route } = require('../src/router');
const { handleMessage } = require('../src/bot');
const { processBody } = require('../src/server');
const { chunk } = require('../src/messenger');

test('router', () => {
  assert.equal(route('/مساعدة').type, 'help');
  assert.equal(route('/تحميل https://vm.tiktok.com/abc/').type, 'download');
  assert.equal(route('/تحميل').type, 'no_link');
  assert.equal(route('/تحميل https://evil.com/x').type, 'bad_link');
  assert.equal(route('https://youtu.be/xyz').type, 'download');
  assert.equal(route('https://evil.com/youtube.com').type, 'chat');
  assert.equal(route('شنو هو الذكاء الاصطناعي؟').type, 'chat');
});

function mk() {
  const sent = [];
  return {
    sent,
    msg: {
      sendText: async (p, t) => sent.push(['text', p, t]),
      sendAction: async () => {},
      sendVideo: async (p, f) => sent.push(['video', p, f]),
    },
  };
}

test('chat goes to groq and replies to same psid', async () => {
  const m = mk();
  const r = await handleMessage('u1', 'سلام', { msg: m.msg, ask: async () => 'وعليكم السلام', limit: 100 });
  assert.equal(r, 'chat');
  assert.deepEqual(m.sent, [['text', 'u1', 'وعليكم السلام']]);
});

test('download sends video then cleans', async () => {
  const m = mk(); let cleaned = false;
  const r = await handleMessage('u2', '/تحميل https://www.instagram.com/reel/x/', {
    msg: m.msg, limit: 100,
    dl: { download: async () => ({ file: '/tmp/v.mp4', dir: '/tmp/d' }), cleanup: () => { cleaned = true; } },
  });
  assert.equal(r, 'downloaded');
  assert.ok(cleaned);
  assert.equal(m.sent.at(-1)[0], 'video');
});

test('rate limit', async () => {
  const m = mk();
  let last;
  for (let i = 0; i < 4; i++) last = await handleMessage('spam', 'hi', { msg: m.msg, ask: async () => 'x', limit: 3 });
  assert.equal(last, 'rate_limited');
});

test('webhook ignores echo and non-text', async () => {
  const calls = [];
  const n = await processBody({ object: 'page', entry: [{ messaging: [
    { sender: { id: '1' }, message: { text: 'a' } },
    { sender: { id: '2' }, message: { text: 'b', is_echo: true } },
    { sender: { id: '3' }, message: { attachments: [] } },
  ] }] }, async (p, t) => { calls.push([p, t]); });
  assert.equal(n, 1);
  assert.deepEqual(calls, [['1', 'a']]);
});

test('chunk', () => { assert.ok(chunk('a '.repeat(2000)).every((c) => c.length <= 1900)); });
