// تبويب أنمي ليست (AniList): الرائجة + البحث، والبيانات من /api/anilist
// (AniList، وإلا كان محجوب كيرجع Kitsu). التفاصيل: وصف + تقييم + تريلر رسمي
// + روابط Crunchyroll و Netflix فقط — ما كاين حتى مشاهدة داخل جاوبني.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var loaded = 0, seq = 0, inited = false, curList = [];
  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function card(m, i) {
    var meta = [m.year, m.rating, m.episodes].filter(Boolean).join(' · ');
    return '<article class="mv-card" data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(m.title) + '">' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="" loading="lazy">' : '<div class="mv-noposter">🎌</div>') +
      '<div class="mv-t">' + esc(m.title) + '</div>' +
      '<div class="mv-m">' + esc(meta) + '</div></article>';
  }
  function render(list, emptyMsg) {
    if (!list.length) { $('al-body').innerHTML = '<div id="mv-msg">' + (emptyMsg || 'ما لقينا حتى أنمي.') + '</div>'; return; }
    $('al-body').innerHTML = '<div class="mv-grid">' + list.map(card).join('') + '</div>';
  }
  function load(q) {
    // التبويب فارغ عمداً — ما كيرجعش البيانات دابا، باش عبدالله يزيد الكود ديالو هنا.
    // باش ترجع البيانات من AniList: بدل هاد السطر بـ loadFromApi(q) وعاود دفع.
    var my = ++seq;
    $('al-body').innerHTML = '<div id="mv-msg">هاد التبويب فارغ دابا — تقدر تزيد فيه الكود ديالك.</div>';
    loaded = Date.now();
  }
  function loadFromApi(q) {
    var my = ++seq;
    var url = q ? '/api/anilist?q=' + encodeURIComponent(q) : '/api/anilist';
    $('al-body').innerHTML = '<div id="mv-msg">كنجيب الأنمي...</div>';
    fetch(url).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        curList = Array.isArray(d.anime) ? d.anime : [];
        render(curList, q ? 'ما لقينا حتى أنمي بهاد الاسم. جرب اسم آخر بالإنجليزية.' : 'ما قدرناش نجيبو الأنمي دابا.');
        loaded = Date.now();
      })
      .catch(function () {
        if (my !== seq) return;
        $('al-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو الأنمي. تأكد من الإنترنت وعاود.<br><br><button type="button" class="primary" id="al-retry">عاود</button></div>';
        var b = $('al-retry'); if (b) b.onclick = function () { load($('al-q').value.trim()); };
      });
  }
  function openDetail(i) {
    var m = curList[i]; if (!m) return;
    var meta = [m.year, m.rating, m.episodes, m.genre, m.status].filter(Boolean).join(' · ');
    var watch = 'https://www.crunchyroll.com/search?q=' + encodeURIComponent(m.title);
    var nf = 'https://www.netflix.com/search?q=' + encodeURIComponent(m.title);
    var al = m.siteUrl || ('https://anilist.co/search/anime?search=' + encodeURIComponent(m.title));
    $('al-detail').innerHTML = '<div class="mv-detail glass"><button type="button" id="al-x" class="icon-btn" aria-label="إغلاق">✕</button>' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="">' : '') +
      '<h3>' + esc(m.title) + '</h3><p class="mv-m">' + esc(meta) + '</p>' +
      (m.desc ? '<p class="mv-d">' + esc(m.desc) + '</p>' : '') +
      (m.trailer ? '<div class="mv-player"><iframe src="https://www.youtube.com/embed/' + esc(m.trailer) + '" width="100%" height="360" frameborder="0" allowfullscreen allow="fullscreen"></iframe></div><p class="small">المقطع الدعائي الرسمي</p>' : '') +
      '<a class="primary mv-link" href="' + watch + '" target="_blank" rel="noopener">شوف فـ Crunchyroll</a> ' +
      '<a class="primary mv-link" href="' + nf + '" target="_blank" rel="noopener">شوف فـ Netflix</a> ' +
      '<a class="primary mv-link" href="' + esc(al) + '" target="_blank" rel="noopener">AniList</a></div>';
    $('al-detail').hidden = false;
    $('al-x').onclick = closeDetail;
    $('al-detail').scrollIntoView({ block: 'start' });
  }
  function closeDetail() { $('al-detail').innerHTML = ''; $('al-detail').hidden = true; }
  function init() {
    if (inited) return; inited = true;
    $('al-back').onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
    $('al-form').onsubmit = function (e) { e.preventDefault(); closeDetail(); load($('al-q').value.trim()); };
    $('al-body').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.mv-card') : null; if (c) openDetail(+c.getAttribute('data-i'));
    });
  }
  window.jawbniAl = { show: function () { init(); if (!loaded || Date.now() - loaded > 10 * 60e3) load(''); } };
})();
