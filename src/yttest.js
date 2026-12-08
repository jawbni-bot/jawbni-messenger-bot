const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36';
async function f(url, opt = {}) {
  try { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(15000) }); const t = await r.text(); return { s: r.status, t }; } catch (e) { return { s: 0, t: String(e.message) }; }
}
async function one(id) {
  const out = { id };
  const w = await f(`https://www.youtube.com/watch?v=${id}&hl=en`, { headers: { 'user-agent': UA, 'accept-language': 'en' } });
  const m = w.t.match(/"captionTracks":(\[.*?\])/);
  out.watch = { status: w.s, len: w.t.length, bot: /confirm you.re not a bot|unusual traffic|consent\.youtube/i.test(w.t), tracks: m ? (JSON.parse(m[1]).map((x) => x.languageCode + (x.kind ? ':' + x.kind : ''))) : null };
  if (m) { const u = JSON.parse(m[1])[0].baseUrl; const c = await f(u, { headers: { 'user-agent': UA } }); out.watch.captionFetch = { s: c.s, len: c.t.length, sample: c.t.slice(0, 80) }; }
  const body = { context: { client: { clientName: 'ANDROID', clientVersion: '19.09.37', androidSdkVersion: 30, hl: 'en' } }, videoId: id };
  const p = await f('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip' }, body: JSON.stringify(body) });
  let pj = null; try { pj = JSON.parse(p.t); } catch {}
  const tr = pj && pj.captions && pj.captions.playerCaptionsTracklistRenderer && pj.captions.playerCaptionsTracklistRenderer.captionTracks;
  out.innertube = { status: p.s, playability: pj && pj.playabilityStatus && (pj.playabilityStatus.status + ' ' + (pj.playabilityStatus.reason || '')).slice(0, 120), tracks: tr ? tr.map((x) => x.languageCode + (x.kind ? ':' + x.kind : '')) : null };
  if (tr && tr[0]) { const c = await f(tr[0].baseUrl, { headers: { 'user-agent': UA } }); out.innertube.captionFetch = { s: c.s, len: c.t.length, sample: c.t.slice(0, 80) }; }
  const t = await f(`https://www.youtube.com/api/timedtext?v=${id}&lang=en&fmt=json3`, { headers: { 'user-agent': UA } });
  out.timedtext = { s: t.s, len: t.t.length, sample: t.t.slice(0, 60) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yt-'));
  out.ytdlp = await new Promise((res) => {
    const ch = spawn('yt-dlp', ['--skip-download', '--write-subs', '--write-auto-subs', '--sub-langs', 'ar.*,fr.*,en.*', '--sub-format', 'vtt', '-o', path.join(dir, '%(id)s'), `https://www.youtube.com/watch?v=${id}`], { stdio: ['ignore', 'pipe', 'pipe'] });
    let e = ''; ch.stderr.on('data', (d) => { e += d; });
    const to = setTimeout(() => ch.kill('SIGKILL'), 40000);
    ch.on('close', (code) => { clearTimeout(to); res({ code, files: fs.readdirSync(dir), err: e.split('\n').filter((l) => /ERROR|WARNING/.test(l)).join(' | ').slice(0, 300) }); });
  });
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  return out;
}
module.exports = async () => { const r = []; for (const id of ['dQw4w9WgXcQ', 'jNQXAC9IJRY', 'kJQP7kiw5Fk']) r.push(await one(id)); return r; };
