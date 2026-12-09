// تبويب الكرة: البطولة المغربية من /api/football/botola، والدوريات الأوروبية من /api/football (ESPN)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inited = false, seq = 0, timer = null, pollTimer = null;
  var leagues = [
    { id: 'botola', name: 'البطولة المغربية' },
    { id: 'eng.1', name: 'الإنجليزي' },
    { id: 'esp.1', name: 'الإسباني' },
    { id: 'ita.1', name: 'الإيطالي' },
    { id: 'ger.1', name: 'الألماني' },
    { id: 'fra.1', name: 'الفرنسي' },
    { id: 'uefa.champions', name: 'دوري الأبطال' },
    { id: 'uefa.europa', name: 'الدوري الأوروبي' },
    { id: 'ksa.1', name: 'السعودي' }
  ];
  var curLeague = 'botola', curDay = 0; // -1 أمس، 0 اليوم، 1 غداً
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'ماي', 'يونيو', 'يوليوز', 'غشت', 'شتنبر', 'أكتوبر', 'نونبر', 'دجنبر'];

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function whenLabel(dateStr, timeStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || ''));
    if (!m) return esc(timeStr || '');
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    var out = DAYS[d.getDay()] + ' ' + (+m[3]) + ' ' + MONTHS[+m[2] - 1];
    if (timeStr) out += ' · ' + esc(timeStr);
    return out;
  }

  function mono(name) {
    var s = String(name || '').replace(/^ال/, '');
    return s ? s.charAt(0) : '؟';
  }

  // ===== البطولة المغربية =====
  function matchCard(m) {
    var played = m.played;
    var mid = played
      ? '<span class="fb-score">' + esc(m.hs) + ' - ' + esc(m.as) + '</span>'
      : '<span class="fb-vs">VS</span>';
    var status = played ? '<span class="fb-tag fb-tag-done">سالاو</span>' : '<span class="fb-tag">' + esc(m.time || '') + '</span>';
    return '<div class="fb-card">' +
      '<div class="fb-card-top"><span class="fb-when">' + whenLabel(m.date, m.time) + '</span>' + status + '</div>' +
      '<div class="fb-card-main">' +
        '<div class="fb-side fb-home"><span class="fb-name">' + esc(m.homeAr) + '</span><span class="fb-mono">' + esc(mono(m.homeAr)) + '</span></div>' +
        '<div class="fb-mid">' + mid + '</div>' +
        '<div class="fb-side fb-away"><span class="fb-mono">' + esc(mono(m.awayAr)) + '</span><span class="fb-name">' + esc(m.awayAr) + '</span></div>' +
      '</div>' +
    '</div>';
  }

  function tableHtml(rows) {
    if (!rows || !rows.length) return '';
    var head = '<tr><th class="fb-th-rank">#</th><th class="fb-th-team">الفريق</th><th>لعب</th><th>فاز</th><th>تعادل</th><th>خسر</th><th>له</th><th>عليه</th><th>الفارق</th><th class="fb-th-pts">نقاط</th></tr>';
    var body = rows.map(function (r) {
      var zone = r.rank <= 3 ? ' fb-zone-top' : (r.rank > rows.length - 2 ? ' fb-zone-bot' : '');
      var gd = (r.gd > 0 ? '+' : '') + r.gd;
      return '<tr class="' + zone.trim() + '">' +
        '<td class="fb-td-rank">' + r.rank + '</td>' +
        '<td class="fb-td-team"><span class="fb-mono fb-mono-sm">' + esc(mono(r.ar)) + '</span>' + esc(r.ar) + '</td>' +
        '<td>' + r.played + '</td><td>' + r.win + '</td><td>' + r.draw + '</td><td>' + r.loss + '</td>' +
        '<td>' + r.gf + '</td><td>' + r.ga + '</td><td dir="ltr">' + gd + '</td>' +
        '<td class="fb-td-pts">' + r.pts + '</td></tr>';
    }).join('');
    return '<div class="fb-table-wrap"><table class="fb-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="fb-legend"><span class="fb-dot fb-dot-top"></span> المراكز الأولى <span class="fb-dot fb-dot-bot"></span> اللخرين فالترتيب</p>';
  }

  function renderBotola(d) {
    if (d && d.loading) {
      $('fb-body').innerHTML = '<div id="mv-msg">كنجيب مباريات البطولة المغربية...<br><span class="fb-hint">أول مرة كتاخد شي 30 ثانية.</span></div>';
      schedulePoll();
      return;
    }
    if (!d || !d.standings || !d.standings.length) {
      $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو البطولة المغربية دابا.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
      var b0 = $('fb-retry'); if (b0) b0.onclick = function () { load(); };
      return;
    }
    var html = '<div class="fb-hero">' +
      '<div class="fb-hero-row"><span class="fb-round">الجولة ' + esc(d.round) + '</span><span class="fb-season">' + esc(d.season) + '</span></div>' +
      '<h2 class="fb-hero-title">البطولة المغربية</h2>' +
      '</div>';

    var cur = d.current || [];
    html += '<h3 class="fb-sec">مباريات الجولة ' + esc(d.round) + '</h3>';
    html += cur.length ? cur.map(matchCard).join('') : '<div class="fb-empty">ما كاينش مباريات مبرمجة فهاد الجولة دابا.</div>';

    var res = (d.results || [])[0];
    if (res && res.matches && res.matches.length) {
      html += '<h3 class="fb-sec">آخر النتائج <span class="fb-sec-sub">الجولة ' + esc(res.round) + '</span></h3>';
      html += res.matches.filter(function (m) { return m.played; }).map(matchCard).join('');
    }

    html += '<h3 class="fb-sec">الترتيب</h3>' + tableHtml(d.standings);
    html += '<div class="fb-sum" id="fb-sum"><h3 class="fb-sec">شنو كاين فالبطولة</h3><p class="fb-sum-text" id="fb-sum-text">كنكتب ملخص بالدارجة...</p></div>';
    html += '<p class="fb-credit" dir="ltr">Data: TheSportsDB · ESPN</p>';
    $('fb-body').innerHTML = html;
    loadSummary();
  }

  function schedulePoll() {
    if (pollTimer) return;
    pollTimer = setInterval(function () {
      if ($('fb-view').hidden || curLeague !== 'botola') { clearInterval(pollTimer); pollTimer = null; return; }
      loadBotola(true);
    }, 4000);
  }

  function loadSummary() {
    var my = seq;
    fetch('/api/football/botola/summary').then(function (r) { return r.json(); }).then(function (j) {
      if (my !== seq) return;
      var el = $('fb-sum-text');
      if (!el) return;
      if (j && j.summary) { el.textContent = j.summary; return; }
      el.textContent = 'كنكتب ملخص بالدارجة...';
      setTimeout(function () { if (my === seq) loadSummary(); }, 4000);
    }).catch(function () {
      var el = $('fb-sum-text'); if (el) el.textContent = '';
      var box = $('fb-sum'); if (box) box.style.display = 'none';
    });
  }

  function loadBotola(quiet) {
    var my = ++seq;
    if (!quiet) { $('fb-body').innerHTML = '<div id="mv-msg">كنجيب البطولة المغربية...</div>'; }
    fetch('/api/football/botola').then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        if (!d.loading && pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        renderBotola(d);
      })
      .catch(function () {
        if (my !== seq) return;
        $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو البطولة المغربية دابا.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
        var b = $('fb-retry'); if (b) b.onclick = function () { load(); };
      });
  }

  // ===== الدوريات الأوروبية (ESPN) =====
  function datesStr() {
    var d = new Date(); d.setDate(d.getDate() + curDay);
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return '' + y + m + dd;
  }
  function dayLabel() { return curDay === -1 ? 'أمس' : (curDay === 0 ? 'اليوم' : 'غداً'); }
  function espnCard(m) {
    var badge;
    if (m.live) badge = '<span class="fb-tag fb-live">دابا ' + esc(m.status) + '</span>';
    else if (m.done) badge = '<span class="fb-tag fb-tag-done">سالاو</span>';
    else badge = '<span class="fb-tag">' + esc(m.time) + '</span>';
    var mid = (m.home.score != null && m.away.score != null) ? '<span class="fb-score">' + esc(m.home.score) + ' - ' + esc(m.away.score) + '</span>' : '<span class="fb-vs">VS</span>';
    return '<div class="fb-card"><div class="fb-card-top"><span class="fb-when">' + esc(dayLabel()) + '</span>' + badge + '</div>' +
      '<div class="fb-card-main">' +
        '<div class="fb-side fb-home"><span class="fb-name">' + esc(m.home.name) + '</span>' + (m.home.logo ? '<img class="fb-logo" src="' + esc(m.home.logo) + '" alt="" loading="lazy">' : '') + '</div>' +
        '<div class="fb-mid">' + mid + '</div>' +
        '<div class="fb-side fb-away">' + (m.away.logo ? '<img class="fb-logo" src="' + esc(m.away.logo) + '" alt="" loading="lazy">' : '') + '<span class="fb-name">' + esc(m.away.name) + '</span></div>' +
      '</div></div>';
  }
  function loadEspn() {
    var my = ++seq;
    $('fb-body').innerHTML = '<div id="mv-msg">كنجيب المباريات...</div>';
    fetch('/api/football?league=' + encodeURIComponent(curLeague) + '&dates=' + datesStr())
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        var ev = Array.isArray(d.events) ? d.events : [];
        var head = '<div class="fb-hero"><div class="fb-hero-row"><span class="fb-round">' + esc(dayLabel()) + '</span></div><h2 class="fb-hero-title">' + esc(d.name || '') + '</h2></div>';
        if (!ev.length) { $('fb-body').innerHTML = head + '<div class="fb-empty">ما كاين حتى مباراة فهاد الدوري ' + esc(dayLabel()) + '.</div><p class="fb-credit" dir="ltr">Data: TheSportsDB · ESPN</p>'; return; }
        $('fb-body').innerHTML = head + ev.map(espnCard).join('') + '<p class="fb-credit" dir="ltr">Data: TheSportsDB · ESPN</p>';
        var hasLive = ev.some(function (m) { return m.live; });
        if (timer) { clearInterval(timer); timer = null; }
        if (hasLive) timer = setInterval(function () { if (!$('fb-view').hidden) loadEspn(); }, 60000);
      })
      .catch(function () {
        if (my !== seq) return;
        $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو المباريات. تأكد من الإنترنت وعاود.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
        var b = $('fb-retry'); if (b) b.onclick = function () { load(); };
      });
  }

  function renderChips() {
    $('fb-leagues').innerHTML = leagues.map(function (l) {
      return '<button type="button" class="fb-chip' + (l.id === curLeague ? ' on' : '') + '" data-lg="' + l.id + '">' + esc(l.name) + '</button>';
    }).join('');
    $('fb-days').innerHTML = [-1, 0, 1].map(function (d) {
      var label = d === -1 ? 'أمس' : (d === 0 ? 'اليوم' : 'غداً');
      return '<button type="button" class="fb-chip' + (d === curDay ? ' on' : '') + '" data-day="' + d + '">' + label + '</button>';
    }).join('');
    $('fb-days').hidden = curLeague === 'botola';
  }

  function load() {
    if (timer) { clearInterval(timer); timer = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    renderChips();
    if (curLeague === 'botola') loadBotola(false); else loadEspn();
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
  function openTab() {
    var dc = document.getElementById('dclose');
    if (dc && dc.offsetParent !== null) { try { dc.click(); } catch (e) {} }
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) views[i].hidden = true;
    var f = document.getElementById('fb-view');
    if (f) f.hidden = false;
    var btn = document.getElementById('tab-fb');
    if (btn) btn.className = 'active';
    init(); load();
  }
  var tabBtn = document.getElementById('tab-fb');
  if (tabBtn) tabBtn.onclick = openTab;
  window.jawbniFb = { show: openTab };
})();
