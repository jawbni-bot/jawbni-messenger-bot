// المشغل: كيشغل رابط الفيديو اللي كيعطيه المستعمل (mp4 / m3u8). ES5 فقط.
(function () {
  var form = document.getElementById('pl-form');
  var inp = document.getElementById('pl-url');
  var v = document.getElementById('plp');
  var st = document.getElementById('pl-st');
  var hist = document.getElementById('pl-hist');
  var clr = document.getElementById('pl-clear');
  var KEY = 'jawbni-player-hist';

  function setSt(t) { if (st) st.textContent = t || ''; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return arr && arr.length ? arr : [];
    } catch (e) { return []; }
  }
  function save(arr) {
    try { localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 6))); } catch (e) {}
  }

  function label(u) {
    try {
      var m = String(u).replace(/^https?:\/\//, '');
      return m.length > 46 ? m.slice(0, 46) + '…' : m;
    } catch (e) { return u; }
  }

  function renderHist() {
    var arr = load();
    if (!arr.length) { hist.innerHTML = '<span class="pl-note">مازال ما شغلت حتى رابط.</span>'; return; }
    var html = '';
    for (var i = 0; i < arr.length; i++) {
      html += '<button type="button" class="pl-h" data-u="' + String(arr[i]).replace(/"/g, '&quot;') + '">' + label(arr[i]) + '</button>';
    }
    hist.innerHTML = html;
  }

  function play(url) {
    var u = String(url || '').replace(/^\s+|\s+$/g, '');
    if (!u) { setSt('حط رابط الأول.'); return; }
    if (!/^https?:\/\//i.test(u)) { setSt('الرابط خاصو يبدا بـ http ولا https.'); return; }
    var arr = load();
    var out = [u];
    for (var i = 0; i < arr.length && out.length < 6; i++) { if (arr[i] !== u) out.push(arr[i]); }
    save(out);
    renderHist();
    setSt('كنحمل الفيديو...');
    try { v.pause(); } catch (e) {}
    v.setAttribute('src', u);
    try { v.load(); v.play(); } catch (e) {}
  }

  if (form) {
    form.onsubmit = function (e) { if (e && e.preventDefault) e.preventDefault(); play(inp.value); return false; };
  }
  if (hist) {
    hist.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-u]') : null;
      if (!b) return;
      var u = b.getAttribute('data-u');
      if (inp) inp.value = u;
      play(u);
    });
  }
  if (clr) {
    clr.onclick = function () { try { localStorage.removeItem(KEY); } catch (e) {} renderHist(); setSt(''); };
  }
  if (v) {
    v.addEventListener('playing', function () { setSt('كيتشغل دابا'); });
    v.addEventListener('waiting', function () { setSt('كنتسناو التحميل...'); });
    v.addEventListener('error', function () {
      setSt('هاد الرابط ما تشغلش. تأكد منو (mp4 ولا m3u8) ومن الأنترنت.');
    });
  }

  (function () {
    try {
      var qs = location.search.replace(/^\?/, '').split('&');
      var o = {};
      for (var i = 0; i < qs.length; i++) {
        var kv = qs[i].split('=');
        if (kv[0]) o[kv[0]] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' '));
      }
      if (!o.t && !o.e) return;
      var box = document.getElementById('pl-ctx');
      if (box) {
        box.textContent = (o.t || '') + (o.e ? (' — الحلقة ' + o.e) : '');
        box.hidden = false;
      }
      document.title = (o.t ? o.t + (o.e ? ' - الحلقة ' + o.e : '') : 'المشغل') + ' - جاوبني';
    } catch (e) {}
  })();

  renderHist();
})();
