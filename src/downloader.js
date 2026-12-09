const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('./config');

const QUALITIES = ['best', '720', '480', '360', 'mp3'];

function formatArgs(quality, max) {
  if (quality === 'mp3') return ['-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '5'];
  const h = QUALITIES.includes(quality) && quality !== 'best' ? `[height<=${quality}]` : '';
  return [
    '-f', `best${h}[ext=mp4][filesize<${max}]/best${h}[filesize<${max}]/best${h}[ext=mp4]/best${h}/worst`,
    '--merge-output-format', 'mp4',
  ];
}

// كيحمل الفيديو (ولا الصوت MP3) بـ yt-dlp وكيرجع { file, dir, size, title }. خاص الطالب يمسح dir من بعد.
// opts: { quality: 'best'|'720'|'480'|'360'|'mp3', onProgress(percent), onTitle(title) }
function download(url, opts = {}) {
  const quality = QUALITIES.includes(opts.quality) ? opts.quality : 'best';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jawbni-'));
  const out = path.join(dir, 'video.%(ext)s');
  const capMB = Number(opts.maxMB) > 0 ? Number(opts.maxMB) : config.maxVideoMB;
  const max = `${capMB}M`;
  const args = [
    '--ignore-config', '--no-playlist', '--no-warnings', '--restrict-filenames',
    '--max-filesize', max, '--socket-timeout', '10', '--retries', '1', '--extractor-retries', '0',
    '--newline', '--no-simulate', '--progress',
    '--progress-template', 'download:PRG %(progress.downloaded_bytes)s %(progress.total_bytes)s %(progress.total_bytes_estimate)s',
    '--print', 'before_dl:TTL %(title)s',
    ...formatArgs(quality, max),
    '-o', out, '--', url,
  ];
  return new Promise((resolve, reject) => {
    const child = spawn(config.ytdlp, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', title = '', buf = '';
    if (opts.onChild) opts.onChild(child);
    let slow = false;
    const timer = setTimeout(() => child.kill('SIGKILL'), config.dlTimeoutMs);
    const quick = setTimeout(() => { if (!title) { slow = true; child.kill('SIGKILL'); } }, Number(process.env.DL_QUICK_MS) || 15000);
    child.stdout.on('data', (d) => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (line.startsWith('TTL ')) { title = line.slice(4).trim(); if (opts.onTitle) opts.onTitle(title); }
        else if (line.startsWith('PRG ') && opts.onProgress) {
          const [, dl, tot, est] = line.split(/\s+/);
          const total = Number(tot) || Number(est);
          if (total > 0 && Number(dl) >= 0) opts.onProgress(Math.min(99, Math.round((Number(dl) / total) * 100)));
        }
      }
    });
    child.stderr.on('data', (d) => { err = (err + d.toString()).slice(-2000); });
    child.on('error', (e) => { clearTimeout(timer); clearTimeout(quick); cleanup(dir); const x = new Error(e.message); x.code = 'FAILED'; reject(x); });
    child.on('close', (code) => {
      clearTimeout(timer); clearTimeout(quick);
      const files = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((f) => !/\.(part|ytdl)$/.test(f));
      if (code !== 0 || !files.length) {
        cleanup(dir);
        const e = new Error((err || 'yt-dlp فشل').slice(0, 300));
        e.code = slow ? 'SLOW' : /larger than max-filesize|File is larger/i.test(err) ? 'TOO_BIG' : 'FAILED';
        return reject(e);
      }
      const file = path.join(dir, files[0]);
      const size = fs.statSync(file).size;
      if (size > capMB * 1024 * 1024) {
        cleanup(dir);
        const e = new Error('الفيديو كبير بزاف'); e.code = 'TOO_BIG'; return reject(e);
      }
      resolve({ file, dir, size, title, ext: path.extname(file).slice(1).toLowerCase() });
    });
  });
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
}

module.exports = { download, cleanup, QUALITIES };
