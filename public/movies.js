// تبويب الأفلام: الرائجة + البحث، والبيانات من /api/movies (iTunes)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var GENRES = [['أكشن', 'action'], ['كوميديا', 'comedy'], ['دراما', 'drama'], ['رعب', 'horror'], ['خيال علمي', 'sci-fi'], ['أنيميشن', 'animation'], ['مغامرة', 'adventure'], ['رومانسي', 'romance']];
  // منصات مشاهدة قانونية — روابط فقط، بلا ستريم غير رسمي
  var STREAMING = [
    ['Netflix', 'https://www.netflix.com/ma/', 'اشتراك'],
    ['Shahid', 'https://shahid.mbc.net/', 'اشتراك'],
    ['Disney+', 'https://www.disneyplus.com/', 'اشتراك'],
    ['Prime Video', 'https://www.primevideo.com/', 'اشتراك'],
    ['Apple TV+', 'https://tv.apple.com/', 'اشتراك'],
    ['YouTube Movies', 'https://www.youtube.com/movies', 'كراء / شراء'],
    ['Tubi', 'https://tubitv.com/', 'مجاني بإعلانات'],
    ['أرشيف الإنترنت', 'https://archive.org/details/feature_films', 'مجاني']
  ];
  var FREE_CATS = [['الكل', ''], ['رسوم متحركة', 'animation'], ['خيال علمي', 'scifi'], ['رعب', 'horror'], ['كوميديا', 'comedy'], ['دراما', 'drama'], ['ويسترن', 'western']];
  var loaded = 0, seq = 0, inited = false, curList = [], freeMode = false;

  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function card(m, i) {
    var meta = [m.year, m.genre].filter(Boolean).join(' · ');
    return '<article class="mv-card" data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(m.title) + '">' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="" loading="lazy">' : '<div class="mv-noposter">🎬</div>') +
      '<div class="mv-t">' + esc(m.title) + '</div>' +
      '<div class="mv-m">' + esc(meta) + '</div></article>';
  }

  function render(list, emptyMsg) {
    var h = '';
    if (!list.length) { $('mv-body').innerHTML = '<div id="mv-msg">' + (emptyMsg || 'ما لقينا حتى فيلم.') + '</div>'; return; }
    h = '<div class="mv-grid">' + list.map(card).join('') + '</div>';
    $('mv-body').innerHTML = h;
  }

  function load(q, free, cat) {
    var my = ++seq;
    freeMode = !!free;
    var url = free ? '/api/movies?free=1' + (q ? '&q=' + encodeURIComponent(q) : '') + (cat ? '&cat=' + encodeURIComponent(cat) : '') : (q ? '/api/movies?q=' + encodeURIComponent(q) : '/api/movies');
    if (free) $('mv-chips').innerHTML = '<button type="button" data-top="1">← الرائجة</button>' + FREE_CATS.map(function (g) { return '<button type="button" data-cat="' + g[1] + '">' + g[0] + '</button>'; }).join('');
    $('mv-body').innerHTML = '<div id="mv-msg">كنجيب الأفلام...</div>';
    fetch(url).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        curList = Array.isArray(d.movies) ? d.movies : [];
        render(curList, q ? 'ما لقينا حتى فيلم بهاد الاسم. جرب اسم آخر بالإنجليزية.' : 'ما قدرناش نجيبو الأفلام دابا.');
        loaded = Date.now();
      })
      .catch(function (e) {
        if (my !== seq) return;
        $('mv-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو الأفلام. تأكد من الإنترنت وعاود.<br><br><button type="button" class="primary" id="mv-retry">عاود</button></div>';
        var b = $('mv-retry'); if (b) b.onclick = function () { load($('mv-q').value.trim()); };
      });
  }

  function openDetail(i) {
    var m = curList[i]; if (!m) return;
    var meta = [m.year, m.genre, m.artist].filter(Boolean).join(' · ');
    var h = '<div class="mv-detail glass"><button type="button" id="mv-x" class="icon-btn" aria-label="إغلاق">✕</button>' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="">' : '') +
      '<h3>' + esc(m.title) + '</h3><p class="mv-m">' + esc(meta) + '</p>' +
      (m.desc ? '<p class="mv-d">' + esc(m.desc) + '</p>' : '') +
      (m.embed ? '<div class="mv-player"><iframe src="' + esc(m.embed) + '" width="100%" height="360" frameborder="0" allowfullscreen allow="fullscreen"></iframe></div><p class="small">▶️ شاهد الفيلم كامل هنا وسط جاوبني — مجاني (أرشيف الإنترنت)</p>' : '') +
      (m.preview ? '<video src="' + esc(m.preview) + '" controls preload="none" playsinline></video><p class="small">مقطع دعائي قصير</p>' : '') +
      (m.link ? '<a class="primary mv-link" href="' + esc(m.link) + '" target="_blank" rel="noopener">شوف فـ iTunes</a>' : '') +
      '</div>';
    $('mv-detail').innerHTML = h; $('mv-detail').hidden = false;
    $('mv-x').onclick = closeDetail;
    $('mv-detail').scrollIntoView({ block: 'start' });
  }
  function closeDetail() { $('mv-detail').innerHTML = ''; $('mv-detail').hidden = true; }

  function init() {
    if (inited) return; inited = true;
    $('mv-back').onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
    $('mv-form').onsubmit = function (e) { e.preventDefault(); closeDetail(); load($('mv-q').value.trim()); };
    $('mv-chips').innerHTML = '<button type="button" data-free="1">🎬 شاهد مجانا</button>' + GENRES.map(function (g) { return '<button type="button" data-q="' + g[1] + '">' + g[0] + '</button>'; }).join('');
    $('mv-stream').innerHTML = '<h4>📺 منصات المشاهدة</h4><div class="mv-stream">' + STREAMING.map(function (s) { return '<a href="' + s[1] + '" target="_blank" rel="noopener">' + s[0] + ' <small>(' + s[2] + ')</small></a>'; }).join('') + '</div><p class="small">الأفلام الجداد كاينين فهاد المنصات — بعضها باشتراك، وبعضها مجاني.</p>';
    $('mv-chips').onclick = function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.getAttribute('data-top')) { closeDetail(); $('mv-chips').innerHTML = '<button type="button" data-free="1">🎬 شاهد مجانا</button>' + GENRES.map(function (g) { return '<button type="button" data-q="' + g[1] + '">' + g[0] + '</button>'; }).join(''); load(''); return; }
      if (b.getAttribute('data-free')) { $('mv-q').value = ''; closeDetail(); load('', true); return; }
      if (b.hasAttribute('data-cat')) { closeDetail(); load('', true, b.getAttribute('data-cat')); return; }
      $('mv-q').value = b.textContent; closeDetail(); load(b.getAttribute('data-q'));
    };
    $('mv-body').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.mv-card') : null; if (c) openDetail(+c.getAttribute('data-i'));
    });
    $('mv-body').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var c = e.target.closest ? e.target.closest('.mv-card') : null; if (c) openDetail(+c.getAttribute('data-i'));
    });
  }
  window.jawbniMv = { show: function () { init(); if (!loaded || Date.now() - loaded > 10 * 60e3) load(''); } };
})();
