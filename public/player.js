// المشغل: فيديو مباشر + قارئ قوائم M3U. ES5 فقط، بلا async/await وبلا optional chaining.
(function () {
  var v = document.getElementById('plp');
  var st = document.getElementById('pl-st');
  var ctx = document.getElementById('pl-ctx');
  var urlInp = document.getElementById('pl-url');
  var paste = document.getElementById('pl-paste');
  var fileInp = document.getElementById('pl-file');
  var list = document.getElementById('pl-list');
  var groupsBox = document.getElementById('pl-groups');
  var qInp = document.getElementById('pl-q');
  var countEl = document.getElementById('pl-count');
  var moreBtn = document.getElementById('pl-more');
  var KEY_LAST = 'jawbni-pl-last';
  var PAGE = 60;
  var MAXPARSE = 20000;

  var CH = [];
  var group = '';
  var shown = PAGE;

  function setSt(t) { if (st) st.textContent = t || ''; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function abs(base, u) {
    u = String(u || '').replace(/^\s+|\s+$/g, '');
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    try {
      if (/^\//.test(u)) {
        var m = /^(https?:\/\/[^\/]+)/i.exec(base || '');
        return m ? m[1] + u : u;
      }
      var i = String(base || '').lastIndexOf('/');
      return i > 0 ? String(base).slice(0, i + 1) + u : u;
    } catch (e) { return u; }
  }

  // ===== تشغيل رابط =====
  function play(url, name) {
    var u = String(url || '').replace(/^\s+|\s+$/g, '');
    if (!u) { setSt('حط رابط الأول.'); return; }
    if (!/^https?:\/\//i.test(u)) { setSt('الرابط خاصو يبدا بـ http ولا https.'); return; }
    setSt('كنحمل...');
    if (name && ctx) { ctx.textContent = name; ctx.hidden = false; } else if (ctx) { ctx.hidden = true; }
    try { v.pause(); } catch (e) {}
    v.setAttribute('src', u);
    try { v.load(); v.play(); } catch (e) {}
  }

  // ===== قارئ M3U =====
  function parse(text, baseUrl) {
    var out = [];
    var lines = String(text || '').split(/\r?\n/);
    var cur = null;
    for (var i = 0; i < lines.length && out.length < MAXPARSE; i++) {
      var l = lines[i].replace(/^\s+|\s+$/g, '');
      if (!l) continue;
      if (l.indexOf('#EXTINF') === 0) {
        var name = '';
        var c = l.lastIndexOf(',');
        if (c > -1) name = l.slice(c + 1).replace(/^\s+|\s+$/g, '');
        var logo = (/tvg-logo="([^"]*)"/i.exec(l) || [null, ''])[1];
        var grp = (/group-title="([^"]*)"/i.exec(l) || [null, ''])[1];
        var nm = (/tvg-name="([^"]*)"/i.exec(l) || [null, ''])[1];
        cur = { n: name || nm || 'قناة', l: logo || '', g: grp || 'عام', u: '' };
        continue;
      }
      if (l.charAt(0) === '#') continue;
      if (cur) { cur.u = abs(baseUrl, l); if (cur.u) out.push(cur); cur = null; }
      else if (/^https?:\/\//i.test(l)) out.push({ n: l.split('/').pop() || 'رابط', l: '', g: 'عام', u: l });
    }
    return out;
  }

  function groupsOf() {
    var m = {}, arr = [];
    for (var i = 0; i < CH.length; i++) {
      var g = CH[i].g || 'عام';
      if (!m[g]) { m[g] = 1; arr.push(g); } else m[g]++;
    }
    arr.sort(function (a, b) { return m[b] - m[a]; });
    return arr.slice(0, 12);
  }

  function renderGroups() {
    var gs = groupsOf();
    var html = '<button type="button" class="chip' + (group === '' ? ' on' : '') + '" data-g="">الكل</button>';
    for (var i = 0; i < gs.length; i++) {
      html += '<button type="button" class="chip' + (group === gs[i] ? ' on' : '') + '" data-g="' + esc(gs[i]) + '">' + esc(gs[i]) + '</button>';
    }
    groupsBox.innerHTML = html;
  }

  function filtered() {
    var q = String(qInp.value || '').toLowerCase();
    var out = [];
    for (var i = 0; i < CH.length; i++) {
      var c = CH[i];
      if (group && (c.g || 'عام') !== group) continue;
      if (q && c.n.toLowerCase().indexOf(q) < 0 && (c.g || '').toLowerCase().indexOf(q) < 0) continue;
      out.push(c);
    }
    return out;
  }

  function renderList() {
    var arr = filtered();
    if (countEl) countEl.textContent = CH.length ? (arr.length + ' قناة فهاد الاختيار من ' + CH.length) : '';
    var html = '';
    var upto = Math.min(arr.length, shown);
    for (var i = 0; i < upto; i++) {
      var c = arr[i];
      var img = c.l ? '<img src="' + esc(c.l) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : '<span class="mono">' + esc(String(c.n).slice(0, 1)) + '</span>';
      html += '<div class="ch" data-i="' + i + '">' + img +
        '<span class="nm"><b>' + esc(c.n) + '</b><span>' + esc(c.g || 'عام') + '</span></span>' +
        '<span class="go">شغل ▶</span></div>';
    }
    list.innerHTML = html || (CH.length ? '<p class="pl-note">ما كاين حتى قناة بهاد السمية.</p>' : '');
    if (moreBtn) moreBtn.style.display = arr.length > shown ? 'inline-block' : 'none';
  }

  function setChannels(arr, from) {
    CH = arr;
    shown = PAGE;
    group = '';
    renderGroups();
    renderList();
    if (!arr.length) { setSt('القائمة قرات ولكن ما لقيت فيها حتى قناة.'); return; }
    setSt('تحلات القائمة: ' + arr.length + ' قناة' + (from ? (' من ' + from) : '') + '.');
  }

  function loadFromUrl(u) {
    if (!/^https?:\/\//i.test(u)) { setSt('الرابط خاصو يبدا بـ http ولا https.'); return; }
    setSt('كنجيب القائمة...');
    var r = new XMLHttpRequest();
    r.open('GET', u, true);
    r.timeout = 20000;
    r.onreadystatechange = function () {
      if (r.readyState !== 4) return;
      if (r.status !== 200) { setSt('ما قدرناش نجيبو القائمة (' + r.status + '). جرب تلصقها كنص.'); return; }
      var txt = r.responseText || '';
      if (txt.indexOf('#EXTM3U') < 0 && txt.indexOf('#EXTINF') < 0) { setSt('هاد الرابط ماشي قائمة M3U. إلا كان فيديو، دوس "شغل".'); return; }
      try { localStorage.setItem(KEY_LAST, u); } catch (e) {}
      setChannels(parse(txt, u), 'الرابط');
    };
    r.ontimeout = function () { setSt('القائمة طولات. جرب تلصقها كنص ولا من ملف.'); };
    r.onerror = function () { setSt('ما قدرناش نقراو القائمة (يمكن الموقع ما كيسمحش). جرب ملف ولا لصق.'); };
    r.send();
  }

  function readFile(f) {
    if (!f) return;
    setSt('كنقرا الملف...');
    try {
      var fr = new FileReader();
      fr.onload = function () { setChannels(parse(String(fr.result || ''), ''), 'الملف'); };
      fr.onerror = function () { setSt('الملف ما تقراش.'); };
      fr.readAsText(f);
    } catch (e) { setSt('الملف ما تقراش.'); }
  }

  // ===== الأزرار =====
  var go = document.getElementById('pl-go');
  if (go) go.onclick = function () {
    var u = String(urlInp.value || '').replace(/^\s+|\s+$/g, '');
    if (/\.m3u8?(\?|$)/i.test(u) || /playlist|\.m3u/i.test(u)) {
      // قائمة؟ جرب نجيبها كقائمة، وإلا شغلها كفيديو
      loadFromUrl(u);
    } else {
      play(u, '');
    }
  };
  var ld = document.getElementById('pl-load');
  if (ld) ld.onclick = function () { loadFromUrl(String(urlInp.value || '').replace(/^\s+|\s+$/g, '')); };
  var pr = document.getElementById('pl-parse');
  if (pr) pr.onclick = function () {
    var txt = String(paste.value || '');
    if (txt.indexOf('#EXTM3U') < 0 && txt.indexOf('#EXTINF') < 0) { setSt('النص ماشي قائمة M3U.'); return; }
    setChannels(parse(txt, ''), 'النص');
  };
  var ag = document.getElementById('pl-again');
  if (ag) ag.onclick = function () {
    var last = '';
    try { last = localStorage.getItem(KEY_LAST) || ''; } catch (e) {}
    if (!last) { setSt('مازال ما حمّلتي حتى قائمة.'); return; }
    if (urlInp) urlInp.value = last;
    loadFromUrl(last);
  };
  if (fileInp) fileInp.onchange = function () { readFile(fileInp.files && fileInp.files[0]); };
  if (qInp) qInp.addEventListener('input', function () { shown = PAGE; renderList(); });
  if (groupsBox) groupsBox.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-g]') : null;
    if (!b) return;
    group = b.getAttribute('data-g') || '';
    shown = PAGE;
    renderGroups();
    renderList();
  });
  if (list) list.addEventListener('click', function (e) {
    var row = e.target && e.target.closest ? e.target.closest('[data-i]') : null;
    if (!row) return;
    var arr = filtered();
    var c = arr[+row.getAttribute('data-i')];
    if (c) play(c.u, c.n);
  });
  if (moreBtn) moreBtn.onclick = function () { shown += PAGE; renderList(); };

  if (v) {
    v.addEventListener('playing', function () { setSt('كيتشغل دابا'); });
    v.addEventListener('waiting', function () { setSt('كنتسناو التحميل...'); });
    v.addEventListener('error', function () { setSt('هاد الرابط ما تشغلش (يمكن ماشي HLS ولا mp4، ولا المصدر طايح).'); });
  }

  // سياق الحلقة من تبويب الأنمي
  (function () {
    try {
      var qs = location.search.replace(/^\?/, '').split('&');
      var o = {};
      for (var i = 0; i < qs.length; i++) { var kv = qs[i].split('='); if (kv[0]) o[kv[0]] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); }
      if (!o.t && !o.e) return;
      if (ctx) { ctx.textContent = (o.t || '') + (o.e ? (' — الحلقة ' + o.e) : ''); ctx.hidden = false; }
      document.title = (o.t ? o.t + (o.e ? ' - الحلقة ' + o.e : '') : 'المشغل') + ' - جاوبني';
    } catch (e) {}
  })();

  renderGroups();
  renderList();
})();
