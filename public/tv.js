// تلفاز: قنوات HLS متحققين منها + أخبار + ماتشات. ES5 فقط، بلا async/await وبلا optional chaining.
(function () {
  var CH = [
    { n:"MBC FM", u:"https://dbbv9umqcd7cs.cloudfront.net/out/v1/db15b75c3cc0400c91961468d6a232ac/index.m3u8", c:"إذاعة", g:"g6", e:"🎵" },
    { n:"Sky News Arabia", u:"https://live-stream.skynewsarabia.com/c-horizontal-channel/horizontal-stream/index.m3u8", c:"أخبار", g:"g2", e:"📰" },
    { n:"France 24", u:"https://amg00106-amg00106c1-samsung-nz-4151.playouts.now.amagi.tv/playlist.m3u8", c:"أخبار", g:"g3", e:"📰" },
    { n:"P2M TV", u:"https://vdo2.pro-fhi.net:3207/stream/play.m3u8", c:"المغرب", g:"g4", e:"📺" },
    { n:"MBC TV", u:"https://samitaorigin.tangotv.in/MBCTV/SAMITAORIGIN/index.m3u8", c:"عام", g:"g1", e:"📺" },
    { n:"2M Monde", u:"https://d2qh3gh0k5vp3v.cloudfront.net/v1/master/3722c60a815c199d9c0ef36c5b73da68a62b09d1/cc-n6pess5lwbghr/2M_ES.m3u8", c:"المغرب", g:"g5", e:"📺" },
    { n:"Al Jazeera", u:"https://live-hls-web-aja-fa.thehlive.com/AJA/index.m3u8", c:"أخبار", g:"g3", e:"📰" },
    { n:"Al Jazeera Mubasher", u:"https://live-hls-web-ajm.getaj.net/AJM/index.m3u8", c:"أخبار", g:"g3", e:"📰" },
    { n:"Al Jazeera Mubasher 24", u:"https://live-hls-apps-ajm24-fa.getaj.net/AJM24/index.m3u8", c:"أخبار", g:"g3", e:"📰" },
    { n:"BBC News", u:"https://pb-iiczlgfysam0q.akamaized.net/v1/amcnetworks_bbcnews_1/samsungheadend_us/latest/main/hls/playlist.m3u8", c:"أخبار", g:"g2", e:"📰" }
  ];

  var pl = document.getElementById('pl');
  var plName = document.getElementById('pl-name');
  var plSt = document.getElementById('pl-st');
  var v = document.getElementById('tvp');
  var chRow = document.getElementById('ch-row');
  var newsRow = document.getElementById('news-row');
  var guide = document.getElementById('guide');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function xhr(url, cb) {
    try {
      var r = new XMLHttpRequest();
      r.open('GET', url, true);
      r.timeout = 15000;
      r.onreadystatechange = function () {
        if (r.readyState !== 4) return;
        if (r.status !== 200) { cb(null); return; }
        try { cb(JSON.parse(r.responseText)); } catch (e) { cb(null); }
      };
      r.ontimeout = function () { cb(null); };
      r.onerror = function () { cb(null); };
      r.send();
    } catch (e) { cb(null); }
  }

  function setSt(t) { if (plSt) plSt.textContent = t; }

  function openPlayer(url, name) {
    plName.textContent = name;
    setSt('كنحمل القناة...');
    pl.className = 'on';
    try { v.pause(); } catch (e) {}
    v.setAttribute('src', url);
    try { v.load(); v.play(); } catch (e) {}
  }

  function closePlayer() {
    pl.className = '';
    try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
  }

  if (v) {
    v.addEventListener('playing', function () { setSt('خدامة دابا'); });
    v.addEventListener('waiting', function () { setSt('كنتسناو البث...'); });
    v.addEventListener('error', function () { setSt('هاد القناة ما بغاتش تخدم دابا. جرب وحدة أخرى.'); });
  }
  var pc = document.getElementById('pl-close');
  if (pc) pc.onclick = closePlayer;

  function renderChannels(filter) {
    var html = '';
    var f = String(filter || '').toLowerCase();
    for (var i = 0; i < CH.length; i++) {
      var c = CH[i];
      if (f && c.n.toLowerCase().indexOf(f) < 0 && c.c.toLowerCase().indexOf(f) < 0) continue;
      html += '<div class="card" data-i="' + i + '">' +
        '<div class="thumb ' + c.g + '">' + c.e + '<span class="live-tag">مباشر</span></div>' +
        '<div class="card-body"><h3>' + esc(c.n) + '</h3><div class="sub">' + esc(c.c) + ' · HLS</div></div>' +
        '</div>';
    }
    chRow.innerHTML = html || '<p class="note">ما لقيناش قناة بهاد السمية.</p>';
  }

  chRow.addEventListener('click', function (e) {
    var card = e.target && e.target.closest ? e.target.closest('[data-i]') : null;
    if (!card) return;
    var i = +card.getAttribute('data-i');
    if (!CH[i]) return;
    openPlayer(CH[i].u, CH[i].n);
  });

  var q = document.getElementById('q');
  if (q) {
    q.addEventListener('input', function () { renderChannels(q.value); });
  }

  var soon = document.querySelectorAll('[data-soon]');
  for (var s = 0; s < soon.length; s++) {
    soon[s].onclick = function (e) {
      e.preventDefault();
      alert('الأفلام والمسلسلات مازال ما عندهم داتا فهاد الصفحة. شوف تبويب "أفلام" فالتطبيق.');
    };
  }

  // ===== الأخبار =====
  function loadNews() {
    xhr('/api/news', function (d) {
      if (!d) { newsRow.innerHTML = '<p class="note">الأخبار ما جاوش دابا.</p>'; return; }
      var items = d.items || d.news || [];
      var html = '';
      for (var i = 0; i < items.length && i < 8; i++) {
        var it = items[i];
        var img = it.image ? '<img src="' + esc(it.image) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '';
        html += '<a class="card" href="/article.html?id=' + encodeURIComponent(it.id) + '">' +
          '<div class="thumb ' + (it.image ? '' : 'g1') + '">' + img + '</div>' +
          '<div class="card-body"><h3>' + esc(it.title) + '</h3><div class="sub">' +
          esc((it.cats && it.cats[0]) || 'هسبريس') + ' · المصدر: هسبريس</div></div></a>';
      }
      newsRow.innerHTML = html || '<p class="note">ما كاين حتى خبر دابا.</p>';
    });
  }

  // ===== الماتشات =====
  function fmtTime(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      var hh = d.getHours(), mm = d.getMinutes();
      return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
    } catch (e) { return ''; }
  }

  function loadMatches() {
    xhr('/api/football/botola', function (d) {
      if (!d) { guide.innerHTML = '<p class="note">الماتشات ما جاوش دابا.</p>'; return; }
      var all = d.current || [];
      if (!all.length) { guide.innerHTML = '<p class="note">ما كاين حتى ماتش دابا.</p>'; return; }
      var now = Date.now();
      var live = null, next = null;
      for (var i = 0; i < all.length; i++) {
        var m = all[i];
        var t = m.ts ? new Date(m.ts).getTime() : 0;
        if (m.played) continue;
        if (t <= now && t > now - 2 * 3600 * 1000 && !live) live = m;
        if (t > now && (!next || t < new Date(next.ts).getTime())) next = m;
      }
      var feat = live || next || all[0];
      var hb = document.getElementById('hero-badge');
      var ht = document.getElementById('hero-title');
      var hm = document.getElementById('hero-meta');
      var hd = document.getElementById('hero-desc');
      if (feat) {
        if (hb) hb.innerHTML = '<i></i> ' + (live ? 'مباشر الآن' : (feat.played ? 'آخر ماتش' : 'الماتش الجاي'));
        if (ht) ht.textContent = (feat.homeAr || feat.home) + ' × ' + (feat.awayAr || feat.away);
        if (hm) hm.innerHTML = '<span><b>' + esc(feat.time || '') + '</b></span><span>الجولة ' + esc(feat.round || '') + '</span><span>البطولة المغربية</span>';
        if (hd) hd.textContent = live ? 'الماتش داير دابا. شوف القنوات ولا تبع النتيجة فالتبويب ديال الكرة.' : 'ماتشات الجولة ' + (feat.round || '') + ' ديال البطولة المغربية. المواعيد والترتيب كاملين فالتبويب ديال الكرة.';
      }
      var html = '';
      for (var j = 0; j < all.length; j++) {
        var m2 = all[j];
        var tag = m2.played
          ? '<span class="tag">' + esc((m2.hs != null ? m2.hs + ' - ' + m2.as : 'سالا')) + '</span>'
          : '<span class="tag now">' + esc(m2.time || '') + '</span>';
        html += '<div class="guide-item"><div class="time">' + esc(m2.time || '') + '</div>' +
          '<div class="ch">⚽</div>' +
          '<div><h3>' + esc((m2.homeAr || m2.home) + ' × ' + (m2.awayAr || m2.away)) + '</h3>' +
          '<div class="sub">' + (m2.played ? 'سالا' : 'ما لعبش') + ' · الجولة ' + esc(m2.round || '') + '</div></div>' + tag + '</div>';
      }
      guide.innerHTML = html;
    });
  }

  renderChannels('');
  loadNews();
  loadMatches();

  var hp = document.getElementById('hero-play');
  if (hp) hp.onclick = function () { openPlayer(CH[0].u, CH[0].n); };
  var hi = document.getElementById('hero-info');
  if (hi) hi.onclick = function () { location.href = '/'; };
})();
