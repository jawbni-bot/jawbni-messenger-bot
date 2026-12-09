'use strict';
// الشات كيجاوب بنفسو على أسئلة الطقس: كيجيب نفس معطيات تبويب الطقس (MET Norway) ويعطيها للبوت كمعلومات حقيقية.
const { getWeather } = require('./weather');
const CITIES = [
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
const ALIAS = { 'كازا': 0, 'casa': 0, 'البيضاء': 0, 'الدار البيضا': 0, 'طنجه': 4, 'tanja': 4, 'tanger': 4, 'مراكش': 2, 'marrakesh': 2, 'agadir': 5, 'fes': 3, 'fez': 3, 'meknes': 6, 'oujda': 7, 'rabat': 1 };
const norm = (s) => String(s || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s\-]+/g, ' ').trim();
const NC = CITIES.map((c) => [norm(c[0]), norm(c[1])]);

const WX_WORDS = /(طقس|الجو|جو |تشتي|تشتا|شتا|الشتا|مطر|تمطر|حراره|الحرار|درجه|الدرجات|برد|بارد|سخون|سخونه|الريح|ريح|تلج|ضباب|مضله|المضله|كاين شمس|weather|meteo|temps|pluie|rain|temperature|forecast)/;
const APP_Q = /(فالتطبيق|فالموقع|هاد التطبيق|الميزه|ميزه|الخاصيه|خاصيه|شنو كدير|شنو تقدر|شنو كتقدر|واش كاين الطقس|كاين الطقس فال|tabويب|تبويب)/;

function isWeatherQuestion(text) {
  const t = norm(text);
  if (!WX_WORDS.test(t)) return false;
  if (APP_Q.test(t) && !/(دابا|غدا|شحال|تشتي|درجه|حراره)/.test(t)) return false;
  return true;
}
function findCity(text) {
  const t = ' ' + norm(text) + ' ';
  let best = -1, bl = 0;
  NC.forEach((n, i) => { for (const nm of n) { if (nm && t.includes(nm) && nm.length > bl) { best = i; bl = nm.length; } } });
  for (const k of Object.keys(ALIAS)) { const nk = norm(k); if (t.includes(nk) && nk.length > bl) { best = ALIAS[k]; bl = nk.length; } }
  return best;
}

const DESC = { clearsky: 'السما صافية', fair: 'صافية شوية', partlycloudy: 'شوية د السحاب', cloudy: 'سحاب', fog: 'ضباب' };
function desc(code) {
  const b = String(code || '').replace(/_(day|night|polartwilight)$/, '');
  if (DESC[b]) return DESC[b];
  const th = /thunder/.test(b) ? ' مع رعد' : '';
  if (/snow/.test(b)) return /light/.test(b) ? 'تلج خفيف' + th : /heavy/.test(b) ? 'تلج بزاف' + th : 'تلج' + th;
  if (/sleet/.test(b)) return 'شتا وتلج' + th;
  if (/showers/.test(b)) return /heavy/.test(b) ? 'شتا قوية بالزخات' + th : /light/.test(b) ? 'شتا خفيفة بالزخات' + th : 'شتا بالزخات' + th;
  if (/rain|drizzle/.test(b)) return /heavy/.test(b) ? 'شتا قوية' + th : /light/.test(b) ? 'شتا خفيفة' + th : 'شتا' + th;
  return 'سحاب';
}
const DAYS = ['الحد', 'التنين', 'التلات', 'لاربعا', 'الخميس', 'الجمعة', 'السبت'];
const DAYN = DAYS.map(norm).concat(['الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء']);
function dayIdxOf(date) { const p = date.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).getUTCDay(); }
function dayName(date, i) { if (i === 0) return 'اليوم'; if (i === 1) return 'غدا'; return DAYS[dayIdxOf(date)]; }
function feelWord(f) {
  if (f <= 8) return 'بارد بزاف، لبس مزيان';
  if (f <= 14) return 'بارد، خود معاك جاكيطة';
  if (f <= 19) return 'الجو معتدل شوية، شي جاكيطة خفيفة وصافي';
  if (f <= 26) return 'الجو زوين';
  if (f <= 32) return 'سخون، لبس خفيف وشرب الما بزاف';
  return 'سخون بزاف، بعد من الشمس وشرب الما بزاف';
}
function nowVerdict(d) {
  const c = d.cur, h = d.hourly; let ri = -1;
  for (let i = 0; i < Math.min(h.length, 12); i++) { if (h[i].rain >= 0.3 || /rain|sleet|snow|drizzle|showers|thunder/.test(h[i].sym)) { ri = i; break; } }
  const L = [];
  if (ri === 0) L.push('كتشتي دابا، خود معاك المضلة');
  else if (ri > 0) L.push('غادي تشتي من بعد ' + (ri === 1 ? 'ساعة' : ri === 2 ? 'جوج د الساعات' : ri + ' د الساعات') + '، خود المضلة معاك');
  else if (d.daily[1] && d.daily[1].rain >= 1) L.push('دابا ما كتشتيش، ولكن غدا غادي تشتي');
  else L.push('ما غاديش تشتي فهاد الساعات');
  L.push(feelWord(c.feels));
  if (c.wind >= 45) L.push('الريح قوية، دير بالك فالطريق');
  return L;
}
function rainWord(mm) { return mm >= 1 ? 'غادي تشتي (' + mm + ' ملم)' : mm >= 0.3 ? 'يمكن شوية د الشتا (' + mm + ' ملم)' : 'ما غاديش تشتي'; }

function targetDays(text, daily) {
  const t = norm(text);
  if (/(بعد غد|بعد غدا|apres demain)/.test(t)) return [2];
  if (/(السيمانه|الاسبوع|الايام|الجايين|هاد الايام|semaine|week)/.test(t)) return [0, 1, 2, 3, 4];
  if (/(غدا|غد |غدا|ghda|ghadda|demain|tomorrow)/.test(t + ' ')) return [1];
  for (let i = 0; i < daily.length; i++) { const dn = norm(DAYS[dayIdxOf(daily[i].date)]); if (new RegExp('(^| |ل|ف|ي)' + dn + '( |$)').test(t) && i > 0) return [i]; }
  for (const alt of [['الاحد', 0], ['الاثنين', 1], ['الثلاثاء', 2], ['الاربعاء', 3]]) { if (t.includes(alt[0])) { const i = daily.findIndex((x, k) => k > 0 && dayIdxOf(x.date) === alt[1]); if (i > 0) return [i]; } }
  return [0];
}

// كيرجع نص كيتزاد فالـ system prompt، ولا '' إلا ماكانش سؤال طقس
async function weatherContext(history, prefIdx) {
  const last = Array.isArray(history) && history.length ? history[history.length - 1] : null;
  if (!last || last.role !== 'user' || typeof last.content !== 'string') return '';
  const text = last.content.slice(0, 600);
  // نحافظو على المدينة: إلا ما تذكرتش فهاد السؤال، نقلبو فالسؤال السابق
  let ci = findCity(text), named = ci >= 0;
  const prev = Array.isArray(history) ? history.slice(-6, -1).reverse().find((m) => m && m.role === 'user' && typeof m.content === 'string' && isWeatherQuestion(m.content)) : null;
  if (!isWeatherQuestion(text)) {
    // سؤال متابعة قصير ("وغدا؟" "وفمراكش؟") بعد سؤال طقس
    if (!(prev && text.length <= 40 && /(غدا|غد|مراكش|فاس|طنجه|البيضاء|اكادير|الرباط|وفين|و ف|وف)/.test(norm(text) + ' ' + (ci >= 0 ? 'x' : '')) || (prev && text.length <= 40 && ci >= 0))) return '';
  }
  let src = 'ذكرها المستعمل';
  if (ci < 0 && prev) { ci = findCity(prev.content); if (ci >= 0) src = 'من السؤال اللي قبل'; }
  if (ci < 0) { const p = parseInt(prefIdx, 10); if (p >= 0 && p < CITIES.length) { ci = p; src = 'آخر مدينة ختارها المستعمل فتبويب الطقس'; } }
  if (ci < 0) { ci = 0; src = 'مدينة افتراضية ماذكرهاش المستعمل'; }
  const c = CITIES[ci];
  let d;
  try { d = await getWeather(c[2], c[3]); } catch (e) {
    return '\n\n[طقس] حاولنا نجيبو معطيات الطقس الحقيقية ديال ' + c[0] + ' ولكن الخدمة ما جاوبتش دابا. قول للمستعمل بصراحة أنك ما قدرتيش تجيب الطقس دابا وأنو يعاود من بعد شوية (ولا يحل تبويب "الطقس"). ما تخترعش أرقام.';
  }
  const days = targetDays(text, d.daily);
  const cur = d.cur;
  let o = '\n\n[بيانات الطقس الحقيقية، من نفس مصدر تبويب الطقس (MET Norway). هادي معلومات مؤكدة]\n' +
    'المدينة: ' + c[0] + ' (' + src + ').\n' +
    'دابا: ' + Math.round(cur.t) + ' درجة، كيحس بيه بحال ' + Math.round(cur.feels) + '، ' + desc(cur.sym) + '، الريح ' + cur.wind + ' كم/س، الرطوبة ' + cur.hum + '%.\n' +
    'الخلاصة دابا (عبارات معتمدة): ' + nowVerdict(d).join(' / ') + '.\n' +
    'الأيام:\n' + d.daily.slice(0, 9).map((x, i) => '- ' + dayName(x.date, i) + ': من ' + x.min + ' ل ' + x.max + ' درجة، ' + desc(x.sym) + '، ' + rainWord(x.rain) + (x.wind >= 45 ? '، ريح قوية' : '')).join('\n') + '\n' +
    'اليوم/الأيام اللي سول عليهم المستعمل: ' + days.map((i) => (d.daily[i] ? dayName(d.daily[i].date, i) : '')).filter(Boolean).join('، ') + '.\n' +
    'قواعد الجواب: جاوب مباشرة وقصير (2 ل 4 سطور) بدارجة مغربية، بالأرقام اللي فوق بالضبط، وقول سمية المدينة. ما تقولش للمستعمل يحل تبويب الطقس. ما تخترعش أرقام ولا نسبة احتمال الشتا (ماكاينش، غير كمية الشتا بالملم). ' +
    'إلا سول على غدا ولا يوم آخر عطيه الدرجات الصغرى والكبرى والسما والشتا ديال داك النهار. استعمل العبارات المعتمدة للمضلة والجاكيطة. ' +
    'مهم: إلا سول المستعمل على مدينة خرى ماشي ' + c[0] + ' (ولا بلاد خارج المغرب ولا بلاصة ما كتعرفهاش) وهي ماشي فهاد الأرقام، ما تعطيهاش أرقام ' + c[0] + ' بحال ديالها: قول ليه بصراحة أنك ما كتعرفش الطقس ديال داك المكان وأنك كتغطي مدن المغرب الكبيرة والمتوسطة، واقترح أقرب مدينة كاينة.';
  return o;
}
module.exports = { weatherContext, isWeatherQuestion, findCity, CITIES };
