// iOS 12 وسفاري القديم: كنكشفو واش gap د flex خدام، وإلا لا كنزيدو كلاس nofgap (الستايل فالـCSS)
(function () { try { var d = document.createElement('div'); d.style.cssText = 'display:flex;flex-direction:column;gap:1px;position:absolute;visibility:hidden'; var a = document.createElement('i'), b = document.createElement('i'); a.style.height = b.style.height = '1px'; d.appendChild(a); d.appendChild(b); document.body.appendChild(d); var ok = d.offsetHeight === 3; document.body.removeChild(d); if (!ok || /[?&]nofgap/.test(location.search)) document.documentElement.className += ' nofgap'; } catch (e) {} })();
(function () {
  const IC = {"copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>", "newchat": "<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.4 2.6a2 2 0 0 1 3 3L12.4 14.6l-4 1 1-4Z\"/>", "chat": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\"/>", "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/><path d=\"M12 15V3\"/>", "send": "<path d=\"m22 2-7 20-4-9-9-4Z\"/><path d=\"M22 2 11 13\"/>", "phone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\"/><path d=\"M12 18h.01\"/>", "x": "<path d=\"M18 6 6 18M6 6l12 12\"/>", "alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "share": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><path d=\"m8.6 13.5 6.8 4M15.4 6.5l-6.8 4\"/>", "trash": "<path d=\"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6\"/>", "redo": "<path d=\"M3 12a9 9 0 0 1 15-6.7L21 8\"/><path d=\"M21 3v5h-5\"/>", "menu": "<path d=\"M4 6h16M4 12h16M4 18h10\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>"};
  const ic = (n) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
  const $ = (id) => document.getElementById(id);
  const msgsEl = $('msgs'), input = $('input'), sendBtn = $('send');
  // المحادثات المحفوظة (فالتليفون) + الذاكرة + إحصائيات الاستعمال للاقتراحات
  const uid = () => Math.random().toString(36).slice(2, 10);
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  // عداد مجهول: معرّف عشوائي فالتليفون، كيتبعت مرة فالنهار
  try {
    let did = localStorage.getItem('jawbni-did');
    if (!did) { did = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join(''); localStorage.setItem('jawbni-did', did); }
    const today = new Date().toISOString().slice(0, 10);
    if (localStorage.getItem('jawbni-ping') !== today) {
      fetch('/api/ping', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: did }) })
        .then((r) => { if (r.ok) localStorage.setItem('jawbni-ping', today); }).catch(() => {});
    }
  } catch (e) {}
  let convs = load('jawbni-convs', []), memory = load('jawbni-mem', []), usage = load('jawbni-use', {}), cur = null;
  try {
    const old = load('jawbni-history', []);
    if (old.length && !convs.length) convs.push({ id: uid(), title: (old[0].content || '').slice(0, 32), t: Date.now(), msgs: old });
    localStorage.removeItem('jawbni-history');
  } catch (e) {}
  // مسح المحادثات المكررة (نفس السؤال الأول والجواب قصير): كنخلي الأحدث
  try {
    const seen = new Set();
    convs = convs.filter((c) => {
      const fu = c.msgs && c.msgs[0] && c.msgs[0].role === 'user' ? c.msgs[0].content : null;
      if (!fu || c.msgs.length > 2) return true;
      const k = (c.mode || '') + '|' + fu.trim();
      if (seen.has(k)) return false; seen.add(k); return true;
    });
  } catch (e) {}
  let memOn = true;
  try { memOn = localStorage.getItem('jawbni-memon') !== '0'; } catch (e) {}
  const confirmDlg = (msg, okLabel) => new Promise((res) => {
    const box = document.getElementById('cfm'), ok = document.getElementById('cfm-ok'), no = document.getElementById('cfm-no');
    document.getElementById('cfm-t').textContent = msg; ok.textContent = okLabel || 'مسح'; box.hidden = false; no.focus();
    const done = (v) => { box.hidden = true; ok.onclick = no.onclick = null; box.querySelector('.cfb').onclick = null; res(v); };
    ok.onclick = () => done(true); no.onclick = () => done(false); box.querySelector('.cfb').onclick = () => done(false);
  });
  const hist = () => (cur ? cur.msgs : []);
  // العدد الحقيقي ديال الرسائل (حتى إلا تقصو القديمين فالتخزين)
  const bump = (c, d) => { if (!c) return; if (!(c.n >= c.msgs.length)) c.n = c.msgs.length; c.n = Math.max(0, c.n + d); };
  const cnt = (c) => Math.max(c.n || 0, c.msgs.length);
  const save = () => {
    try {
      localStorage.setItem('jawbni-convs', JSON.stringify(convs.slice(0, 30).map((c) => ({ ...c, msgs: c.msgs.slice(-120), n: cnt(c) }))));
      localStorage.setItem('jawbni-mem', JSON.stringify(memory.slice(0, 40)));
      localStorage.setItem('jawbni-use', JSON.stringify(usage));
    } catch (e) {}
  };

  function add(role, text, cls) {
    if (role === 'bot' && typeof text === 'string') text = text.replace(/\*\*/g, '').replace(/^#{1,4}\s*/gm, '');
    const row = document.createElement('div');
    row.className = 'row ' + role;
    if (role === 'bot') { const av = document.createElement('div'); av.className = 'av'; av.innerHTML = '<svg class="gl l-light" viewBox="0 0 823 1023" aria-hidden="true"><path fill-rule="evenodd" d="M336.0 1017.5C258.6 1012.5 192.6 991.3 138.5 954.2C110.2 934.8 82.8 907.6 62.3 878.5C23.8 823.9 4.9 762.7 4.7 692.0C4.5 621.7 19.8 571.2 56.8 519.6C105.2 452.2 196.2 407.5 295.4 402.4C302.0 402.1 309.1 401.7 311.0 401.5C312.9 401.4 391.6 401.2 485.9 401.1L657.3 401.0L656.6 396.7C654.2 381.7 647.5 359.1 638.5 336.0C612.6 269.2 560.9 223.3 487.5 201.6C450.6 190.7 428.7 186.8 379.5 182.0C342.6 178.5 217.4 178.1 182.1 181.4C142.5 185.2 112.2 193.0 96.4 203.4L91.2 206.9L84.7 192.2C77.5 176.0 63.4 140.9 56.9 123.0C43.6 86.2 44.5 89.5 44.5 77.5C44.5 42.8 67.9 22.9 120.0 13.6C158.1 6.8 192.7 5.0 288.8 5.0C380.0 5.0 403.1 6.4 453.0 14.9C607.1 41.4 706.1 103.4 766.5 211.0C793.7 259.5 811.5 321.7 815.5 382.0C815.9 387.2 816.4 392.6 816.6 394.0C816.9 395.4 817.4 431.0 817.7 473.2L818.3 549.9L584.4 550.3C318.0 550.7 333.1 550.2 291.1 559.6C233.8 572.4 193.7 604.6 178.7 650.0C168.2 681.5 172.4 723.8 189.5 758.2C216.2 811.9 268.8 844.7 350.5 858.5C379.5 863.4 373.9 863.3 570.5 863.9C777.8 864.6 756.9 863.8 774.4 871.9C791.8 880.0 808.2 897.3 813.3 913.0C826.9 954.4 810.8 993.6 772.9 1011.4C756.6 1019.2 776.9 1018.5 554.5 1018.6C403.7 1018.7 350.8 1018.4 336.0 1017.5ZM452.5 775.5C414.5 767.0 389.1 733.1 391.3 693.7C395.1 624.0 485.0 595.8 529.9 650.2C563.6 690.9 546.9 752.7 497.2 771.9C483.6 777.1 466.1 778.5 452.5 775.5Z" fill="url(#jg)"/></svg><svg class="gl l-dark" viewBox="0 0 823 1023" aria-hidden="true"><path fill-rule="evenodd" d="M336.0 1017.5C258.6 1012.5 192.6 991.3 138.5 954.2C110.2 934.8 82.8 907.6 62.3 878.5C23.8 823.9 4.9 762.7 4.7 692.0C4.5 621.7 19.8 571.2 56.8 519.6C105.2 452.2 196.2 407.5 295.4 402.4C302.0 402.1 309.1 401.7 311.0 401.5C312.9 401.4 391.6 401.2 485.9 401.1L657.3 401.0L656.6 396.7C654.2 381.7 647.5 359.1 638.5 336.0C612.6 269.2 560.9 223.3 487.5 201.6C450.6 190.7 428.7 186.8 379.5 182.0C342.6 178.5 217.4 178.1 182.1 181.4C142.5 185.2 112.2 193.0 96.4 203.4L91.2 206.9L84.7 192.2C77.5 176.0 63.4 140.9 56.9 123.0C43.6 86.2 44.5 89.5 44.5 77.5C44.5 42.8 67.9 22.9 120.0 13.6C158.1 6.8 192.7 5.0 288.8 5.0C380.0 5.0 403.1 6.4 453.0 14.9C607.1 41.4 706.1 103.4 766.5 211.0C793.7 259.5 811.5 321.7 815.5 382.0C815.9 387.2 816.4 392.6 816.6 394.0C816.9 395.4 817.4 431.0 817.7 473.2L818.3 549.9L584.4 550.3C318.0 550.7 333.1 550.2 291.1 559.6C233.8 572.4 193.7 604.6 178.7 650.0C168.2 681.5 172.4 723.8 189.5 758.2C216.2 811.9 268.8 844.7 350.5 858.5C379.5 863.4 373.9 863.3 570.5 863.9C777.8 864.6 756.9 863.8 774.4 871.9C791.8 880.0 808.2 897.3 813.3 913.0C826.9 954.4 810.8 993.6 772.9 1011.4C756.6 1019.2 776.9 1018.5 554.5 1018.6C403.7 1018.7 350.8 1018.4 336.0 1017.5ZM452.5 775.5C414.5 767.0 389.1 733.1 391.3 693.7C395.1 624.0 485.0 595.8 529.9 650.2C563.6 690.9 546.9 752.7 497.2 771.9C483.6 777.1 466.1 778.5 452.5 775.5Z" fill="url(#jgd)"/></svg>'; row.appendChild(av); }
    const d = document.createElement('div');
    d.className = 'm' + (cls ? ' ' + cls : '');
    if (cls === 'typing') d.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
    else d.textContent = text;
    if (role === 'bot' && !cls) {
      const acts = document.createElement('div'); acts.className = 'acts';
      const cp = document.createElement('button'); cp.className = 'cp'; cp.textContent = 'نسخ';
      cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(text); cp.textContent = 'تنسخ'; setTimeout(() => (cp.textContent = 'نسخ'), 1500); };
      const sh = document.createElement('a'); sh.className = 'cp'; sh.innerHTML = ic('share') + ' واتساب'; sh.target = '_blank'; sh.rel = 'noopener';
      sh.href = 'https://wa.me/?text=' + encodeURIComponent(text);
      acts.appendChild(cp); acts.appendChild(sh); d.appendChild(acts);
    }
    row.appendChild(d);
    msgsEl.appendChild(row);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return row;
  }
  // الاقتراحات الذكية: كتتبدل حسب شنو كتستعمل أكثر
  const DEFAULTS = ['شنو هو الذكاء الاصطناعي؟', 'عاوني نكتب رسالة لمدير الخدمة', 'ترجم ليا للفرنسية: صباح الخير', 'نصيحة باش نتعلم بسرعة'];
  const POOL = {
    translate: ['ترجم ليا للفرنسية: صباح الخير', 'ترجم ليا للانجليزية: شحال هاد الثمن؟', 'كيفاش نقول "شكرا بزاف" بالإسبانية؟'],
    write: ['عاوني نكتب رسالة لمدير الخدمة', 'كتب ليا إيميل مهني قصير', 'عاوني نكتب رسالة شكر لصاحبي'],
    summarize: ['لخص ليا شنو هو الذكاء الاصطناعي فجوج جمل', 'كيفاش نلخص درس بسرعة؟', 'لخص ليا فكرة كتاب مشهور'],
    learn: ['نصيحة باش نتعلم بسرعة', 'شرح ليا الفرق بين HTTP و HTTPS', 'كيفاش نحفظ المعلومات مزيان؟'],
    code: ['شرح ليا شنو هي API', 'كيفاش نبدا نتعلم البرمجة؟', 'عطيني تمرين بسيط فبايثون'],
    food: ['وصفة طاجين ساهلة', 'شنو نطيب اليوم بسرعة؟', 'وصفة حلويات بلا فران'],
  };
  const TOPICS = [
    ['translate', /ترجم|ترجمة|translate|traduire|traduis|tarjem|tarjim/i], ['write', /رسالة|كتب ليا|اكتب|إيميل|ايميل|email|mail|\bcv\b|ecrire|écrire/i],
    ['summarize', /لخص|تلخيص|résumé|resume|summar/i], ['learn', /شرح|اشرح|درس|تعلم|explain|cours|learn|apprendre/i],
    ['code', /برمج|كود|api|python|javascript|bug|code\b|html|css/i], ['food', /وصفة|طبخ|نطيب|طاجين|recipe|cuisine|wasfa/i],
  ];
  const topicOf = (t) => { for (const [k, r] of TOPICS) if (r.test(t)) return k; return null; };
  function suggestions() {
    const out = [], asked = usage._asked || [];
    const add2 = (t) => { if (t && !out.includes(t) && out.length < 4) out.push(t); };
    const last = convs.find((c) => c.msgs.length);
    if (last) add2('كمل: ' + (last.title.length > 22 ? last.title.slice(0, 22) + '…' : last.title));
    if (memOn && memory.length) add2('شنو كتعرف عليا؟');
    Object.keys(POOL).filter((k) => usage[k] > 0).sort((a, b) => usage[b] - usage[a]).slice(0, 2).forEach((k) => {
      add2(POOL[k].find((t) => !asked.includes(t)) || POOL[k][0]);
    });
    DEFAULTS.forEach(add2);
    return out;
  }
  let adminMode = false;
  function adminUi() {
    const b = $('adm'); b.classList.toggle('on', adminMode); b.setAttribute('aria-pressed', adminMode);
    $('admtxt').textContent = adminMode ? 'وضع الورقة الإدارية مفعل (ضغط باش تحيدو)' : 'فسرلي ورقة إدارية';
    input.placeholder = adminMode ? 'لصق نص الورقة...' : 'كتب سؤالك بالدارجة...';
  }
  $('wl').innerHTML = document.querySelector('.brand .logo').innerHTML;
  let showChips = true;
  try { showChips = !localStorage.getItem('jawbni-seen'); localStorage.setItem('jawbni-seen', '1'); } catch (e) {}
  function render() {
    adminMode = !!(cur && cur.mode === 'admin'); adminUi();
    $('chat-view').classList.toggle('empty', !hist().length);
    msgsEl.innerHTML = '';
    hist().forEach((m) => { add(m.role === 'user' ? 'user' : 'bot', m.content); if (m.failed) addFail(m); });
    const chips = $('chips'); chips.innerHTML = '';
    if (showChips && !hist().length) suggestions().forEach((t) => {
      const b = document.createElement('button'); b.textContent = t;
      b.onclick = () => {
        const lc = convs.find((c) => c.msgs.length && t.startsWith('كمل: '));
        if (lc) { cur = lc; render(); saveLast(); return; }
        const ex = convs.find((c) => c.msgs.length && c.msgs[0].role === 'user' && c.msgs[0].content.trim() === t.trim());
        if (ex) { cur = ex; render(); saveLast(); return; }
        send(t);
      };
      chips.appendChild(b);
    });
  }
  render();
  // رجوع من صفحة PDF: نرجعو للمحادثة والتاب اللي كانو مفتوحين
  let restoreTab = null;
  try {
    const rs = JSON.parse(sessionStorage.getItem('jawbni-restore') || 'null'); sessionStorage.removeItem('jawbni-restore');
    if (rs && Date.now() - rs.t < 30 * 60 * 1000) {
      const rc = rs.id && convs.find((c) => c.id === rs.id && c.msgs.length);
      if (rc) { cur = rc; render(); }
      restoreTab = rs.tab;
    }
  } catch (e) {}
  // بعد إعادة التحميل: نرجعو لآخر محادثة وتاب مفتوحين
  if (!restoreTab) {
    try {
      const ls = JSON.parse(localStorage.getItem('jawbni-last') || 'null');
      if (ls) {
        const lc2 = ls.id && convs.find((c) => c.id === ls.id && c.msgs.length);
        if (lc2) { cur = lc2; render(); }
        restoreTab = ls.tab;
      }
    } catch (e) {}
  }

  function remember(facts) {
    const added = [];
    if (!memOn) return added;
    (facts || []).forEach((f) => { if (typeof f === 'string' && f.trim() && !memory.includes(f.trim())) { memory.push(f.trim().slice(0, 200)); added.push(f.trim()); } });
    memory = memory.slice(-40);
    return added;
  }

  const pendImgs = new Map();
  function addFail(m) {
    const row = add('bot', m.err || 'وقع مشكل.', 'err'); const bub = row.querySelector('.m');
    if (m.img && !pendImgs.has(m)) { bub.textContent = 'هاد الرسالة فيها تصويرة وما بقاتش عندي بعد إعادة التحميل. عاود صيفط التصويرة.'; return; }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'retry'; b.textContent = 'إعادة المحاولة';
    b.onclick = () => { if (sendBtn.disabled) return; b.disabled = true; b.textContent = 'كنعاود...'; send(m.content, undefined, m); };
    bub.appendChild(document.createElement('br')); bub.appendChild(b);
  }
  async function send(text, images, re) {
    showChips = false; $('chips').innerHTML = '';
    if (!cur) { convs = convs.filter((c) => !(c.msgs.length <= 2 && c.msgs[0] && c.msgs[0].role === 'user' && c.msgs[0].content.trim() === text.trim() && (c.mode || '') === (adminMode ? 'admin' : ''))); cur = { id: uid(), title: text.slice(0, 32), t: Date.now(), msgs: [], mode: adminMode ? 'admin' : '' }; convs.unshift(cur); saveLast(); }
    const first = !cur.msgs.length;
    let ent;
    if (re) { ent = re; delete ent.failed; delete ent.err; }
    else {
      bump(cur, 1); ent = { role: 'user', content: text }; if (images && images.length) { ent.img = true; pendImgs.set(ent, images); }
      cur.msgs.push(ent);
      $('chat-view').classList.remove('empty');
      add('user', text);
      const tp = topicOf(text); if (tp) usage[tp] = (usage[tp] || 0) + 1;
      usage._asked = [text, ...(usage._asked || [])].slice(0, 30);
    }
    const mine = cur;
    if (re) render();
    const typing = add('bot', 'كنكتب...', 'typing');
    sendBtn.disabled = true;
    const idx = mine.msgs.indexOf(ent);
    const sendMsgs = mine.msgs.slice(0, idx + 1).filter((m) => m === ent || !m.failed).slice(-6).map((m) => ({ role: m.role, content: m.content }));
    const imgs = pendImgs.get(ent) || (images && images.length ? images : undefined);
    const fail = (msg) => { typing.remove(); ent.failed = true; ent.err = msg; addFail(ent); };
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: sendMsgs, memory: memOn ? memory : [], nomem: !memOn, wx: (function () { try { return localStorage.getItem('jawbni-wx-city'); } catch (e) { return null; } })(), mode: adminMode ? 'admin' : '', images: imgs }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.reply) {
        fail(r.status === 429 ? 'الذكاء الاصطناعي مشغول دابا (الحصة المجانية). رسالتك محفوظة، ضغط "إعادة المحاولة" من بعد شوية.' : ((j && j.error) || 'وقع مشكل.') + ' رسالتك محفوظة، ضغط "إعادة المحاولة".');
      } else {
        typing.remove(); pendImgs.delete(ent);
        const rep = { role: 'assistant', content: j.reply };
        bump(mine, 1); mine.t = Date.now();
        if (re) { mine.msgs.splice(mine.msgs.indexOf(ent) + 1, 0, rep); render(); } else { mine.msgs.push(rep); add('bot', j.reply); }
        speak(j.reply);
        const got = remember(j.memory_add);
        if (got.length) { const n = document.createElement('div'); n.className = 'memnote'; n.textContent = 'حفظت فالذاكرة: ' + got.join(' · '); msgsEl.appendChild(n); msgsEl.scrollTop = msgsEl.scrollHeight; }
        convs = [mine, ...convs.filter((c) => c !== mine)];
      }
    } catch (e) {
      fail('ما قدرتش نتصل. تأكد من الأنترنت (إلا كان السيرفر نعس، كيحتاج شي 50 ثانية يفيق). رسالتك محفوظة، ضغط "إعادة المحاولة".');
    }
    if (!mine.msgs.length) { convs = convs.filter((c) => c !== mine); if (cur === mine) cur = null; }
    save(); try { renderDrawer(); } catch (e) {} sendBtn.disabled = false; input.focus();
  }
  // نسد قائمة النسخ/واتساب ديال النظام (تحديد النص) إلا تلمس فبلاصة أخرى ولا سكرولا ولا بعتي رسالة
  const clearSel = () => { try { const sl = window.getSelection(); if (sl && !sl.isCollapsed) sl.removeAllRanges(); } catch (e) {} };
  msgsEl.addEventListener('scroll', clearSel, { passive: true });
  document.addEventListener('touchstart', (e) => { if (!e.target.closest || !e.target.closest('.m')) clearSel(); }, { passive: true });
  document.addEventListener('mousedown', (e) => { if (!e.target.closest || !e.target.closest('.m')) clearSel(); });
  $('chat-form').addEventListener('submit', (e) => {
    clearSel();
    e.preventDefault();
    let t = input.value.trim();
    if ((!t && !pend.length) || sendBtn.disabled || attBusy) return;
    const imgs = pend; pend = []; attRender();
    if (imgs.length) t = (t || (adminMode ? 'شرح ليا هاد الورقة' : 'شنو كاين فهاد الصورة؟')) + ' [مرفق: ' + imgs.length + ']';
    input.value = ''; input.style.height = 'auto';
    send(t, imgs);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); (function (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); })($('chat-form')); } });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
  $('clear').addEventListener('click', () => { cur = null; render(); tab('chat'); });

  // المحادثات والذاكرة (لوحة جانبية)
  const drawer = $('drawer');
  const dateStr = (t) => new Date(t).toLocaleDateString('ar-MA', { day: 'numeric', month: 'short' });
  function renderDrawer() {
    const cl = $('conv-list'); cl.innerHTML = '';
    convs.forEach((c) => {
      const li = document.createElement('li'); if (cur === c) li.className = 'cur';
      const b = document.createElement('button'); b.className = 'ci';
      const t = document.createElement('b'); t.textContent = c.title || 'محادثة';
      const s = document.createElement('small'); s.textContent = dateStr(c.t) + ' · ' + cnt(c) + ' رسالة';
      b.appendChild(t); b.appendChild(s);
      b.onclick = () => { cur = c; render(); tab('chat'); closeDrawer(); };
      const rm = document.createElement('button'); rm.className = 'icon-btn'; rm.setAttribute('aria-label', 'حيد'); rm.innerHTML = ic('trash');
      rm.onclick = async () => { if (!(await confirmDlg('تمسح هاد المحادثة؟ ما غاديش ترجع.', 'مسح'))) return; convs = convs.filter((x) => x !== c); if (cur === c) { cur = null; render(); } save(); saveLast(); renderDrawer(); };
      li.appendChild(b); li.appendChild(rm); cl.appendChild(li);
    });
    const ml = $('mem-list'); ml.innerHTML = '';
    $('mem-empty').hidden = memory.length > 0 && memOn; $('mem-clear').hidden = !memory.length;
    $('mem-empty').textContent = memOn ? 'ما كنعرف حتى شي حاجة عليك مازال. قول ليا سميتك ولا شنو كتخدم وغادي نحفظها.' : 'الذاكرة موقوفة: ما كنحفظ والو وما كنستعمل والو.';
    const tg = $('memtog'); tg.setAttribute('aria-checked', memOn); tg.classList.toggle('on', memOn);
    memory.forEach((f, i) => {
      const li = document.createElement('li');
      const t = document.createElement('span'); t.className = 'mf'; t.textContent = f;
      const rm = document.createElement('button'); rm.className = 'icon-btn'; rm.setAttribute('aria-label', 'حيد'); rm.innerHTML = ic('trash');
      rm.onclick = async () => { if (!(await confirmDlg('تمسح هاد المعلومة من الذاكرة؟\n«' + f.slice(0, 60) + '»', 'مسح'))) return; memory.splice(i, 1); save(); renderDrawer(); };
      li.appendChild(t); li.appendChild(rm); ml.appendChild(li);
    });
  }
  function openDrawer() { renderDrawer(); drawer.hidden = false; }
  function closeDrawer() { drawer.hidden = true; }
  $('menu').onclick = openDrawer; $('dclose').onclick = closeDrawer; $('dbg').onclick = closeDrawer;

  // ===== voice: mic input + spoken replies (browser Web Speech API, on-device, no server cost) =====
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;
  let ttsOn = localStorage.getItem('jawbni-tts') === '1', rec = null, recOn = false;
  function arVoice() { const vs = synth ? synth.getVoices() : []; return vs.find((v) => /^ar[-_]MA/i.test(v.lang)) || vs.find((v) => /^ar/i.test(v.lang)) || null; }
  function ttsUi() { const b = $('tts'); b.classList.toggle('on', ttsOn); b.setAttribute('aria-pressed', ttsOn); $('ttstxt').textContent = ttsOn ? 'القراءة مفعلة' : 'قراءة الأجوبة'; }
  // صوت جمال (مغربي) من السيرفر: /api/tts، وإلى فشل كنرجعو لصوت المتصفح
  const ttsAudio = new Audio(); let ttsTok = 0, ttsUrl = null;
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  function stopTTS() { ttsTok++; try { ttsAudio.pause(); } catch (e) {} if (synth) synth.cancel(); }
  function browserSpeak(clean, latin) {
    if (!synth || !('SpeechSynthesisUtterance' in window)) return;
    const u = new SpeechSynthesisUtterance(clean);
    const v = arVoice();
    if (latin) u.lang = 'fr-FR'; else { u.lang = v ? v.lang : 'ar-SA'; if (v) u.voice = v; }
    u.rate = 0.95;
    synth.speak(u);
  }
  function speak(text) {
    if (!ttsOn) return;
    stopTTS(); const tok = ttsTok;
    const clean = text.replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!clean) return;
    const latin = (clean.match(/[A-Za-z]/g) || []).length > (clean.match(/[\u0600-\u06FF]/g) || []).length;
    if (latin) return browserSpeak(clean, true);
    fetch('/api/tts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: clean }) })
      .then((r) => { if (!r.ok) throw new Error('tts ' + r.status); return r.blob(); })
      .then((b) => { if (tok !== ttsTok) return; if (ttsUrl) URL.revokeObjectURL(ttsUrl); ttsUrl = URL.createObjectURL(b); ttsAudio.src = ttsUrl; const p = ttsAudio.play(); return p && p.catch ? p.catch(() => { if (tok === ttsTok) browserSpeak(clean, false); }) : p; })
      .catch(() => { if (tok === ttsTok) browserSpeak(clean, false); });
  }
  {
    $('tts').hidden = false; ttsUi();
    $('tts').onclick = () => {
      ttsOn = !ttsOn; localStorage.setItem('jawbni-tts', ttsOn ? '1' : '0'); ttsUi();
      if (!ttsOn) stopTTS();
      else { try { ttsAudio.src = SILENT; const p = ttsAudio.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {} speak('مرحبا، أنا جمال'); }
    };
    if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', () => {});
  }
  function startSR() {
    if (!SR) return;
    {
      rec = new SR(); rec.lang = 'ar-MA'; rec.interimResults = true; rec.continuous = false;
      const base = input.value ? input.value.trimEnd() + ' ' : '';
      rec.onstart = () => { recOn = true; $('mic').classList.add('rec'); stopTTS(); };
      rec.onresult = (e) => { let t = ''; for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript; input.value = base + t; input.dispatchEvent(new Event('input')); };
      rec.onerror = (e) => { if (e.error === 'language-not-supported') { rec.lang = 'ar-SA'; } if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { const n = document.createElement('div'); n.className = 'memnote'; n.textContent = 'خاصك تسمح للمتصفح يستعمل الميكروفون.'; msgsEl.appendChild(n); msgsEl.scrollTop = msgsEl.scrollHeight; } };
      rec.onend = () => { recOn = false; $('mic').classList.remove('rec'); input.focus(); };
      try { rec.start(); } catch (e) { recOn = false; }
    }
  }
  // الميكرو الذكي: تسجيل الصوت + Groq Whisper (كيخدم حتى فالآيفون)، وإلى فشل كنرجعو للتعرف ديال المتصفح
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let mr = null, mrStream = null, mrTimer = null;
  const micNote = (t) => { const n = document.createElement('div'); n.className = 'memnote mictoast'; n.textContent = t; document.body.appendChild(n); setTimeout(() => n.remove(), 7000); };
  async function startRec() {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) {
      if (e && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) { micNote('خاصك تسمح للمتصفح يستعمل الميكروفون.'); return; }
      return startSR();
    }
    const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
    let r;
    try { r = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
    catch (e) { stream.getTracks().forEach((t) => t.stop()); return startSR(); }
    const chunks = [];
    let peak = 0, t0 = Date.now(), ac = null, an = null, pt = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; ac = new AC(); an = ac.createAnalyser(); an.fftSize = 1024;
      ac.createMediaStreamSource(stream).connect(an); const d = new Uint8Array(an.fftSize);
      pt = setInterval(() => { an.getByteTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i] - 128) / 128; if (v > m) m = v; } if (m > peak) peak = m; }, 80);
    } catch (e) { peak = 1; }
    if (!localStorage.getItem('jawbni-micnote')) { try { localStorage.setItem('jawbni-micnote', '1'); } catch (e) {} micNote('الصوت كيتبعت لـ Groq باش يتحول لنص. ما كنحفظوه حنا، وGroq عادة ما كيحتافظش بيه.'); }
    mr = r; mrStream = stream; recOn = true; $('mic').classList.add('rec'); stopTTS();
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    r.onstop = async () => {
      clearTimeout(mrTimer); recOn = false; $('mic').classList.remove('rec');
      stream.getTracks().forEach((t) => t.stop()); mr = null;
      clearInterval(pt); try { ac && ac.close(); } catch (e) {}
      if (Date.now() - t0 < 700 || peak < 0.03) { micNote('ما سمعت والو، قرب الميكرو وعاود.'); input.focus(); return; }
      const blob = new Blob(chunks, { type: r.mimeType || mime || 'audio/webm' });
      if (blob.size < 1500) { input.focus(); return; }
      const ph = input.placeholder; input.placeholder = 'كنفهم الصوت...'; $('mic').disabled = true;
      try {
        const resp = await fetch('/api/stt', { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
        const j = await resp.json().catch(() => ({}));
        if (!resp.ok || typeof j.text !== 'string') throw new Error(j.error || 'stt');
        if (j.text) { input.value = (input.value ? input.value.trimEnd() + ' ' : '') + j.text; input.dispatchEvent(new Event('input')); }
        else micNote('ما فهمتش شنو قلتي، عاود جرب.');
      } catch (e) {
        if (SR) { micNote('الميكرو الذكي ما خدمش، جرب الميكرو العادي.'); } else micNote('الميكرو ما خدمش دابا، عاود جرب من بعد شوية أو كتب.');
      } finally { input.placeholder = ph; $('mic').disabled = false; input.focus(); }
    };
    r.start();
    mrTimer = setTimeout(() => { try { if (r.state === 'recording') r.stop(); } catch (e) {} }, 30000);
  }
  if (canRec || SR) {
    $('mic').hidden = false;
    $('mic').onclick = () => {
      if (mr && mr.state === 'recording') { mr.stop(); return; }
      if (recOn && rec) { rec.stop(); return; }
      if (canRec) startRec(); else startSR();
    };
  }

  // ===== attachments: photo / PDF pages -> images -> Groq vision (server) =====
  let pend = [], attBusy = false;
  function attRender() {
    const bar = $('attbar'); bar.innerHTML = ''; bar.hidden = !pend.length && !attBusy;
    if (typeof lim !== 'undefined') { if (pend.length || attBusy) lim.hidden = false; else if (!pend.length) setTimeout(() => { if (!pend.length && !attBusy) lim.hidden = true; }, 9000); }
    pend.forEach((u, i) => {
      const d = document.createElement('div'); d.className = 'th';
      const im = document.createElement('img'); im.src = u; im.alt = 'مرفق';
      const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'حيد');
      x.onclick = () => { pend.splice(i, 1); attRender(); };
      d.appendChild(im); d.appendChild(x); bar.appendChild(d);
    });
    if (attBusy) { const b = document.createElement('span'); b.className = 'busy'; b.textContent = 'كنحضر الملف...'; bar.appendChild(b); }
  }
  function toJpeg(src, w, h) {
    const k = Math.min(1, 1400 / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  }
  function loadImg(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { const r = toJpeg(im, im.naturalWidth, im.naturalHeight); URL.revokeObjectURL(u); res(r); }; im.onerror = () => rej(new Error('img')); im.src = u; });
  }
  function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('script')); document.head.appendChild(s); }); }
  // iOS 12 ما عندوش Blob.arrayBuffer، كنقرو بFileReader
  function readBuf(f) { return new Promise((res, rej) => { try { if (f && f.arrayBuffer) { f.arrayBuffer().then(res, rej); return; } const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error || new Error('read')); fr.readAsArrayBuffer(f); } catch (e) { rej(e); } }); }
  async function pdfPages(file) {
    if (!window.pdfjsLib) await loadScript('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
    const pdf = await window.pdfjsLib.getDocument({ data: await readBuf(file) }).promise;
    const out = [];
    for (let n = 1; n <= Math.min(pdf.numPages, 3); n++) {
      const pg = await pdf.getPage(n), vp0 = pg.getViewport({ scale: 1 }), sc = 1400 / Math.max(vp0.width, vp0.height), vp = pg.getViewport({ scale: sc });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvasContext: g, viewport: vp }).promise;
      out.push(c.toDataURL('image/jpeg', 0.82));
    }
    return { pages: out, total: pdf.numPages };
  }
  function note(t) { const n = document.createElement('div'); n.className = 'memnote'; n.textContent = t; msgsEl.appendChild(n); msgsEl.scrollTop = msgsEl.scrollHeight; }
  const lim = document.createElement('div'); lim.id = 'attlim'; lim.hidden = true;
  lim.textContent = 'تقدر تصيفط حتى 3 صور (ولا أول 3 صفحات من PDF)، وصورة ولا زوج فالدقيقة باش ما يعلقش.';
  $('attbar').before(lim); let limT;
  const showLim = () => { lim.hidden = false; clearTimeout(limT); limT = setTimeout(() => { if (!pend.length && !attBusy) lim.hidden = true; }, 9000); };
  $('att').onclick = () => { showLim(); $('file').click(); };
  $('file').onchange = async (e) => {
    const files = [...e.target.files].slice(0, 3); e.target.value = '';
    attBusy = true; attRender();
    try {
      for (const f of files) {
        if (pend.length >= 3) { note('أقصى حد 3 صور/صفحات فالمرة.'); break; }
        if (f.size > 25 * 1048576) { note('الملف كبير بزاف (أكثر من 25 ميغا).'); continue; }
        if (f.type === 'application/pdf') {
          const r = await pdfPages(f);
          r.pages.slice(0, 3 - pend.length).forEach((p) => pend.push(p));
          if (r.total > 3) note('الـPDF فيه ' + r.total + ' صفحات، كناخد غير أول 3.');
        } else if (f.type.startsWith('image/')) pend.push(await loadImg(f));
      }
    } catch (err) { note('ما قدرتش نقرا هاد الملف. جرب صورة ولا PDF آخر.'); }
    attBusy = false; attRender();
  };
  $('adm').onclick = () => { adminMode = !adminMode; if (cur) cur.mode = adminMode ? 'admin' : ''; adminUi(); if (adminMode) input.focus(); };
  $('dnew').onclick = () => { cur = null; render(); tab('chat'); closeDrawer(); };
  $('mem-clear').onclick = async () => { if (!(await confirmDlg('تمسح كلشي من الذاكرة؟', 'مسح الكل'))) return; memory = []; save(); renderDrawer(); };
  $('memtog').onclick = () => { memOn = !memOn; try { localStorage.setItem('jawbni-memon', memOn ? '1' : '0'); } catch (e) {} renderDrawer(); render(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });

  // التبويبات
  function saveLast() {
    try { const t = !$('dl-view').hidden ? 'dl' : !$('sum-view').hidden ? 'sum' : !$('wx-view').hidden ? 'wx' : !$('mv-view').hidden ? 'mv' : !$('mg-view').hidden ? 'mg' : !$('an-view').hidden ? 'an' : !$('al-view').hidden ? 'al' : !$('fb-view').hidden ? 'fb' : 'chat'; localStorage.setItem('jawbni-last', JSON.stringify({ id: cur && cur.id, tab: t, t: Date.now() })); } catch (e) {}
  }
  function tab(name) {
    try { closeDrawer(); } catch (e) {}
    $('chat-view').hidden = name !== 'chat'; $('dl-view').hidden = name !== 'dl'; $('sum-view').hidden = name !== 'sum'; $('wx-view').hidden = name !== 'wx'; $('mv-view').hidden = name !== 'mv'; $('mg-view').hidden = name !== 'mg'; $('an-view').hidden = name !== 'an'; $('al-view').hidden = name !== 'al'; $('fb-view').hidden = name !== 'fb';
    $('tab-chat').classList.toggle('active', name === 'chat'); $('tab-dl').classList.toggle('active', name === 'dl'); $('tab-sum').classList.toggle('active', name === 'sum'); $('tab-wx').classList.toggle('active', name === 'wx'); $('tab-mv').classList.toggle('active', name === 'mv'); $('tab-mg').classList.toggle('active', name === 'mg'); $('tab-an').classList.toggle('active', name === 'an'); $('tab-al').classList.toggle('active', name === 'al'); $('tab-fb').classList.toggle('active', name === 'fb');
    if (name === 'wx' && window.jawbniWx) window.jawbniWx.show();
    if (name === 'mv' && window.jawbniMv) window.jawbniMv.show();
    if (name === 'mg' && window.jawbniMg) window.jawbniMg.show();
    if (name === 'an' && window.jawbniAn) window.jawbniAn.show();
    if (name === 'al' && window.jawbniAl) window.jawbniAl.show();
    if (name === 'fb' && window.jawbniFb) window.jawbniFb.show();
    saveLast();
  }
  $('tab-chat').onclick = () => tab('chat'); $('tab-dl').onclick = () => tab('dl'); $('tab-sum').onclick = () => tab('sum'); $('tab-wx').onclick = () => tab('wx'); $('tab-mv').onclick = () => tab('mv'); $('tab-mg').onclick = () => tab('mg'); $('tab-an').onclick = () => tab('an'); $('tab-al').onclick = () => tab('al'); $('tab-fb').onclick = () => tab('fb');
  if (restoreTab === 'dl' || restoreTab === 'sum' || restoreTab === 'wx' || restoreTab === 'mv' || restoreTab === 'mg' || restoreTab === 'an' || restoreTab === 'al' || restoreTab === 'fb') tab(restoreTab);
  $('tab-pdf').onclick = () => {
    try { const t = !$('dl-view').hidden ? 'dl' : !$('sum-view').hidden ? 'sum' : !$('wx-view').hidden ? 'wx' : 'chat'; sessionStorage.setItem('jawbni-restore', JSON.stringify({ id: cur && cur.id, tab: t, t: Date.now() })); } catch (e) {}
    location.href = '/pdf.html';
  };

  // التلخيص بالدارجة
  let sumRun = false;
  const SUM_YT = /^https?:\/\/((www|m)\.)?(youtube\.com\/(watch\?(.*&)?v=|shorts\/|live\/)|youtu\.be\/)[\w-]{11}([&?#/].*)?$/i;
  $('sum-form').setAttribute('novalidate', 'novalidate');
  $('sum-form').onsubmit = async (e) => {
    e.preventDefault();
    if (sumRun) { return; }
    const st = $('sum-status'), btn = $('sum-btn'), out = $('sum-out');
    let v = $('sum-in').value.trim();
    const bad = (msg) => { st.className = 'err'; st.setAttribute('role', 'alert'); st.textContent = msg; out.hidden = true; try { st.scrollIntoView({ block: 'nearest' }); } catch (x) {} };
    if (!v) return bad('لصق الرابط ديال الفيديو الأول.');
    if (!/^https?:\/\//i.test(v) && /^(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(v)) v = 'https://' + v;
    if (!/^https?:\/\/\S+$/i.test(v)) return bad('هادشي ماشي رابط. لصق رابط كامل بحال: https://youtube.com/watch?v=...');
    if (!SUM_YT.test(v)) return bad(/^https?:\/\/((www|m)\.)?(youtube\.com|youtu\.be)/i.test(v) ? 'هاد رابط يوتيوب ماشي ديال فيديو (يمكن قناة ولا لائحة). جرب رابط فيديو واحد، من زر "مشاركة" فيوتيوب.' : 'التلخيص خدام غير مع يوتيوب. لصق رابط فيديو من youtube.com ولا youtu.be. (الفيديوهات د TikTok وInstagram كيتحملو من تبويب "تحميل".)');
    sumRun = true; btn.disabled = true; btn.textContent = 'كنلخص...'; out.hidden = true;
    st.className = 'busy'; st.removeAttribute('role'); st.innerHTML = '<i class="sp"></i><span>كنشوف الفيديو ونلخص... ممكن ياخد حتى دقيقة، ما تسدش الصفحة.</span>';
    const ac = (typeof AbortController === 'function') ? new AbortController() : null;
    const tm = setTimeout(() => { if (ac) ac.abort(); }, 125000);
    try {
      const r = await fetch('/api/summarize', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: v }), signal: ac ? ac.signal : undefined });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || 'وقع مشكل فالتلخيص، عاود جرب من بعد شوية.');
      if (!d.summary) throw new Error('ما جاش تلخيص. جرب فيديو آخر ولا عاود من بعد شوية.');
      $('sum-text').textContent = d.summary; out.hidden = false;
      st.className = ''; st.textContent = '';
    } catch (err) {
      const msg = err && err.name === 'AbortError' ? 'الفيديو طول بزاف وما قدرناش نكملو. جرب فيديو أقصر ولا عاود من بعد شوية.' : (err && /Failed to fetch|NetworkError|Load failed/i.test(err.message) ? 'ماكايناش الأنترنت ولا السيرفر ما جاوبش. تأكد من الأنترنت وعاود.' : (err && err.message) || 'وقع مشكل، عاود جرب.');
      bad(msg);
    } finally { clearTimeout(tm); sumRun = false; btn.disabled = false; btn.textContent = 'لخص'; }
  };
  $('sum-copy').onclick = async () => { try { await navigator.clipboard.writeText($('sum-text').textContent); $('sum-copy').textContent = 'تنسخ ✓'; } catch (e) { $('sum-copy').textContent = 'ما تنسخش'; } setTimeout(() => { $('sum-copy').textContent = 'نسخ'; }, 1500); };

  // التحميل: الجودة + شريط التقدم + سجل التحميلات (فالتليفون)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let quality = 'best';
  const QN = { best: 'أحسن جودة', 720: '720p', 480: '480p', 360: '360p', mp3: 'MP3' };
  document.querySelectorAll('#quals button').forEach((b) => b.addEventListener('click', () => setQ(b.dataset.q)));
  function setQ(q) { quality = q; document.querySelectorAll('#quals button').forEach((x) => x.classList.toggle('on', x.dataset.q === q)); }
  const fmtSize = (n) => { const mb = n / 1048576; return '\u2066' + (mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB') + '\u2069'; };
  let dls = [];
  try { dls = JSON.parse(localStorage.getItem('jawbni-dl') || '[]'); } catch (e) {}
  const saveDl = () => { try { localStorage.setItem('jawbni-dl', JSON.stringify(dls.slice(0, 30))); } catch (e) {} };
  function renderHist() {
    const box = $('hist'), ul = $('hist-list');
    box.hidden = !dls.length; ul.innerHTML = '';
    dls.forEach((it, idx) => {
      const li = document.createElement('li');
      const info = document.createElement('div'); info.className = 'hi';
      const t = document.createElement('b'); t.textContent = it.title || it.url; t.title = it.url;
      const m = document.createElement('small'); m.textContent = (QN[it.q] || it.q) + ' · ' + fmtSize(it.size) + ' · ' + new Date(it.t).toLocaleDateString('ar-MA', { day: 'numeric', month: 'short' });
      info.appendChild(t); info.appendChild(m);
      const re = document.createElement('button'); re.className = 'icon-btn'; re.title = 'عاود التحميل'; re.setAttribute('aria-label', 'عاود التحميل'); re.innerHTML = ic('redo');
      re.onclick = () => { $('url').value = it.url; setQ(it.q); (function (f) { if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); })($('dl-form')); window.scrollTo(0, 0); };
      const rm = document.createElement('button'); rm.className = 'icon-btn'; rm.title = 'حيد'; rm.setAttribute('aria-label', 'حيد'); rm.innerHTML = ic('trash');
      rm.onclick = () => { dls.splice(idx, 1); saveDl(); renderHist(); };
      li.appendChild(info); li.appendChild(re); li.appendChild(rm); ul.appendChild(li);
    });
  }
  $('hist-clear').onclick = async () => { if (!(await confirmDlg('تمسح لائحة التحميلات؟', 'مسح'))) return; dls = []; saveDl(); renderHist(); };
  renderHist();
  function prog(p, txt) { const w = $('dl-prog'); w.hidden = p === null; if (p === null) return; w.querySelector('i').style.width = p + '%'; w.querySelector('small').textContent = txt; }
  $('dl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = $('dl-status'), btn = $('dl-btn'), link = $('url').value.trim(), q = quality;
    btn.disabled = true; st.className = ''; st.textContent = 'كنبدا التحميل...'; prog(0, '0%');
    let cancelled = false, jobId = null; const cb = $('dl-cancel'); cb.hidden = false;
    cb.onclick = () => { cancelled = true; if (jobId) fetch('/api/job/' + jobId + '/cancel', { method: 'POST' }).catch(() => {}); };
    const fin = () => { cb.hidden = true; cb.onclick = null; btn.disabled = false; };
    const stopped = () => { prog(null); st.className = ''; st.textContent = 'وقفت التحميل.'; fin(); };
    try {
      const r = await fetch('/api/download', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: link, quality: q }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'وقع مشكل');
      jobId = j.job; if (cancelled) { fetch('/api/job/' + jobId + '/cancel', { method: 'POST' }).catch(() => {}); return stopped(); }
      for (let i = 0; i < 600; i++) {
        await sleep(1500);
        if (cancelled) return stopped();
        const p = await (await fetch('/api/job/' + j.job)).json();
        if (p.status === 'cancelled') return stopped();
        if (p.status === 'running') { prog(p.progress || 0, (p.progress || 0) + '% · ' + p.seconds + ' ثانية'); st.textContent = p.title || 'كنحمل...'; continue; }
        prog(null);
        if (p.status === 'done') {
          st.textContent = '';
          const mp3 = p.ext === 'mp3';
          const a = document.createElement('a'); a.href = p.url; a.download = mp3 ? 'jawbni-audio.mp3' : 'jawbni-video.mp4';
          a.innerHTML = ic('download') + (mp3 ? ' نزّل الصوت (' : ' نزّل الفيديو (') + fmtSize(p.size) + ')';
          st.appendChild(a);
          const cpb = document.createElement('button'); cpb.type = 'button'; cpb.className = 'dlcopy'; cpb.innerHTML = ic('copy') + ' نسخ الرابط';
          const full = location.origin + p.url;
          cpb.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(full); ok = true; } catch (e) { try { const ta = document.createElement('textarea'); ta.value = full; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) {} } cpb.textContent = ok ? 'تنسخ ✓' : 'ما تنسخش'; setTimeout(() => { cpb.innerHTML = ic('copy') + ' نسخ الرابط'; }, 1800); };
          st.appendChild(cpb);
          dls.unshift({ url: link, title: p.title || '', q, size: p.size, t: Date.now() }); saveDl(); renderHist();
        } else { st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(p.error || 'وقع مشكل')); st.className = 'err'; }
        fin(); return;
      }
      prog(null); st.textContent = 'طال بزاف. عاود جرب.';
    } catch (err) { prog(null); st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(err.message || 'ما قدرتش نتصل بالسيرفر. عاود جرب.')); st.className = 'err'; }
    fin();
  });

  // الوضع الليلي: كيتحفظ فالتليفون، وإلا ما تختارش كيتبع إعدادات التليفون
  const PALS = ['default', 'ocean', 'sunset', 'rose'];
  const palSet = (p) => { if (!PALS.includes(p)) p = 'default'; document.documentElement.setAttribute('data-pal', p); try { localStorage.setItem('jawbni-pal', p); } catch (e) {} document.querySelectorAll('#pals button').forEach((b) => { b.classList.toggle('on', b.dataset.p === p); b.setAttribute('aria-pressed', b.dataset.p === p); }); };
  document.querySelectorAll('#pals button').forEach((b) => { b.onclick = () => palSet(b.dataset.p); });
  palSet(document.documentElement.getAttribute('data-pal') || 'default');
  const root = document.documentElement, themeBtn = $('theme'), metaTheme = document.querySelector('meta[name=theme-color]');
  const isDark = () => (root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  function paintTheme() { themeBtn.innerHTML = ic(isDark() ? 'sun' : 'moon'); themeBtn.title = isDark() ? 'الوضع النهاري' : 'الوضع الليلي'; if (metaTheme) metaTheme.content = isDark() ? '#0b1020' : '#e9f0ff'; }
  themeBtn.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('jawbni-theme', next); } catch (e) {}
    paintTheme();
  });
  paintTheme();

  // PWA
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  // v65 ديسكتوب: القائمة كتبقى ديما ظاهرة فالجنب
  (function () {
    const mq = window.matchMedia && window.matchMedia('(min-width:1100px)');
    if (!mq) return;
    let t;
    const go = () => { if (mq.matches) { try { renderDrawer(); } catch (e) {} } };
    const later = () => { clearTimeout(t); t = setTimeout(go, 500); };
    try { new MutationObserver(later).observe(msgsEl, { childList: true }); } catch (e) {}
    if (mq.addListener) mq.addListener(go);
    go();
  })();
  // ===== ارتفاع التطبيق كيتبع الشاشة الحقيقية =====
  // سفاري فالتليفون: من بعد الرجوع من صفحة أخرى (PDF) كيقدر يحسب 100dvh بالشريط مخبي،
  // فصندوق الرسائل كيطلع تحت الشاشة وما كيبانش. هنا كناخدو الارتفاع الحقيقي من visualViewport.
  (function () {
    const app = document.querySelector('.app');
    const form = $('chat-form');
    let lastH = 0;
    function fit() {
      const vv = window.visualViewport;
      const h = Math.round((vv && vv.height) || window.innerHeight || 0);
      if (!h || h < 120) return;
      if (h !== lastH) { lastH = h; document.documentElement.style.setProperty('--vvh', h + 'px'); }
      // إلا بقا الصفحة مسكرولة (سفاري كيديرها ملي كترجع من صفحة أخرى) كنرجعوها لفوق
      if ((window.pageYOffset || document.documentElement.scrollTop || (vv && vv.offsetTop) || 0) > 0) {
        try { window.scrollTo(0, 0); } catch (e) {}
      }
      if (!app || !form) return;
      // شبكة أمان: إلا خرج صندوق الرسائل على الشاشة نرجعه بالقوة
      const r = form.getBoundingClientRect();
      if (r.bottom > h + 2 || r.top < 0) {
        app.style.height = h + 'px';
        try { form.scrollIntoView({ block: 'end' }); } catch (e) {}
      } else if (app.style.height) {
        app.style.height = '';
      }
    }
    fit();
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', () => setTimeout(fit, 250));
    window.addEventListener('pageshow', (e) => {
      // رجوع من صفحة أخرى: نسدو القائمة إلا بقات محلولة، باش الشات يبقى خدام
      if (e.persisted) { const d = document.getElementById('drawer'); if (d) d.hidden = true; }
      setTimeout(fit, e.persisted ? 0 : 60);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(fit, 120); });
    if (window.visualViewport) { try { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); } catch (e) {} }
    if (window.ResizeObserver) { try { new ResizeObserver(fit).observe(document.body); } catch (e) {} }
  })();

  let deferred;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install-btn').onclick = async () => { if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; } $('install').hidden = true; };
  $('install-x').onclick = () => { $('install').hidden = true; };
})();
