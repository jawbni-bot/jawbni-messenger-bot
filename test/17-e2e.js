// تجربة كاملة محلية: سيرفر حقيقي + Groq/Graph مزيفين + yt-dlp حقيقي
const http = require('http');
const log = [];
const mock = http.createServer((req, res) => {
  const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
    const b = Buffer.concat(chunks);
    if (req.url.startsWith('/groq')) {
      res.setHeader('content-type','application/json');
      return res.end(JSON.stringify({ choices: [{ message: { content: 'مرحبا! أنا جاوبني.' } }] }));
    }
    const ct = req.headers['content-type'] || '';
    log.push(ct.startsWith('multipart') ? `VIDEO upload ${b.length} bytes` : 'SEND ' + b.toString());
    res.setHeader('content-type','application/json'); res.end('{"message_id":"m"}');
  });
}).listen(0, async () => {
  const p = mock.address().port;
  Object.assign(process.env, { VERIFY_TOKEN: 'tok', PAGE_ACCESS_TOKEN: 'pt', GROQ_API_KEY: 'k',
    GROQ_URL: `http://localhost:${p}/groq`, GRAPH_URL: `http://localhost:${p}/graph` });
  const { createServer } = require('../src/server');
  const { handleMessage } = require('../src/bot');
  const s = createServer(handleMessage).listen(0, async () => {
    const base = `http://localhost:${s.address().port}`;
    console.log('verify ok:', await (await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=tok&hub.challenge=123`)).text());
    console.log('verify bad:', (await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=1`)).status);
    const post = (text) => fetch(`${base}/webhook`, { method: 'POST', body: JSON.stringify({ object: 'page', entry: [{ messaging: [{ sender: { id: 'U1' }, message: { text } }] }] }) });
    await post('سلام'); await post('/مساعدة');
    await post('/تحميل ' + process.argv[2]);
    await new Promise(r => setTimeout(r, 6000));
    console.log(log.join('\n')); process.exit(0);
  });
});
