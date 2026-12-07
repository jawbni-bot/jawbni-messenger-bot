const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const config = require('./config');

// كيحمل الفيديو بـ yt-dlp وكيرجع { file, dir }. خاص الطالب يمسح dir من بعد.
function download(url) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jawbni-'));
  const out = path.join(dir, 'video.%(ext)s');
  const max = `${config.maxVideoMB}M`;
  const args = [
    '--ignore-config',
    '--no-playlist',
    '--no-warnings',
    '--restrict-filenames',
    '--max-filesize', max,
    '--socket-timeout', '20',
    '-f', `best[ext=mp4][filesize<${max}]/best[filesize<${max}]/best[ext=mp4]/best`,
    '--merge-output-format', 'mp4',
    '-o', out,
    '--',
    url,
  ];
  return new Promise((resolve, reject) => {
    execFile(config.ytdlp, args, { timeout: config.dlTimeoutMs, maxBuffer: 1024 * 1024 * 5 }, (err, _so, stderr) => {
      const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
      if (err || !files.length) {
        cleanup(dir);
        const e = new Error((stderr || (err && err.message) || 'yt-dlp فشل').toString().slice(0, 300));
        e.code = /larger than max-filesize|File is larger/i.test(String(stderr)) ? 'TOO_BIG' : 'FAILED';
        return reject(e);
      }
      const file = path.join(dir, files[0]);
      const size = fs.statSync(file).size;
      if (size > config.maxVideoMB * 1024 * 1024) {
        cleanup(dir);
        const e = new Error('الفيديو كبير بزاف');
        e.code = 'TOO_BIG';
        return reject(e);
      }
      resolve({ file, dir, size });
    });
  });
}

function cleanup(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
}

module.exports = { download, cleanup };
