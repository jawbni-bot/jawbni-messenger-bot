// تجربة instances ديال cobalt (مؤقتة): كتشوف شكون كيحمل يوتيوب من Render
const UA = 'jawbni/1.0 (+https://jawbni-messenger-bot.onrender.com)';
async function tfetch(url, opts = {}, ms = 12000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ac.signal, headers: { 'user-agent': UA, ...(opts.headers || {}) } }); } finally { clearTimeout(t); }
}
async function listInstances() {
  const r = await tfetch('https://instances.cobalt.best/instances.json');
  const j = await r.json();
  return j.filter((i) => i.online && i.services && i.services.youtube === true && i.info && i.info.auth === false)
    .sort((a, b) => (b.score || 0) - (a.score || 0));
}
async function ask(inst, url, mode) {
  const base = `${inst.protocol || 'https'}://${inst.api}/`;
  const body = mode === 'audio' ? { url, downloadMode: 'audio', audioFormat: 'mp3' } : { url, videoQuality: '360', downloadMode: 'auto' };
  const t0 = Date.now();
  try {
    const r = await tfetch(base, { method: 'POST', headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const txt = await r.text(); let j = {}; try { j = JSON.parse(txt); } catch (e) {}
    const out = { api: inst.api, mode, http: r.status, status: j.status, err: j.error && j.error.code, ms: Date.now() - t0 };
    if (!j.status) out.raw = txt.slice(0, 120);
    if (j.url && /^(tunnel|redirect|stream)$/.test(j.status)) {
      try {
        const d = await tfetch(j.url, { headers: { range: 'bytes=0-65535' } }, 15000);
        const buf = Buffer.from(await d.arrayBuffer());
        out.dl = { http: d.status, type: d.headers.get('content-type'), bytes: buf.length, head: buf.slice(0, 12).toString('hex') };
      } catch (e) { out.dl = { err: String(e.message).slice(0, 80) }; }
    }
    return out;
  } catch (e) { return { api: inst.api, mode, err: String(e.message).slice(0, 80), ms: Date.now() - t0 }; }
}
async function probe(url) {
  const all = await listInstances();
  const top = all.slice(0, 12);
  const res = await Promise.all(top.flatMap((i) => [ask(i, url, 'video'), ask(i, url, 'audio')]));
  return { listed: all.length, tested: top.map((i) => ({ api: i.api, score: i.score, ver: i.version })), res };
}
module.exports = { probe, ask, listInstances };
