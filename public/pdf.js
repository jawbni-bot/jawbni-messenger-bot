(function () {
'use strict';
var $ = function (id) { return document.getElementById(id); };
var TOOLS = {
  merge: { t: 'دمج PDF', d: 'اختار بزاف د ملفات PDF، رتبهم، وغادي نجمعوهم فملف واحد.', multi: true, accept: 'application/pdf', hint: 'من 2 حتى 15 ملف PDF', min: 2, max: 15, btn: 'دمج' },
  split: { t: 'تقسيم PDF', d: 'اختار ملف PDF وكتب الصفحات اللي بغيتي، بحال 1-3,5', multi: false, accept: 'application/pdf', hint: 'ملف PDF واحد', min: 1, btn: 'تقسيم' },
  compress: { t: 'تصغير PDF', d: 'كنصغرو الحجم بتحويل كل صفحة لصورة مضغوطة. النص فالملف النهائي ما غاديش يتحدد ولا يتنسخ.', multi: false, accept: 'application/pdf', hint: 'ملف PDF واحد', min: 1, btn: 'صغر' },
  img: { t: 'صور لـ PDF', d: 'اختار الصور (JPG, PNG, WebP...)، رتبهم، وكنديرو ليك PDF بصفحة لكل صورة.', multi: true, accept: 'image/*', hint: 'صور', min: 1, btn: 'حول لـ PDF' },
  word: { t: 'PDF لـ Word', d: 'كنخرجو النص من الـ PDF وكنديروه ملف Word (docx). كيطلع غير النص: بلا تصاور، جداول ولا تنسيق. الـ PDF اللي هو غير صور سكانير ما كيخدمش (ما فيه حتى نص).', multi: false, accept: 'application/pdf', hint: 'ملف PDF واحد فيه نص', min: 1, btn: 'حول لـ Word' }
};
var tool = null, files = [], busy = false, resUrl = null;
var LIBS = ['PDFLib', 'pdfjsLib', 'JSZip'];

function fmt(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function msg(t, info) { var m = $('msg'); m.textContent = t || ''; m.hidden = !t; m.className = 'msg' + (info ? ' info' : ''); }
function progress(p, t) { $('prog').hidden = p == null; if (p != null) { $('bar').style.width = Math.round(p * 100) + '%'; $('prog-t').textContent = t || ''; } }
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
function ready() {
  for (var i = 0; i < LIBS.length; i++) if (!window[LIBS[i]]) { msg('الأدوات ما تحملاتش مزيان. تأكد من الإنترنت وعاود حمل الصفحة.'); return false; }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
  return true;
}
function readBuf(f) { return new Promise(function (res, rej) { try { if (f && f.arrayBuffer) { f.arrayBuffer().then(res, rej); return; } var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(fr.error || new Error('read')); }; fr.readAsArrayBuffer(f); } catch (e) { rej(e); } }); }
function bytes(f) { return readBuf(f).then(function (b) { return new Uint8Array(b); }); }
function showResult(blob, name, title, sub) {
  if (resUrl) URL.revokeObjectURL(resUrl);
  resUrl = URL.createObjectURL(blob);
  var r = $('res'); r.innerHTML = ''; r.hidden = false;
  var b = document.createElement('b'); b.textContent = title;
  var s = document.createElement('small'); s.textContent = sub || '';
  var a = document.createElement('a'); a.href = resUrl; a.download = name; a.textContent = 'تحميل ' + name; a.style.direction = 'ltr';
  r.appendChild(b); r.appendChild(s); r.appendChild(a);
  r.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function stem(f) { return (f.name || 'file').replace(/\.[^.]+$/, ''); }
function friendly(e) {
  var m = String(e && e.message || e);
  if (/encrypt|password/i.test(m)) return 'هاد الـ PDF محمي بكلمة سر. حيد الحماية وعاود.';
  if (/Invalid PDF|No PDF header|bad XRef|Failed to parse/i.test(m)) return 'هاد الملف ماشي PDF صحيح ولا خاسر.';
  return 'وقع مشكل: ' + m.slice(0, 120);
}

// ---------- list UI ----------
function renderList() {
  var ul = $('list'); ul.innerHTML = '';
  files.forEach(function (f, i) {
    var li = document.createElement('li');
    if (tool.accept === 'image/*') {
      try {
        if (!f._u) f._u = URL.createObjectURL(f);
        var th = document.createElement('img'); th.className = 'th'; th.alt = f.name; th.src = f._u; li.className = 'has-th'; li.appendChild(th);
      } catch (e) {}
    }
    var nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = f.name;
    var sz = document.createElement('span'); sz.className = 'sz'; sz.textContent = fmt(f.size);
    li.appendChild(nm); li.appendChild(sz);
    function btn(path, label, fn, dis) {
      var b = document.createElement('button'); b.setAttribute('aria-label', label); b.disabled = !!dis;
      b.innerHTML = '<svg class="ic" viewBox="0 0 24 24"><path d="' + path + '"/></svg>'; b.onclick = fn; li.appendChild(b);
    }
    if (tool.multi) {
      btn('m6 15 6-6 6 6', 'فوق', function () { var t = files[i]; files[i] = files[i - 1]; files[i - 1] = t; renderList(); }, i === 0);
      btn('m6 9 6 6 6-6', 'تحت', function () { var t = files[i]; files[i] = files[i + 1]; files[i + 1] = t; renderList(); }, i === files.length - 1);
    }
    btn('M6 6l12 12M18 6 6 18', 'حيد', function () { try { if (f._u) URL.revokeObjectURL(f._u); } catch (e) {} files.splice(i, 1); renderList(); });
    ul.appendChild(li);
  });
  $('run').disabled = busy || files.length < tool.min;
  $('drop-t').textContent = files.length && !tool.multi ? 'بدل الملف' : (tool.multi && files.length ? 'زيد ملفات' : 'اختار ' + (tool.multi ? 'الملفات' : 'الملف'));
}
function addFiles(list) {
  msg(''); $('res').hidden = true;
  var arr = Array.prototype.slice.call(list);
  var ok = arr.filter(function (f) { return tool.accept === 'image/*' ? /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name) : (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)); });
  if (ok.length < arr.length) msg('تحيدو الملفات اللي ماشي من النوع المطلوب.', true);
  files = tool.multi ? files.concat(ok) : ok.slice(0, 1);
  if (tool.max && files.length > tool.max) { files = files.slice(0, tool.max); msg('الحد الأقصى ' + tool.max + ' ملف. تحيدو الزايدين.', true); }
  var total = files.reduce(function (s, f) { return s + f.size; }, 0);
  if (total > 150 * 1048576) { msg('الملفات كبار بزاف (أكثر من 150 MB). التلفون ممكن يوقف. جرب بملفات أصغر.', true); }
  renderList();
}
function radio(name, items, def) {
  var h = '';
  items.forEach(function (it, i) { h += '<label><input type="radio" name="' + name + '" value="' + it[0] + '"' + ((def ? def === it[0] : i === 0) ? ' checked' : '') + '>' + it[1] + '</label>'; });
  return h;
}
function val(name) { var e = document.querySelector('input[name="' + name + '"]:checked'); return e ? e.value : null; }
function setOpts() {
  var h = '';
  if (tool === TOOLS.split) {
    h = '<div class="opt"><div class="h">الصفحات اللي بغيتي</div><input type="text" id="ranges" placeholder="1-3,5,8-10" inputmode="text" dir="ltr"></div>' +
      '<div class="opt">' + radio('smode', [['one', 'ملف PDF واحد فيه هاد الصفحات'], ['each', 'كل صفحة فملف (كيتحملو فـ ZIP)']]) + '</div>';
  } else if (tool === TOOLS.compress) {
    h = '<div class="opt"><div class="h">الجودة</div>' + radio('q', [['low', 'أصغر حجم (جودة ناقصة)'], ['mid', 'متوسط (مزيان للأغلبية)'], ['high', 'جودة عالية']], 'mid') + '</div>';
  } else if (tool === TOOLS.img) {
    h = '<div class="opt"><div class="h">حجم الصفحة</div>' + radio('psize', [['a4', 'A4 (الصورة كتدخل فالصفحة)'], ['fit', 'نفس حجم الصورة']]) + '</div>';
  }
  $('opts').innerHTML = h;
}

// ---------- tools ----------
function parseRanges(s, n) {
  var out = [];
  s.split(/[,،\s]+/).filter(Boolean).forEach(function (p) {
    var m = /^(\d+)(?:-(\d+))?$/.exec(p);
    if (!m) throw new Error('RANGE');
    var a = +m[1], b = m[2] ? +m[2] : a;
    if (a < 1 || b < a || b > n) throw new Error('RANGE');
    for (var i = a; i <= b; i++) out.push(i - 1);
  });
  if (!out.length) throw new Error('RANGE');
  return out;
}
async function doMerge() {
  var PL = PDFLib, out = await PL.PDFDocument.create();
  for (var i = 0; i < files.length; i++) {
    progress(i / files.length, 'كنقرا ' + (i + 1) + ' من ' + files.length); await tick();
    var d = await PL.PDFDocument.load(await bytes(files[i]));
    var pages = await out.copyPages(d, d.getPageIndices());
    pages.forEach(function (p) { out.addPage(p); });
  }
  progress(.95, 'كنسوفغارد...');
  var u8 = await out.save();
  showResult(new Blob([u8], { type: 'application/pdf' }), 'merged.pdf', 'تدمج الملف ✓', out.getPageCount() + ' صفحة، ' + fmt(u8.length));
}
async function doSplit() {
  var PL = PDFLib, src = await PL.PDFDocument.load(await bytes(files[0])), n = src.getPageCount();
  var raw = ($('ranges').value || '').trim();
  var idx;
  try { idx = raw ? parseRanges(raw, n) : src.getPageIndices(); } catch (e) { throw new Error('الصفحات ماشي مزيانين. الملف فيه ' + n + ' صفحة. مثال: 1-3,5'); }
  if (val('smode') === 'each') {
    var zip = new JSZip();
    for (var i = 0; i < idx.length; i++) {
      progress(i / idx.length, 'صفحة ' + (idx[i] + 1)); await tick();
      var o = await PL.PDFDocument.create(); var p = await o.copyPages(src, [idx[i]]); o.addPage(p[0]);
      zip.file(stem(files[0]) + '-' + (idx[i] + 1) + '.pdf', await o.save());
    }
    progress(.95, 'كنجمعو ZIP...');
    var z = await zip.generateAsync({ type: 'blob' });
    showResult(z, stem(files[0]) + '-pages.zip', 'تقسم الملف ✓', idx.length + ' ملف داخل ZIP');
  } else {
    progress(.5, 'كنخرجو الصفحات...'); await tick();
    var out = await PL.PDFDocument.create(); var cp = await out.copyPages(src, idx); cp.forEach(function (x) { out.addPage(x); });
    var u8 = await out.save();
    showResult(new Blob([u8], { type: 'application/pdf' }), stem(files[0]) + '-split.pdf', 'تخرجو الصفحات ✓', idx.length + ' من ' + n + ' صفحة، ' + fmt(u8.length));
  }
}
async function doCompress() {
  var q = { low: [1.0, 0.5], mid: [1.4, 0.68], high: [1.9, 0.82] }[val('q') || 'mid'];
  var pdf = await pdfjsLib.getDocument({ data: await bytes(files[0]) }).promise;
  var out = await PDFLib.PDFDocument.create();
  var c = document.createElement('canvas'), ctx = c.getContext('2d');
  for (var i = 1; i <= pdf.numPages; i++) {
    progress((i - 1) / pdf.numPages, 'صفحة ' + i + ' من ' + pdf.numPages); await tick();
    var page = await pdf.getPage(i), base = page.getViewport({ scale: 1 });
    var sc = q[0] * 1.3333; // 96dpi-ish * quality
    var maxSide = 2600; if (Math.max(base.width, base.height) * sc > maxSide) sc = maxSide / Math.max(base.width, base.height);
    var vp = page.getViewport({ scale: sc });
    c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    var blob = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', q[1]); });
    var img = await out.embedJpg(new Uint8Array(await readBuf(blob)));
    var np = out.addPage([base.width, base.height]); np.drawImage(img, { x: 0, y: 0, width: base.width, height: base.height });
    page.cleanup();
  }
  c.width = c.height = 0;
  progress(.97, 'كنسوفغارد...');
  var u8 = await out.save(), before = files[0].size;
  if (u8.length >= before) { msg('الملف ما تصغرش (هو أصلا خفيف ولا فيه غير نص). خليه كما هو أحسن.', true); $('res').hidden = true; return; }
  showResult(new Blob([u8], { type: 'application/pdf' }), stem(files[0]) + '-small.pdf', 'تصغر الملف ✓', fmt(before) + ' ← ' + fmt(u8.length) + ' (-' + Math.round((1 - u8.length / before) * 100) + '%)');
}
async function loadBitmap(f) {
  var bmp;
  try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) {
    bmp = await new Promise(function (ok, ko) { var im = new Image(), u = URL.createObjectURL(f); im.onload = function () { ok(im); }; im.onerror = function () { ko(new Error('الصورة ' + f.name + ' ما تقراتش')); }; im.src = u; });
  }
  return bmp;
}
async function doImg() {
  var out = await PDFLib.PDFDocument.create(), a4 = val('psize') !== 'fit';
  var c = document.createElement('canvas'), ctx = c.getContext('2d');
  for (var i = 0; i < files.length; i++) {
    progress(i / files.length, 'صورة ' + (i + 1) + ' من ' + files.length); await tick();
    var bmp = await loadBitmap(files[i]), w = bmp.width, h = bmp.height, k = Math.min(1, 2600 / Math.max(w, h));
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    var blob = await new Promise(function (r) { c.toBlob(r, 'image/jpeg', 0.9); });
    var img = await out.embedJpg(new Uint8Array(await readBuf(blob)));
    var pw, ph, dw, dh, dx, dy;
    if (a4) {
      var landscape = c.width > c.height; pw = landscape ? 841.89 : 595.28; ph = landscape ? 595.28 : 841.89;
      var m = 24, s = Math.min((pw - 2 * m) / c.width, (ph - 2 * m) / c.height); dw = c.width * s; dh = c.height * s; dx = (pw - dw) / 2; dy = (ph - dh) / 2;
    } else { pw = c.width * .75; ph = c.height * .75; dw = pw; dh = ph; dx = 0; dy = 0; }
    out.addPage([pw, ph]).drawImage(img, { x: dx, y: dy, width: dw, height: dh });
  }
  c.width = c.height = 0;
  progress(.97, 'كنسوفغارد...');
  var u8 = await out.save();
  showResult(new Blob([u8], { type: 'application/pdf' }), 'images.pdf', 'تصاوب الـ PDF ✓', files.length + ' صفحة، ' + fmt(u8.length));
}
function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''); }
async function doWord() {
  var pdf = await pdfjsLib.getDocument({ data: await bytes(files[0]) }).promise;
  var paras = [], chars = 0, RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  for (var i = 1; i <= pdf.numPages; i++) {
    progress((i - 1) / pdf.numPages, 'صفحة ' + i + ' من ' + pdf.numPages); await tick();
    var page = await pdf.getPage(i), tc = await page.getTextContent(), rows = [];
    tc.items.forEach(function (it) {
      if (!it.str && !it.hasEOL) return;
      var y = it.transform[5], x = it.transform[4], h = Math.abs(it.transform[3]) || 10, r = null;
      for (var j = rows.length - 1; j >= 0 && j >= rows.length - 6; j--) if (Math.abs(rows[j].y - y) < h * 0.5) { r = rows[j]; break; }
      if (!r) { r = { y: y, h: h, it: [] }; rows.push(r); }
      r.it.push({ x: x, w: it.width, s: it.str });
    });
    var lines = rows.map(function (r) {
      var rtl = r.it.some(function (t) { return RTL.test(t.s); });
      r.it.sort(function (a, b) { return rtl ? b.x - a.x : a.x - b.x; });
      var s = ''; r.it.forEach(function (t, k) { s += (k && s && !/\s$/.test(s) && !/^\s/.test(t.s) ? ' ' : '') + t.s; });
      return { y: r.y, h: r.h, s: s.replace(/\s+/g, ' ').trim() };
    }).filter(function (l) { return l.s; });
    lines.sort(function (a, b) { return b.y - a.y; });
    var cur = null, prev = null;
    lines.forEach(function (l) {
      if (prev && (prev.y - l.y) < prev.h * 1.9 && cur) cur.s += ' ' + l.s; else { cur = { s: l.s }; paras.push(cur); }
      prev = l;
    });
    paras.push({ brk: true });
    chars += lines.reduce(function (n, l) { return n + l.s.length; }, 0);
    page.cleanup();
  }
  if (chars < 5) throw new Error('NOTEXT');
  progress(.95, 'كنصاوبو ملف Word...');
  var body = '';
  paras.forEach(function (p, k) {
    if (p.brk) { if (k < paras.length - 1) body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; return; }
    var rtl = RTL.test(p.s);
    body += '<w:p><w:pPr>' + (rtl ? '<w:bidi/><w:jc w:val="left"/>' : '') + '</w:pPr><w:r><w:rPr>' + (rtl ? '<w:rtl/><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:szCs w:val="24"/>' : '') + '</w:rPr><w:t xml:space="preserve">' + esc(p.s) + '</w:t></w:r></w:p>';
  });
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  var zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>');
  var blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  showResult(blob, stem(files[0]) + '.docx', 'تحول لـ Word ✓', 'خرجنا ' + chars + ' حرف د النص. التصاور والجداول والتنسيق ما كيتنقلوش، وعاود قرا الفقرات بعيناك.');
}
var RUN = { merge: doMerge, split: doSplit, compress: doCompress, img: doImg, word: doWord };

// ---------- wiring ----------
function openTool(k) {
  tool = TOOLS[k]; tool.k = k; files = []; msg(''); progress(null); $('res').hidden = true;
  $('home').hidden = true; $('tool').hidden = false;
  $('t-title').textContent = tool.t; $('t-desc').textContent = tool.d; $('drop-s').textContent = tool.hint;
  var f = $('file'); f.multiple = tool.multi; f.accept = tool.accept; f.value = '';
  setOpts(); renderList(); history.replaceState(null, '', '#' + k); window.scrollTo(0, 0);
}
function home() { tool = null; $('tool').hidden = true; $('home').hidden = false; history.replaceState(null, '', location.pathname); }
Array.prototype.forEach.call(document.querySelectorAll('.card'), function (b) { b.onclick = function () { openTool(b.dataset.tool); }; });
$('home-btn').onclick = home;
$('file').onchange = function (e) { addFiles(e.target.files); e.target.value = ''; };
var drop = $('drop');
['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('over'); }); });
drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
$('run').onclick = async function () {
  if (busy || !tool || !ready()) return;
  busy = true; $('run').disabled = true; msg(''); $('res').hidden = true; progress(0, 'كنبداو...');
  try { await RUN[tool.k](); progress(1, 'سالا'); setTimeout(function () { progress(null); }, 600); }
  catch (e) {
    progress(null);
    if (e && e.message === 'NOTEXT') msg('ما لقينا حتى نص فهاد الـ PDF. غالبا هو سكانير (صور). هاد الأداة كتخدم غير مع PDF فيه نص حقيقي.');
    else if (e && e.message && /^[\u0600-\u06FF]/.test(e.message)) msg(e.message);
    else msg(friendly(e));
  }
  busy = false; renderList();
};
if (TOOLS[location.hash.slice(1)]) openTool(location.hash.slice(1));
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(function () {});
})();
