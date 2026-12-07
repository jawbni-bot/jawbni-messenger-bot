const d = require('../src/downloader');
d.download(process.argv[2]).then(r => { console.log('yt-dlp OK:', r.file, r.size, 'bytes'); d.cleanup(r.dir); }).catch(e => { console.log('FAIL', e.message); process.exit(1); });
