// تبويب الأنمي: أخبار من Anime News Network (ملخصة بالدارجة)، تريلرات رسمية، ومنصات قانونية فالمغرب.
// ما كاين حتى ستريم هنا: كل حلقة كتتشاف من المنصة الرسمية.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var data = null, busy = false, tries = 0;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function dayLabel(s) {
    var d = new Date(s);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('ar-MA', { day: 'numeric', month: 'long', timeZone: 'Africa/Casablanca' });
    } catch (e) { return ''; }
  }

  function newsCard(it) {
    return '<a class="an-card" href="' + esc(it.url) + '" target="_blank" rel="noopener">' +
      '<h3 class="an-ttl">' + esc(it.title) + '</h3>' +
      (it.summary
        ? '<p class="an-p">' + esc(it.summary) + '</p>'
        : '<p class="an-p an-wait"><span class="spin"></span> كنلخصو بالدارجة…</p>') +
      '<span class="an-src">' + esc(dayLabel(it.published)) + ' · المصدر: Anime News Network</span>' +
      '</a>';
  }

  function titleCard(t) {
    var q = encodeURIComponent(t.title);
    var plats = (data.platforms || []).map(function (p) {
      return '<a class="an-pl" href="' + esc(p.search + q) + '" target="_blank" rel="noopener">' + esc(p.name) + '</a>';
    }).join('');
    var poster = t.poster
      ? '<img class="an-poster" src="' + esc(t.poster) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">'
      : '<div class="an-poster an-noposter">' + esc(String(t.title).slice(0, 1)) + '</div>';
    var meta = [t.year, t.episodes ? t.episodes + ' حلقة' : '', t.rating ? '⭐ ' + t.rating : ''].filter(Boolean).join(' · ');
    return '<div class="an-tcard">' + poster +
      '<div class="an-tbody">' +
      '<h3 class="an-ttl">' + esc(t.title) + '</h3>' +
      (meta ? '<p class="an-meta">' + esc(meta) + '</p>' : '') +
      (t.trailer ? '<button type="button" class="an-trail" data-yt="' + esc(t.trailer) + '">▶ التريلر الرسمي</button>' : '') +
      '<div class="an-pls">' + plats + '</div>' +
      '</div></div>';
  }

  function platformCard(p) {
    return '<a class="an-pcard" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
      '<div class="an-phead"><b>' + esc(p.name) + '</b><span class="an-badge">كيخدم فالمغرب</span></div>' +
      '<p class="an-p">' + esc(p.note) + '</p>' +
      '</a>';
  }

  function render() {
    if (!data) return;
    var news = data.news || [];
    var titles = data.titles || [];
    var plats = data.platforms || [];
    var html = '';
    html += '<h2 class="an-sec">آخر أخبار الأنمي</h2>';
    html += news.length ? news.map(newsCard).join('') : '<p class="an-empty">ما كاين حتى خبر دابا.</p>';
    html += '<h2 class="an-sec">أنميات مشهورة <span class="an-sub">التريلر الرسمي</span></h2>';
    html += titles.length ? '<div class="an-grid">' + titles.map(titleCard).join('') + '</div>' : '<p class="an-empty">ما قدرناش نجيبو اللائحة دابا.</p>';
    html += '<h2 class="an-sec">فين تتفرج قانونيا فالمغرب</h2>';
    html += plats.map(platformCard).join('');
    html += '<p class="an-credit">المصادر: Anime News Network (الأخبار) · Kitsu (المعلومات والتريلرات). ما كانعرضوش حتى حلقة ولا فيلم هنا: المشاهدة غير من المنصات الرسمية.</p>';
    $('an-body').innerHTML = html;
    var u = $('an-upd');
    if (u) {
      var t = new Date(data.updated);
      u.textContent = 'آخر تحديث: ' + (isNaN(t.getTime()) ? '' : t.toLocaleTimeString('ar-MA', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Casablanca' }));
    }
    var missing = news.some(function (x) { return !x.summary; });
    if (missing && tries < 6) { tries++; setTimeout(load, 7000); }
  }

  function load() {
    if (busy) return;
    busy = true;
    fetch('/api/anime', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || j.error) throw new Error(j && j.error || 'x');
        data = j;
        render();
      })
      .catch(function () {
        if (!data) $('an-body').innerHTML = '<p class="an-empty">ما قدرناش نجيبو الأنمي دابا. عاود جرب من بعد شوية.</p>';
      })
      .finally(function () { busy = false; });
  }

  function openTab() {
    var dc = document.getElementById('dclose');
    if (dc && dc.offsetParent !== null) { try { dc.click(); } catch (e) {} }
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) views[i].hidden = true;
    var v = $('an-view');
    if (v) v.hidden = false;
    var btn = $('tab-an');
    if (btn) btn.className = 'active';
    try { window.scrollTo(0, 0); } catch (e) {}
    if (!data) { $('an-body').innerHTML = '<p class="an-empty"><span class="spin"></span> كنجيبو الأنمي…</p>'; }
    load();
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.an-trail') : null;
    if (!b) return;
    var id = b.getAttribute('data-yt');
    if (!id) return;
    var wrap = document.createElement('div');
    wrap.className = 'an-video';
    wrap.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?rel=0" title="تريلر" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe>';
    b.parentNode.replaceChild(wrap, b);
  });

  var tabBtn = $('tab-an');
  if (tabBtn) tabBtn.onclick = openTab;
  var back = $('an-back');
  if (back) back.onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
  var rf = $('an-refresh');
  if (rf) rf.onclick = function () { data = null; tries = 0; load(); };
  // خانة التجربة: إطار محمي (sandbox). الكود ديال المستعمل كيتقرا من الفرع practice
  // وكيتصيفط ليه بـ postMessage، فما كيتنفذش أبدا فهاد الصفحة.
  var pg = $('an-play');
  if (pg) {
    var pgReady = false, pgCode = null, pgAsked = false;
    function pgSend() {
      if (!pgReady || pgCode === null) return;
      try { pg.contentWindow.postMessage({ jawbniPractice: 'code', code: pgCode }, '*'); } catch (e) {}
    }
    function pgLoad() {
      if (pgAsked) return;
      pgAsked = true;
      fetch('/api/anime-custom', { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (j) { if (j && typeof j.code === 'string') { pgCode = j.code; pgSend(); } })
        .catch(function () { pgAsked = false; });
    }
    window.addEventListener('message', function (ev) {
      var d = ev.data || {};
      if (!d || !d.jawbniPractice) return;
      if (d.jawbniPractice === 'ready') { pgReady = true; if (pgCode === null) pgLoad(); else pgSend(); }
      else if (d.jawbniPractice === 'height' && d.h) {
        pg.style.height = Math.max(120, Math.min(440, Math.round(d.h) + 8)) + 'px';
      }
    });
  }

  // ===== الكتالوج: معلومات (Jikan) + شبكة الحلقات. التشغيل برابط كيعطيه المستعمل =====
  var curTitle = '';
  function catCard(a) {
    var meta = [];
    if (a.score) meta.push('⭐ ' + a.score);
    if (a.episodes) meta.push(a.episodes + ' حلقة');
    if (a.year) meta.push(a.year);
    return '<div class="an-tcard an-cat">' +
      (a.poster ? '<img class="an-poster" src="' + esc(a.poster) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<div class="an-poster an-noposter">' + esc(String(a.title).slice(0, 1)) + '</div>') +
      '<div class="an-tbody"><h3 class="an-ttl">' + esc(a.title) + '</h3>' +
      (meta.length ? '<p class="an-meta">' + esc(meta.join(' · ')) + '</p>' : '') +
      '<button type="button" class="an-trail an-eps" data-mal="' + esc(a.id) + '" data-title="' + esc(a.title) + '">الحلقات</button>' +
      '</div></div>';
  }
  function renderCatalog(d) {
    var box = $('an-cat');
    if (!box) return;
    var items = (d && d.items) || [];
    box.innerHTML = items.length ? '<div class="an-grid">' + items.map(catCard).join('') + '</div>' : '<p class="an-empty">ما لقيناش حتى أنمي بهاد السمية.</p>';
  }
  function loadCatalog(q) {
    var box = $('an-cat');
    if (!box) return;
    box.innerHTML = '<p class="an-empty"><span class="spin"></span> كنجيبو الكتالوج…</p>';
    fetch('/api/anime/catalog?q=' + encodeURIComponent(q || ''), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(renderCatalog)
      .catch(function () { box.innerHTML = '<p class="an-empty">الكتالوج ما جاش دابا.</p>'; });
  }
  function renderEps(d) {
    var box = $('an-cat');
    if (!box) return;
    var eps = (d && d.eps) || [];
    if (!eps.length) { box.innerHTML = '<p class="an-empty">ما لقيناش حلقات.</p>'; return; }
    var html = '<h3 class="an-sec">الحلقات <span class="an-sub">' + eps.length + '</span></h3><div class="an-eps-list">';
    for (var i = 0; i < eps.length; i++) {
      html += '<div class="an-ep"><span class="an-epn">' + eps[i].n + '</span><span class="an-ept">' + esc(eps[i].title || ('الحلقة ' + eps[i].n)) + '</span>' +
        '<a class="an-pl" href="/player.html?t=' + encodeURIComponent(curTitle || '') + '&e=' + eps[i].n + '">حط الرابط ▶</a></div>';
    }
    html += '</div><p class="an-credit">الحلقات معلومات فقط. المشغل كيشغل الرابط اللي كتعطيه نتا.</p>';
    box.innerHTML = html;
  }
  function openEps(id, title) {
    curTitle = title || '';
    var box = $('an-cat');
    if (box) box.innerHTML = '<p class="an-empty"><span class="spin"></span> كنجيبو الحلقات…</p>';
    fetch('/api/anime/episodes?id=' + encodeURIComponent(id), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(renderEps)
      .catch(function () { if (box) box.innerHTML = '<p class="an-empty">الحلقات ما جاوش دابا.</p>'; });
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.an-eps') : null;
    if (!b) return;
    openEps(b.getAttribute('data-mal'), b.getAttribute('data-title'));
  });
  var catForm = $('an-cat-form');
  if (catForm) {
    catForm.onsubmit = function (ev) { if (ev && ev.preventDefault) ev.preventDefault(); var q = $('an-cat-q'); loadCatalog(q ? q.value : ''); return false; };
  }

  window.jawbniAnime = { show: openTab, load: load };
  // app.js كينادي jawbniAn، فكنخليو نفس الشي تحت جوج سميات
  window.jawbniAn = window.jawbniAnime;
})();
