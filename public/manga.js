// تبويب المانغا والمانهوا: الرائجة + البحث، والبيانات من /api/manga (MangaDex)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var TYPES = [['الرائجة', 'top'], ['مانغا', 'manga'], ['مانهوا', 'manhwa'], ['مانهوا صينية', 'manhua']];
  var loaded = 0, seq = 0, inited = false, curList = [], curId = '', curTitle = '';

  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function card(m, i) {
    var meta = [m.type, m.year, m.genre].filter(Boolean).join(' · ');
    return '<article class="mv-card" data-i="' + i + '" tabindex="0" role="button" aria-label="' + esc(m.title) + '">' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="" loading="lazy">' : '<div class="mv-noposter">📖</div>') +
      '<div class="mv-t">' + esc(m.title) + '</div>' +
      '<div class="mv-m">' + esc(meta) + '</div></article>';
  }
  function render(list, emptyMsg) {
    if (!list.length) { $('mg-body').innerHTML = '<div id="mv-msg">' + (emptyMsg || 'ما لقينا حتى مانغا.') + '</div>'; return; }
    $('mg-body').innerHTML = '<div class="mv-grid">' + list.map(card).join('') + '</div>';
  }
  function load(kind, q) {
    var my = ++seq;
    var url = '/api/manga?type=' + (kind || 'top') + (q ? '&q=' + encodeURIComponent(q) : '');
    $('mg-body').innerHTML = '<div id="mv-msg">كنجيب المانغا...</div>';
    fetch(url).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        curList = Array.isArray(d.manga) ? d.manga : [];
        render(curList, q ? 'ما لقينا حتى مانغا بهاد الاسم. جرب اسم آخر بالإنجليزية.' : 'ما قدرناش نجيبو المانغا دابا.');
        loaded = Date.now();
      })
      .catch(function () {
        if (my !== seq) return;
        $('mg-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو المانغا. تأكد من الإنترنت وعاود.<br><br><button type="button" class="primary" id="mg-retry">عاود</button></div>';
        var b = $('mg-retry'); if (b) b.onclick = function () { load('top', $('mg-q').value.trim()); };
      });
  }
  function openDetail(i) {
    var m = curList[i]; if (!m) return;
    curId = m.id; curTitle = m.title;
    var meta = [m.type, m.year, m.genre, m.status].filter(Boolean).join(' · ');
    $('mg-detail').innerHTML = '<div class="mv-detail glass"><button type="button" id="mg-x" class="icon-btn" aria-label="إغلاق">✕</button>' +
      (m.poster ? '<img src="' + esc(m.poster) + '" alt="">' : '') +
      '<h3>' + esc(m.title) + '</h3><p class="mv-m">' + esc(meta) + '</p>' +
      (m.desc ? '<p class="mv-d">' + esc(m.desc) + '</p>' : '') +
      '<div id="mg-chapters"><div id="mv-msg">كنجيب الفصول...</div></div></div>';
    $('mg-detail').hidden = false;
    $('mg-x').onclick = closeDetail;
    $('mg-detail').scrollIntoView({ block: 'start' });
    fetch('/api/manga/' + encodeURIComponent(m.id) + '/chapters').then(function (r) { return r.json(); })
      .then(function (d) {
        var chs = Array.isArray(d.chapters) ? d.chapters : [];
        if (!chs.length) { $('mg-chapters').innerHTML = '<p class="small">ما لقينا حتى فصل مترجم دابا.</p>'; return; }
        $('mg-chapters').innerHTML = '<h4>الفصول (' + chs.length + ')</h4><div class="mg-chs">' +
          chs.map(function (c) { return '<button type="button" data-ch="' + c.id + '">فصل ' + esc(c.ch) + (c.title ? ' — ' + esc(c.title) : '') + ' <small>(' + esc(c.lang) + ')</small></button>'; }).join('') + '</div>';
      })
      .catch(function () { var e = $('mg-chapters'); if (e) e.innerHTML = '<p class="small">ما قدرناش نجيبو الفصول.</p>'; });
  }
  function closeDetail() { $('mg-detail').innerHTML = ''; $('mg-detail').hidden = true; }
  function readChapter(chId) {
    $('mg-reader').innerHTML = '<div id="mv-msg">كنجيب الصفحات...</div>'; $('mg-reader').hidden = false;
    $('mg-reader').scrollIntoView({ block: 'start' });
    fetch('/api/manga/chapter/' + encodeURIComponent(chId) + '/pages').then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        var pages = d.pages || [];
        $('mg-reader').innerHTML = '<button type="button" id="mg-rx" class="primary">رجوع للفصول</button><h4>' + esc(curTitle) + '</h4>' +
          pages.map(function (p) { return '<img src="' + esc(p) + '" alt="" loading="lazy" onerror="if(!this.dataset.fb){this.dataset.fb=1;this.src=this.src.replace(\'/data-saver/\',\'/data/\');}else if(!this.dataset.fb2){this.dataset.fb2=1;this.src=\'/api/manga/page?u=\'+encodeURIComponent(this.src);}">'; }).join('');
        $('mg-rx').onclick = function () { $('mg-reader').innerHTML = ''; $('mg-reader').hidden = true; };
      })
      .catch(function () { $('mg-reader').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو صفحات هاد الفصل. جرب فصل آخر ولا عاود.<br><br><button type="button" class="primary" id="mg-pr">عاود</button></div>'; var b = $('mg-pr'); if (b) b.onclick = function () { readChapter(chId); }; });
  }
  function init() {
    if (inited) return; inited = true;
    $('mg-back').onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
    $('mg-form').onsubmit = function (e) { e.preventDefault(); closeDetail(); load('search', $('mg-q').value.trim()); };
    $('mg-chips').innerHTML = TYPES.map(function (t) { return '<button type="button" data-k="' + t[1] + '">' + t[0] + '</button>'; }).join('');
    $('mg-chips').onclick = function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      closeDetail(); load(b.getAttribute('data-k'));
    };
    $('mg-body').addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('.mv-card') : null; if (c) openDetail(+c.getAttribute('data-i'));
    });
    $('mg-detail').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-ch]') : null; if (b) readChapter(b.getAttribute('data-ch'));
    });
  }
  window.jawbniMg = { show: function () { init(); if (!loaded || Date.now() - loaded > 10 * 60e3) load('top'); } };
})();
