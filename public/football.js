// تبويب الكرة: البطولة المغربية من /api/football/botola، والدوريات الأوروبية من /api/football (ESPN)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inited = false, seq = 0, timer = null, pollTimer = null, lastData = null, openMatch = null, selRound = 0;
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
  var curLeague = 'botola', curDay = 0;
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
  function mono(name) { var s = String(name || '').replace(/^ال/, ''); return s ? s.charAt(0) : '؟'; }
  function crest(badge, name) {
    if (badge) return '<img class="fb-crest" src="' + esc(badge) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'"><span class="fb-mono" style="display:none">' + esc(mono(name)) + '</span>';
    return '<span class="fb-mono">' + esc(mono(name)) + '</span>';
  }
  function formChips(form) {
    if (!form) return '';
    var out = '';
    for (var i = 0; i < form.length; i++) {
      var c = form.charAt(i);
      var cls = c === 'W' ? 'fb-fw' : (c === 'D' ? 'fb-fd' : 'fb-fl');
      var lbl = c === 'W' ? 'ف' : (c === 'D' ? 'ت' : 'خ');
      out += '<span class="fb-fchip ' + cls + '">' + lbl + '</span>';
    }
    return '<span class="fb-form">' + out + '</span>';
  }

  // ===== البطولة المغربية =====
  function matchCard(m) {
    var isOpen = openMatch && openMatch === m.id;
    var sc1 = m.played ? esc(m.hs) : '';
    var sc2 = m.played ? esc(m.as) : '';
    var tag = m.played ? '<span class="fb-tag fb-tag-done">سالاو</span>' : '<span class="fb-tag">' + esc(m.time || '') + '</span>';
    return '<div class="fb-card fb-tap' + (isOpen ? ' fb-card-open' : '') + '" data-match="' + esc(m.id) + '">' +
      '<div class="fb-card-top"><span class="fb-when">' + whenLabel(m.date, m.time) + '</span>' + tag + '</div>' +
      '<div class="fb-line">' + crest(m.hb, m.homeAr) + '<span class="fb-tname">' + esc(m.homeAr) + '</span><span class="fb-goals">' + sc1 + '</span></div>' +
      '<div class="fb-line">' + crest(m.ab, m.awayAr) + '<span class="fb-tname">' + esc(m.awayAr) + '</span><span class="fb-goals">' + sc2 + '</span></div>' +
      '<div class="fb-more">تفاصيل الماتش ›</div>' +
    '</div>';
  }

  function tableHtml(rows) {
    if (!rows || !rows.length) return '';
    var head = '<tr><th class="fb-th-rank">#</th><th class="fb-th-team">الفريق</th><th>لعب</th><th>ف</th><th>ت</th><th>خ</th><th>له</th><th>عليه</th><th>+/-</th><th class="fb-th-pts">نقاط</th></tr>';
    var body = rows.map(function (r) {
      var zone = r.rank <= 3 ? 'fb-zone-top' : (r.rank > rows.length - 2 ? 'fb-zone-bot' : '');
      var gd = (r.gd > 0 ? '+' : '') + r.gd;
      return '<tr class="' + zone + '">' +
        '<td class="fb-td-rank">' + r.rank + '</td>' +
        '<td class="fb-td-team">' + crest(r.badge, r.ar) + '<span class="fb-tname-sm">' + esc(r.ar) + '</span></td>' +
        '<td>' + r.played + '</td><td>' + r.win + '</td><td>' + r.draw + '</td><td>' + r.loss + '</td>' +
        '<td>' + r.gf + '</td><td>' + r.ga + '</td><td dir="ltr">' + gd + '</td>' +
        '<td class="fb-td-pts">' + r.pts + '</td></tr>';
    }).join('');
    return '<div class="fb-table-wrap"><table class="fb-table"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>' +
      '<p class="fb-legend"><span class="fb-dot fb-dot-top"></span> المراكز الأولى <span class="fb-dot fb-dot-bot"></span> اللخرين فالترتيب</p>';
  }

  function extrasHtml(e) {
    if (!e) return '';
    var items = [];
    var gw = function (n) { return n + ((n >= 3 && n <= 10) ? ' أهداف' : ' هدف'); };
    if (e.attack) items.push('<div class="fb-stat"><span class="fb-stat-k">أقوى هجوم</span><span class="fb-stat-v">' + esc(e.attack.ar) + '</span><span class="fb-stat-n">' + gw(e.attack.value) + '</span></div>');
    if (e.defence) items.push('<div class="fb-stat"><span class="fb-stat-k">أقوى دفاع</span><span class="fb-stat-v">' + esc(e.defence.ar) + '</span><span class="fb-stat-n">' + gw(e.defence.value) + ' عليه</span></div>');
    if (e.star) items.push('<div class="fb-stat"><span class="fb-stat-k">نجم الجولة <span class="fb-stat-tag">محسوب</span></span><span class="fb-stat-v">' + esc(e.star.ar) + '</span><span class="fb-stat-n">فاز ' + e.star.gf + '-' + e.star.ga + ' على ' + esc(e.star.opp) + '</span></div>');
    var html = '';
    if (items.length) html += '<h3 class="fb-sec">أرقام البطولة</h3><div class="fb-stats">' + items.join('') + '</div>';
    if (e.form && e.form.length) {
      html += '<h3 class="fb-sec">فورمة آخر 5 ماتشات <span class="fb-sec-sub">محسوبة من النتايج</span></h3><div class="fb-formlist">' +
        e.form.map(function (f) { return '<div class="fb-formrow">' + crest(f.badge, f.ar) + '<span class="fb-tname-sm">' + esc(f.ar) + '</span>' + formChips(f.form) + '<span class="fb-fpts">' + f.pts + ' نقطة</span></div>'; }).join('') +
        '</div>';
    }
    return html;
  }

  function renderBotola(d) {
    if (d && d.loading) {
      $('fb-body').innerHTML = '<div id="mv-msg">كنجيب مباريات البطولة المغربية...<br><span class="fb-hint">أول مرة كتاخد شي دقيقة.</span></div>';
      schedulePoll();
      return;
    }
    if (!d || !d.standings || !d.standings.length) {
      $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو البطولة المغربية دابا.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
      var b0 = $('fb-retry'); if (b0) b0.onclick = function () { load(); };
      return;
    }
    lastData = d;
    var html = '<div class="fb-hero"><div class="fb-hero-row"><span class="fb-round">الجولة ' + esc(d.round) + '</span><span class="fb-season">' + esc(d.season) + '</span></div>' +
      '<h2 class="fb-hero-title">البطولة المغربية</h2></div>';
    var cur = d.current || [];
    html += '<h3 class="fb-sec">مباريات الجولة ' + esc(d.round) + '</h3>';
    html += cur.length ? cur.map(matchCard).join('') : '<div class="fb-empty">ما كاينش مباريات مبرمجة فهاد الجولة دابا.</div>';
    var rounds = d.rounds || [];
    if (rounds.length) {
      if (!selRound) selRound = rounds[0].round;
      var pick = rounds.find(function (x) { return x.round === selRound; }) || rounds[0];
      html += '<h3 class="fb-sec">نتايج الدورات <span class="fb-sec-sub">دوس على الدورة</span></h3>';
      html += '<div class="fb-chips fb-rounds">' + rounds.map(function (x) {
        return '<button type="button" class="fb-chip' + (x.round === pick.round ? ' on' : '') + '" data-round="' + x.round + '">' + x.round + '</button>';
      }).join('') + '</div>';
      html += pick.matches.filter(function (m) { return m.played; }).map(matchCard).join('');
    }
    html += extrasHtml(d.extras);
    html += '<h3 class="fb-sec">الترتيب</h3>' + tableHtml(d.standings);
    html += '<div class="fb-sum"><h3 class="fb-sec">شنو كاين فالبطولة</h3><p class="fb-sum-text" id="fb-sum-text">كنكتب ملخص بالدارجة...</p></div>';
    html += '<p class="fb-credit" dir="ltr">Data: TheSportsDB · ESPN</p>';
    $('fb-body').innerHTML = html;
    loadSummary();
  }

  function matchDetail(d) {
    var m = d.match, h = d.home, a = d.away;
    var html = '<button type="button" class="fb-backbtn" id="fb-mback">‹ رجوع للمباريات</button>';
    html += '<div class="fb-hero fb-hero-match"><div class="fb-hero-row"><span class="fb-round">الجولة ' + esc(m.round || '') + '</span><span class="fb-season">' + whenLabel(m.date, m.time) + '</span></div>' +
      '<div class="fb-mh">' +
        '<div class="fb-mh-side">' + crest(m.hb, m.homeAr) + '<span class="fb-mh-name">' + esc(m.homeAr) + '</span></div>' +
        '<div class="fb-mh-mid">' + (m.played ? '<span class="fb-mh-score">' + esc(m.hs) + ' - ' + esc(m.as) + '</span><span class="fb-mh-sub">سالاو</span>' : '<span class="fb-mh-vs">VS</span><span class="fb-mh-sub">' + esc(m.time || '') + '</span>') + '</div>' +
        '<div class="fb-mh-side">' + crest(m.ab, m.awayAr) + '<span class="fb-mh-name">' + esc(m.awayAr) + '</span></div>' +
      '</div></div>';
    function row(label, hv, av) { return '<div class="fb-cmp"><span class="fb-cmp-v">' + hv + '</span><span class="fb-cmp-k">' + label + '</span><span class="fb-cmp-v">' + av + '</span></div>'; }
    html += '<h3 class="fb-sec">الترتيب</h3><div class="fb-cmps">' +
      row('المركز', h ? h.rank : '-', a ? a.rank : '-') +
      row('النقط', h ? h.pts : '-', a ? a.pts : '-') +
      row('لعب', h ? h.played : '-', a ? a.played : '-') +
      row('له', h ? h.gf : '-', a ? a.gf : '-') +
      row('عليه', h ? h.ga : '-', a ? a.ga : '-') +
      '</div>';
    html += '<h3 class="fb-sec">آخر 5 ماتشات</h3><div class="fb-cmps">' +
      '<div class="fb-cmp"><span class="fb-cmp-v">' + formChips((d.homeForm || []).map(function (x) { return x.r; }).join('')) + '</span><span class="fb-cmp-k">' + esc(m.homeAr) + '</span><span class="fb-cmp-v">' + formChips((d.awayForm || []).map(function (x) { return x.r; }).join('')) + '</span></div>' +
      '</div>';
    if ((d.h2h || []).length) {
      html += '<h3 class="fb-sec">مواجهات هاد الموسم</h3><div class="fb-h2h">' + d.h2h.map(function (x) {
        return '<div class="fb-h2h-row"><span>' + esc(x.homeAr) + '</span><span class="fb-h2h-sc">' + esc(x.hs) + ' - ' + esc(x.as) + '</span><span>' + esc(x.awayAr) + '</span></div>';
      }).join('') + '</div>';
    } else {
      html += '<h3 class="fb-sec">مواجهات هاد الموسم</h3><div class="fb-empty">ما تلعبو حتى مرة هاد الموسم.</div>';
    }
    html += '<div class="fb-sum"><h3 class="fb-sec">قراية الماتش</h3><p class="fb-sum-text">' + (d.read ? esc(d.read) : 'كنكتب القراية بالدارجة...') + '</p></div>';
    html += '<p class="fb-credit" dir="ltr">Data: TheSportsDB</p>';
    html += '<div class="fb-spacer" aria-hidden="true"></div>';
    $('fb-body').innerHTML = html;
    var b = $('fb-mback'); if (b) b.onclick = function () { openMatch = null; if (lastData) renderBotola(lastData); else load(); };
  }

  function openMatchDetail(id) {
    openMatch = id;
    $('fb-body').innerHTML = '<div id="mv-msg">كنجيب تفاصيل الماتش...</div>';
    var my = ++seq;
    fetch('/api/football/botola/match?id=' + encodeURIComponent(id)).then(function (r) { return r.json(); }).then(function (d) {
      if (my !== seq) return;
      if (d && d.match) matchDetail(d);
      else { $('fb-body').innerHTML = '<div id="mv-msg">ما لقيتش تفاصيل هاد الماتش.</div>'; openMatch = null; }
    }).catch(function () {
      if (my !== seq) return;
      $('fb-body').innerHTML = '<div id="mv-msg">تفاصيل الماتش ما جاوش دابا.</div>';
    });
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
      var el = $('fb-sum-text'); if (!el) return;
      if (j && j.summary) { el.textContent = j.summary; return; }
      setTimeout(function () { if (my === seq) loadSummary(); }, 4000);
    }).catch(function () {
      var box = $('fb-sum'); if (box) box.style.display = 'none';
    });
  }

  function loadBotola(quiet) {
    var my = ++seq;
    openMatch = null;
    if (!quiet) $('fb-body').innerHTML = '<div id="mv-msg">كنجيب البطولة المغربية...</div>';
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
  function datesStr() { var d = new Date(); d.setDate(d.getDate() + curDay); var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2); return '' + y + m + dd; }
  function dayLabel() { return curDay === -1 ? 'أمس' : (curDay === 0 ? 'اليوم' : 'غداً'); }
  function espnCard(m) {
    var badge = m.live ? '<span class="fb-tag fb-live">دابا ' + esc(m.status) + '</span>' : (m.done ? '<span class="fb-tag fb-tag-done">سالاو</span>' : '<span class="fb-tag">' + esc(m.time) + '</span>');
    var s1 = (m.home.score != null) ? esc(m.home.score) : '';
    var s2 = (m.away.score != null) ? esc(m.away.score) : '';
    return '<div class="fb-card"><div class="fb-card-top"><span class="fb-when">' + esc(dayLabel()) + '</span>' + badge + '</div>' +
      '<div class="fb-line">' + (m.home.logo ? '<img class="fb-crest" src="' + esc(m.home.logo) + '" alt="" loading="lazy">' : '<span class="fb-mono">' + esc(mono(m.home.name)) + '</span>') + '<span class="fb-tname">' + esc(m.home.name) + '</span><span class="fb-goals">' + s1 + '</span></div>' +
      '<div class="fb-line">' + (m.away.logo ? '<img class="fb-crest" src="' + esc(m.away.logo) + '" alt="" loading="lazy">' : '<span class="fb-mono">' + esc(mono(m.away.name)) + '</span>') + '<span class="fb-tname">' + esc(m.away.name) + '</span><span class="fb-goals">' + s2 + '</span></div>' +
    '</div>';
  }
  // ترتيب الدوري (الدوريات الأجنبية من ESPN)
  function loadTable(my) {
    var slot = $('fb-table-slot');
    if (!slot) return;
    slot.innerHTML = '<div id="mv-msg">كنجيب الترتيب...</div>';
    fetch('/api/football/table?league=' + encodeURIComponent(curLeague))
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error('x'); return j; }); })
      .then(function (d) {
        if (my !== seq) return;
        var s2 = $('fb-table-slot');
        if (!s2) return;
        if (!d || !d.rows || !d.rows.length) { s2.innerHTML = ''; return; }
        s2.innerHTML = '<h3 class="fb-sec">ترتيب ' + esc(d.name || '') + '</h3>' + tableHtml(d.rows);
      })
      .catch(function () { var s3 = $('fb-table-slot'); if (s3) s3.innerHTML = ''; });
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
        if (!ev.length) { $('fb-body').innerHTML = head + '<div class="fb-empty">ما كاين حتى مباراة فهاد الدوري ' + esc(dayLabel()) + '.</div><div id="fb-table-slot"></div><p class="fb-credit" dir="ltr">Data: ESPN</p><div class="fb-spacer" aria-hidden="true"></div>'; loadTable(my); return; }
        $('fb-body').innerHTML = head + ev.map(espnCard).join('') + '<div id="fb-table-slot"></div><p class="fb-credit" dir="ltr">Data: ESPN</p><div class="fb-spacer" aria-hidden="true"></div>';
        loadTable(my);
        var hasLive = ev.some(function (m) { return m.live; });
        if (timer) { clearInterval(timer); timer = null; }
        if (hasLive) timer = setInterval(function () { if (!$('fb-view').hidden) loadEspn(); }, 60000);
      })
      .catch(function () {
        if (my !== seq) return;
        $('fb-body').innerHTML = '<div id="mv-msg">ما قدرناش نجيبو المباريات.<br><br><button type="button" class="primary" id="fb-retry">عاود</button></div>';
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
    $('fb-body').addEventListener('click', function (e) {
      var rb = e.target.closest ? e.target.closest('[data-round]') : null;
      if (rb) { selRound = +rb.getAttribute('data-round'); if (lastData) { renderBotola(lastData); window.scrollTo(0, 0); } return; }
      var card = e.target.closest ? e.target.closest('[data-match]') : null;
      if (card) openMatchDetail(card.getAttribute('data-match'));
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
