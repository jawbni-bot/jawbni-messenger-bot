// تبويب الطقس: المدن محلية، والبيانات من /api/weather (MET Norway)
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var CITIES = [
    ['الدار البيضاء', 'Casablanca', 33.5731, -7.5898], ['الرباط', 'Rabat', 34.0209, -6.8416], ['مراكش', 'Marrakech', 31.6295, -7.9811],
    ['فاس', 'Fes', 34.0331, -5.0003], ['طنجة', 'Tangier', 35.7595, -5.834], ['أكادير', 'Agadir', 30.4278, -9.5981],
    ['مكناس', 'Meknes', 33.8935, -5.5473], ['وجدة', 'Oujda', 34.6867, -1.9114], ['القنيطرة', 'Kenitra', 34.261, -6.5802],
    ['تطوان', 'Tetouan', 35.5785, -5.3684], ['سلا', 'Sale', 34.0531, -6.7985], ['المحمدية', 'Mohammedia', 33.6866, -7.383],
    ['الجديدة', 'El Jadida', 33.2316, -8.5007], ['بني ملال', 'Beni Mellal', 32.3373, -6.3498], ['الناظور', 'Nador', 35.174, -2.9287],
    ['تازة', 'Taza', 34.21, -4.01], ['خريبكة', 'Khouribga', 32.8811, -6.9063], ['سطات', 'Settat', 33.001, -7.6166],
    ['برشيد', 'Berrechid', 33.2655, -7.5871], ['العرائش', 'Larache', 35.1932, -6.1557], ['الحسيمة', 'Al Hoceima', 35.2517, -3.9372],
    ['الصويرة', 'Essaouira', 31.5085, -9.7595], ['آسفي', 'Safi', 32.2994, -9.2372], ['ورزازات', 'Ouarzazate', 30.9335, -6.937],
    ['الرشيدية', 'Errachidia', 31.9314, -4.4244], ['زاكورة', 'Zagora', 30.3324, -5.8385], ['تنغير', 'Tinghir', 31.5147, -5.5328],
    ['مرزوكة', 'Merzouga', 31.0802, -4.0133], ['العيون', 'Laayoune', 27.1253, -13.1625], ['الداخلة', 'Dakhla', 23.6848, -15.958],
    ['كلميم', 'Guelmim', 28.987, -10.0574], ['طانطان', 'Tan-Tan', 28.438, -11.1032], ['سيدي إفني', 'Sidi Ifni', 29.3797, -10.1731],
    ['تارودانت', 'Taroudant', 30.4703, -8.877], ['إفران', 'Ifrane', 33.5228, -5.1106], ['أزرو', 'Azrou', 33.4342, -5.2211],
    ['شفشاون', 'Chefchaouen', 35.1688, -5.2636], ['وزان', 'Ouezzane', 34.7969, -5.5788], ['الخميسات', 'Khemisset', 33.8244, -6.0661],
    ['سيدي قاسم', 'Sidi Kacem', 34.2214, -5.7077], ['بركان', 'Berkane', 34.92, -2.32], ['الفقيه بن صالح', 'Fkih Ben Salah', 32.5, -6.69]
  ];
  var QUICK = [0, 1, 2, 3, 4, 5, 6, 7];
  var cur = 0, loaded = 0, seq = 0, last = null, nf = false;
  try { var sv = parseInt(localStorage.getItem('jawbni-wx-city'), 10); if (sv >= 0 && sv < CITIES.length) cur = sv; } catch (e) {}

  var norm = function (s) {
    return String(s).toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s\-]+/g, ' ').trim();
  };

  // أيقونات SVG ديالنا
  var CL = '<path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8.8 4.6 4.6 0 0 0 7 18z" fill="#c9d4f5" stroke="#8c98c4" stroke-width=".7"/>';
  var CLD = '<path d="M7 18h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 8.8 4.6 4.6 0 0 0 7 18z" fill="#8c98c4"/>';
  var SUN = '<circle cx="12" cy="12" r="4.4" fill="#ffc94d"/><g stroke="#ffc94d" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5"/></g>';
  var MOON = '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z" fill="#b8a9ff" stroke="#8d7de0" stroke-width=".6"/>';
  var DROPS = function (n, c) { var o = ''; for (var i = 0; i < n; i++) o += '<path d="M' + (8 + i * 4) + ' 19.5l-1 2.6" stroke="' + (c || '#22d3a5') + '" stroke-width="1.9" stroke-linecap="round"/>'; return o; };
  var SNOW = '<g stroke="#e8f3ff" stroke-width="1.7" stroke-linecap="round"><path d="M8 20h.01M12 21h.01M16 20h.01M10 22.3h.01M14 22.3h.01"/></g>';
  var BOLT = '<path d="M12.6 13.5 10 18h2.4l-1 4 3.8-5.4h-2.4l1.2-3.1z" fill="#ffc94d"/>';
  var FOG = '<g stroke="#c9d4f5" stroke-width="2" stroke-linecap="round"><path d="M4 10h13M6 14h14M4 18h12"/></g>';
  function icon(code) {
    var base = String(code || '').replace(/_(day|night|polartwilight)$/, ''), night = /_night$/.test(code || '');
    var body, isRain = /rain|drizzle/.test(base), heavy = /heavy/.test(base), shower = /showers/.test(base);
    var thunder = /thunder/.test(base), snow = /snow/.test(base), sleet = /sleet/.test(base);
    if (base === 'clearsky') body = night ? MOON : SUN;
    else if (base === 'fair') body = night ? '<g transform="translate(-2 -2) scale(.85)">' + MOON + '</g>' + '<g transform="translate(5 8) scale(.65)">' + CL + '</g>' : '<g transform="translate(-2 -2) scale(.85)">' + SUN + '</g>' + '<g transform="translate(5 8) scale(.65)">' + CL + '</g>';
    else if (base === 'partlycloudy') body = (night ? '<g transform="translate(-3 -3) scale(.75)">' + MOON + '</g>' : '<g transform="translate(-3 -3) scale(.75)">' + SUN + '</g>') + '<g transform="translate(2 3) scale(.85)">' + CL + '</g>';
    else if (base === 'fog') body = FOG;
    else if (base === 'cloudy') body = CL;
    else if (thunder) body = (isRain || shower || !snow ? CLD : CLD) + BOLT + (snow ? SNOW : DROPS(2, '#22d3a5'));
    else if (snow) body = CL + SNOW;
    else if (sleet) body = CL + DROPS(2, '#22d3a5') + SNOW;
    else if (isRain || shower) body = (heavy ? CLD : CL) + DROPS(heavy ? 3 : (/light/.test(base) ? 1 : 2), '#22d3a5');
    else body = CL;
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }
  var DESC = { clearsky: 'السما صافية', fair: 'صافية شوية', partlycloudy: 'شوية د السحاب', cloudy: 'سحاب', fog: 'ضباب' };
  function desc(code) {
    var b = String(code || '').replace(/_(day|night|polartwilight)$/, '');
    if (DESC[b]) return DESC[b];
    var th = /thunder/.test(b) ? ' مع رعد' : '';
    if (/snow/.test(b)) return /light/.test(b) ? 'تلج خفيف' + th : /heavy/.test(b) ? 'تلج بزاف' + th : 'تلج' + th;
    if (/sleet/.test(b)) return 'شتا وتلج' + th;
    if (/showers/.test(b)) return /heavy/.test(b) ? 'شتا قوية بالزخات' + th : /light/.test(b) ? 'شتا خفيفة بالزخات' + th : 'شتا بالزخات' + th;
    if (/rain|drizzle/.test(b)) return /heavy/.test(b) ? 'شتا قوية' + th : /light/.test(b) ? 'شتا خفيفة' + th : 'شتا' + th;
    return 'سحاب';
  }
  var DAYS = ['الحد', 'التنين', 'التلات', 'لاربعا', 'الخميس', 'الجمعة', 'السبت'];
  function ymd(d) { return d.date; }
  function dayName(date, i) {
    if (i === 0) return 'اليوم'; if (i === 1) return 'غدا';
    var p = date.split('-'); return DAYS[new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).getUTCDay()];
  }
  function hourLabel(ts) {
    try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Casablanca', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ts)); }
    catch (e) { var d = new Date(ts + 3600e3); return ('0' + d.getUTCHours()).slice(-2) + ':00'; }
  }
  var N = function (x) { return String(x).replace('-', '\u2212'); };
  function rainTxt(mm) { return mm >= 0.3 ? 'شتا' : ''; }

  function renderChips() {
    var h = '';
    QUICK.forEach(function (i) { h += '<button type="button" data-i="' + i + '"' + (i === cur ? ' class="on"' : '') + '>' + CITIES[i][0] + '</button>'; });
    if (QUICK.indexOf(cur) < 0) h = '<button type="button" data-i="' + cur + '" class="on">' + CITIES[cur][0] + '</button>' + h;
    $('wx-chips').innerHTML = h;
  }
  function pick(i) {
    cur = i; try { localStorage.setItem('jawbni-wx-city', String(i)); } catch (e) {}
    nf = false; $('wx-q').value = ''; $('wx-res').hidden = true; renderChips(); load();
  }
  var VI = {
    rain: ['#22d3a5', '<path d="M12 3a9 9 0 0 0-9 9h18a9 9 0 0 0-9-9zM12 12v6a2 2 0 0 1-4 0"/>'],
    ok: ['#22d3a5', '<path d="M5 12.5l5 5 9-10"/>'],
    cold: ['#5aa7ff', '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>'],
    mild: ['#22d3a5', '<circle cx="12" cy="12" r="9"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2M9 9.5h.01M15 9.5h.01"/>'],
    good: ['#22d3a5', '<circle cx="12" cy="12" r="9"/><path d="M8 14s1.5 2.5 4 2.5 4-2.5 4-2.5M9 9.5h.01M15 9.5h.01"/>'],
    hot: ['#ff9f43', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7L7 17M17 7l1.7-1.7"/>'],
    wind: ['#8c98c4', '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h8"/>']
  };
  function vicon(k) { var o = VI[k] || VI.ok; return '<svg viewBox="0 0 24 24" fill="none" stroke="' + o[0] + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + o[1] + '</svg>'; }
  function verdict(d) {
    var c = d.cur, L = [], i, rainIdx = -1, h = d.hourly;
    for (i = 0; i < Math.min(h.length, 12); i++) { if (h[i].rain >= 0.3 || /rain|sleet|snow|drizzle|showers|thunder/.test(h[i].sym)) { rainIdx = i; break; } }
    if (rainIdx === 0) L.push(['rain', 'كتشتي دابا، خود معاك المضلة']);
    else if (rainIdx > 0) L.push(['rain', 'غادي تشتي من بعد ' + (rainIdx === 1 ? 'ساعة' : rainIdx === 2 ? 'جوج د الساعات' : rainIdx + ' د الساعات') + '، خود المضلة معاك']);
    else if (d.daily[1] && d.daily[1].rain >= 1) L.push(['rain', 'دابا ما كتشتيش، ولكن غدا غادي تشتي']);
    else L.push(['ok', 'ما غاديش تشتي فهاد الساعات']);
    var f = c.feels;
    if (f <= 8) L.push(['cold', 'بارد بزاف، لبس مزيان']);
    else if (f <= 14) L.push(['cold', 'بارد، خود معاك جاكيطة']);
    else if (f <= 19) L.push(['mild', 'الجو معتدل شوية، شي جاكيطة خفيفة وصافي']);
    else if (f <= 26) L.push(['good', 'الجو زوين']);
    else if (f <= 32) L.push(['hot', 'سخون، لبس خفيف وشرب الما بزاف']);
    else L.push(['hot', 'سخون بزاف، بعد من الشمس وشرب الما بزاف']);
    if (c.wind >= 45) L.push(['wind', 'الريح قوية، دير بالك فالطريق']);
    return L;
  }
  function render(d) {
    var c = d.cur, city = CITIES[cur];
    var h = '<div class="glass wx-hero"><div class="wx-city">' + city[0] + '</div><div class="wx-main">' + icon(c.sym) + '<div class="wx-temp">' + N(Math.round(c.t)) + '°</div></div>' +
      '<div class="wx-desc">' + desc(c.sym) + '</div></div>';
    h += '<div class="glass wx-sec wx-verd">';
    verdict(d).forEach(function (v) { h += '<div class="wx-v"><span class="e">' + vicon(v[0]) + '</span><span>' + v[1] + '</span></div>'; });
    h += '</div>';
    h += '<div class="glass wx-sec"><h3>الساعات الجايين</h3><div id="wx-hours">';
    d.hourly.forEach(function (x, i) {
      h += '<div class="wx-h"><div class="hr">' + (i === 0 ? 'دابا' : hourLabel(x.ts)) + '</div>' + icon(x.sym) + '<div class="t">' + N(Math.round(x.t)) + '°</div><div class="r">' + rainTxt(x.rain) + '</div></div>';
    });
    h += '</div></div>';
    h += '<div class="glass wx-sec"><h3>الأيام الجايين</h3>';
    d.daily.forEach(function (x, i) {
      h += '<div class="wx-d"><span class="n">' + dayName(x.date, i) + '</span>' + icon(x.sym) + '<span class="ds">' + desc(x.sym) + '</span><span class="hi">' + N(x.max) + '°</span><span class="lo">' + N(x.min) + '°</span></div>';
    });
    h += '</div>';
    var now = d._at || new Date();
    var a = d.hourly.map(function (x) { return x.t; });
    h += '<button type="button" id="wx-tog" class="lnk wx-tog">تفاصيل أكثر</button><div id="wx-more" hidden><div class="wx-grid">' +
      '<div><div class="in"><span>كيحس بيه بحال</span><b>' + N(Math.round(c.feels)) + '°</b></div></div>' +
      '<div><div class="in"><span>الريح</span><b>' + c.wind + ' كم/س</b></div></div>' +
      '<div><div class="in"><span>الرطوبة</span><b>' + c.hum + '%</b></div></div>' +
      '<div><div class="in"><span>السحاب</span><b>' + c.cloud + '%</b></div></div>' +
      '<div><div class="in"><span>شتا هاد الساعة</span><b>' + c.rain + ' ملم</b></div></div>' +
      '<div><div class="in"><span>24 ساعة الجايين</span><b>' + N(Math.round(Math.min.apply(null, a))) + '° / ' + N(Math.round(Math.max.apply(null, a))) + '°</b></div></div></div>' +
      '<p class="wx-credit">«كيحس بيه» تقريبي · ملم = كمية الشتا</p></div>' +
      '<p class="wx-credit wx-upd">آخر تحديث: ' + N(('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2)) + '</p>' +
      '<p class="wx-credit" dir="ltr">Data: MET Norway / yr.no</p>';
    $('wx-body').innerHTML = h;
    $('wx-tog').onclick = function () { var m = $('wx-more'); m.hidden = !m.hidden; this.textContent = m.hidden ? 'تفاصيل أكثر' : 'خبي التفاصيل'; };
  }
  function load() {
    var my = ++seq, c = CITIES[cur];
    $('wx-body').innerHTML = '<div id="wx-msg">كنجيب الطقس...</div>';
    fetch('/api/weather?lat=' + c[2] + '&lon=' + c[3]).then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'err'); return j; }); })
      .then(function (d) { if (!d || !d.cur || !d.daily || !d.daily.length || !d.hourly || !d.hourly.length) throw new Error('empty'); if (my === seq) { d._at = new Date(); last = { d: d, i: cur }; nf = false; render(d); loaded = Date.now(); } })
      .catch(function (e) { if (my === seq) { last = null; nf = false; } if (my === seq) $('wx-body').innerHTML = '<div id="wx-msg">' + (e.message && /[\u0600-\u06FF]/.test(e.message) ? e.message : 'ما قدرناش نجيبو الطقس. تأكد من الإنترنت وعاود.') + '<br><br><button type="button" class="primary" id="wx-retry">عاود</button></div>'; if ($('wx-retry')) $('wx-retry').onclick = load; });
  }
  function restore() {
    if (!nf) return; nf = false;
    if (last && last.i === cur) render(last.d); else load();
  }
  function search() {
    var raw = $('wx-q').value, q = norm(raw), ul = $('wx-res');
    if (!q) { ul.hidden = true; restore(); return; }
    var m = [];
    CITIES.forEach(function (c, i) { if (norm(c[0]).indexOf(q) >= 0 || norm(c[1]).indexOf(q) >= 0) m.push(i); });
    if (!m.length) {
      ul.hidden = true; ul.innerHTML = ''; nf = true; seq++;
      var h = '<div id="wx-msg"><b>ما لقيناش «' + raw.replace(/[<>&"]/g, '') .slice(0, 30) + '» فاللائحة.</b><br>تأكد من الكتابة، ولا جرب أقرب مدينة كبيرة. هادو شي مدن:<div class="wx-sug">';
      QUICK.forEach(function (i) { h += '<button type="button" data-wxi="' + i + '">' + CITIES[i][0] + '</button>'; });
      $('wx-body').innerHTML = h + '</div></div>';
      return;
    }
    restore();
    ul.innerHTML = m.slice(0, 8).map(function (i) { return '<li data-i="' + i + '"><span>' + CITIES[i][0] + '</span><small>' + CITIES[i][1] + '</small></li>'; }).join('');
    ul.hidden = false;
  }
  var inited = false;
  function init() {
    if (inited) return; inited = true;
    $('wx-back').onclick = function () { var t = document.getElementById('tab-chat'); if (t) t.click(); };
    $('wx-q').oninput = search;
    $('wx-body').addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('button[data-wxi]') : null; if (b) pick(+b.getAttribute('data-wxi')); });
    $('wx-form').onsubmit = function (e) { e.preventDefault(); search(); var f = $('wx-res').hidden ? null : $('wx-res').querySelector('li[data-i]'); if (f) pick(+f.getAttribute('data-i')); };
    $('wx-res').onclick = function (e) { var li = e.target.closest ? e.target.closest('li[data-i]') : null; if (li) pick(+li.getAttribute('data-i')); };
    $('wx-chips').onclick = function (e) { var b = e.target.closest ? e.target.closest('button[data-i]') : null; if (b) pick(+b.getAttribute('data-i')); };
    renderChips();
  }
  window.jawbniWx = { show: function () { init(); if (!loaded || Date.now() - loaded > 10 * 60e3) load(); } };
})();
