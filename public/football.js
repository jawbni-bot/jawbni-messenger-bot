// تبويب كرة القدم: نتائج ومواعيد المباريات من /api/football (ESPN)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inited = false, seq = 0, timer = null;
  var leagues = [
    { id: 'eng.1', name: 'الإنجليزي' },
    { id: 'esp.1', name: 'الإسباني' },
    { id: 'ita.1', name: 'الإيطالي' },
    { id: 'ger.1', name: 'الألماني' },
    { id: 'fra.1', name: 'الفرنسي' },
    { id: 'uefa.champions', name: 'دوري الأبطال' },
    { id: 'uefa.europa', name: 'الدوري الأوروبي' },
    { id: 'ksa.1', name: 'السعودي' },
  ];
  var curLeague = 'eng.1', curDay = 0; // -1 أمس، 0 اليوم، 1 غداً
  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function datesStr() {
    var d = new Date(); d.setDate(d.getDate() + curDay);
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return '' + y + m + dd;
  }
  function dayLabel() {
    if (curDay === -1) return 'أمس';
    if (curDay === 0) return 'اليوم';
    return 'غداً';
  }
  function team(t, align) {
    return '<span class="fb-team fb-' + align + '">' +
      (t.logo ? '<img src="' + esc(t.logo) + '" alt="" loading="lazy">' : '') +
      '<span>' + esc(t.name) + '</span></span>';
  }
  function row(m) {
    var badge;
    if (m.live) badge = '<span class="fb-badge fb-live">● مباشر ' + esc(m.status) + '</span>';
    else if (m.done) badge = '<span class="fb-badge fb-done">انتهت</span>';
    else badge = '<span class="fb-badge">' + esc(m.time) + '</span>';
    var score = (m.home.score != null && m.away.score != null) ? '<span class="fb-score">' + esc(m.home.score) + ' - ' + esc(m.away.score) + '</span>' : '<span class="fb-score fb-vs">ضد</span>';
    return '<div class="fb-row glass">' + badge + team(m.home, 'home') + score + team(m.away, 'away') + '</div>';
  }
  function renderChips() {
    $('fb-leagues').innerHTML = leagues.map(function (l) {
      return '<button type="button" class="fb-chip' + (l.id === curLeague ? ' on' : '') + '" data-lg="' + l.id + '">' + esc(l.name) + '</button>';
    }).join('');
    $('fb-days').innerHTML = [-1, 0, 1].map(function (d) {
      var label = d === -1 ? 'أمس' : d === 0 ? 'اليوم' : 'غداً';
      return '<button type="button" class="fb-chip' + (d === curDay ? ' on' : '') + '" data-day="' + d + '">' + label + '</button>';
    }).join('');
  }
  function load() {
    var my = ++seq;
    renderChips();
    $('fb-body').innerHTML = '<div id="mv-msg">كنجيب المباريات...</div>';
    fetch('/api/football?league=' + encodeURIComponent(curLeague) + '&dates=' + datesStr())
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        var ev = Array.isArray(d.events) ? d.events : [];
        var title = '<h3 class="fb-title">' + esc(d.name || '') + ' · ' + dayLabel() + '</h3>';
        if (!ev.length) { $('fb-body').innerHTML = title + '<div id="mv-msg">ما كاين حتى مباراة فهاد الدوري ' + dayLabel() + '.</div>'; return; }
        $('fb-body').innerHTML = title + ev.map(row).join('');
        var hasLive = ev.some(function (m) { return m.live; });
        if (timer) { clearInterval(timer); timer = null; }
        if (hasLive) timer = setInterval(function () { if (!$('fb-view').hidden) load(); }, 60000);
      })
      .catch(function () {
        if (my !== seq) return;
        $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو المباريات. تأكد من الإنترنت وعاود.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
        var b = $('fb-retry'); if (b) b.onclick = function () { load(); };
      });
  }
  function init() {
    if (inited) return; inited = true;
    $('fb-back').onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
    $('fb-leagues').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-lg]') : null;
      if (b && b.getAttribute('data-lg') !== curLeague) { curLeague = b.getAttribute('data-lg'); load(); }
    });
    $('fb-days').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-day]') : null;
      if (b && +b.getAttribute('data-day') !== curDay) { curDay = +b.getAttribute('data-day'); load(); }
    });
    $('fb-refresh').onclick = function () { load(); };
  }
  window.jawbniFb = { show: function () { init(); load(); } };
})();
