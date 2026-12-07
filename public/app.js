(function () {
  const IC = {"moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>", "newchat": "<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.4 2.6a2 2 0 0 1 3 3L12.4 14.6l-4 1 1-4Z\"/>", "chat": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\"/>", "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/><path d=\"M12 15V3\"/>", "send": "<path d=\"m22 2-7 20-4-9-9-4Z\"/><path d=\"M22 2 11 13\"/>", "phone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\"/><path d=\"M12 18h.01\"/>", "x": "<path d=\"M18 6 6 18M6 6l12 12\"/>", "alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "share": "<circle cx=\"18\" cy=\"5\" r=\"3\"/><circle cx=\"6\" cy=\"12\" r=\"3\"/><circle cx=\"18\" cy=\"19\" r=\"3\"/><path d=\"m8.6 13.5 6.8 4M15.4 6.5l-6.8 4\"/>", "trash": "<path d=\"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6\"/>", "redo": "<path d=\"M3 12a9 9 0 0 1 15-6.7L21 8\"/><path d=\"M21 3v5h-5\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>"};
  const ic = (n) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
  const $ = (id) => document.getElementById(id);
  const msgsEl = $('msgs'), input = $('input'), sendBtn = $('send');
  let history = [];
  try { history = JSON.parse(localStorage.getItem('jawbni-history') || '[]'); } catch (e) {}
  const save = () => { try { localStorage.setItem('jawbni-history', JSON.stringify(history.slice(-40))); } catch (e) {} };

  function add(role, text, cls) {
    const row = document.createElement('div');
    row.className = 'row ' + role;
    if (role === 'bot') { const av = document.createElement('div'); av.className = 'av'; av.innerHTML = '<svg class="gl l-light" viewBox="0 0 100 100" aria-hidden="true"><path d="M53.8 92.0Q44.2 92.0 36.5 88.8Q28.8 85.6 24.3 79.3Q19.9 73.1 19.9 63.9Q19.9 53.7 24.8 46.0Q29.7 38.3 38.0 33.1Q46.4 27.9 56.6 25.2Q52.4 23.9 46.8 22.6Q41.3 21.3 34.9 21.3Q31.5 21.3 28.6 21.7Q25.6 22.1 23.4 22.7L21.4 9.9Q24.1 9.1 27.3 8.5Q30.4 8.0 33.8 8.0Q40.2 8.0 45.3 9.3Q50.5 10.7 55.0 12.4Q59.5 14.2 63.8 15.5Q68.1 16.9 72.5 16.9H76.3L77.5 31.0Q73.2 31.0 67.4 32.3Q61.7 33.6 55.7 36.2Q49.7 38.8 44.5 42.5Q39.4 46.3 36.2 51.2Q33.0 56.1 33.0 62.1Q33.0 68.1 36.0 71.8Q39.0 75.5 43.9 77.2Q48.9 78.8 55.0 78.8Q65.2 78.8 76.2 74.5L80.0 85.9Q73.2 89.1 66.4 90.5Q59.6 92.0 53.8 92.0ZM55.9 66.4Q53.0 66.4 50.9 64.4Q48.9 62.4 48.9 59.5Q48.9 56.6 50.9 54.6Q53.0 52.5 55.9 52.5Q58.7 52.5 60.7 54.6Q62.7 56.6 62.7 59.5Q62.7 62.4 60.7 64.4Q58.7 66.4 55.9 66.4Z" fill="none" stroke="url(#jg)" stroke-width="4.2" stroke-linejoin="round"/></svg><svg class="gl l-dark" viewBox="0 0 100 100" aria-hidden="true"><path d="M53.8 92.0Q44.2 92.0 36.5 88.8Q28.8 85.6 24.3 79.3Q19.9 73.1 19.9 63.9Q19.9 53.7 24.8 46.0Q29.7 38.3 38.0 33.1Q46.4 27.9 56.6 25.2Q52.4 23.9 46.8 22.6Q41.3 21.3 34.9 21.3Q31.5 21.3 28.6 21.7Q25.6 22.1 23.4 22.7L21.4 9.9Q24.1 9.1 27.3 8.5Q30.4 8.0 33.8 8.0Q40.2 8.0 45.3 9.3Q50.5 10.7 55.0 12.4Q59.5 14.2 63.8 15.5Q68.1 16.9 72.5 16.9H76.3L77.5 31.0Q73.2 31.0 67.4 32.3Q61.7 33.6 55.7 36.2Q49.7 38.8 44.5 42.5Q39.4 46.3 36.2 51.2Q33.0 56.1 33.0 62.1Q33.0 68.1 36.0 71.8Q39.0 75.5 43.9 77.2Q48.9 78.8 55.0 78.8Q65.2 78.8 76.2 74.5L80.0 85.9Q73.2 89.1 66.4 90.5Q59.6 92.0 53.8 92.0ZM55.9 66.4Q53.0 66.4 50.9 64.4Q48.9 62.4 48.9 59.5Q48.9 56.6 50.9 54.6Q53.0 52.5 55.9 52.5Q58.7 52.5 60.7 54.6Q62.7 56.6 62.7 59.5Q62.7 62.4 60.7 64.4Q58.7 66.4 55.9 66.4Z" fill="url(#jgd)"/></svg>'; row.appendChild(av); }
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
  const SUGGEST = ['شنو هو الذكاء الاصطناعي؟', 'عاوني نكتب رسالة لمدير الخدمة', 'ترجم ليا للفرنسية: صباح الخير', 'نصيحة باش نتعلم بسرعة'];
  function render() {
    msgsEl.innerHTML = '';
    if (!history.length) add('bot', 'السلام! أنا جاوبني.\nسولني أي حاجة بالدارجة، ولا مور لتبويب "تحميل" وحط رابط فيديو.');
    history.forEach((m) => add(m.role === 'user' ? 'user' : 'bot', m.content));
    const chips = $('chips'); chips.innerHTML = '';
    if (!history.length) SUGGEST.forEach((t) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => send(t); chips.appendChild(b); });
  }
  render();

  async function send(text) {
    $('chips').innerHTML = '';
    history.push({ role: 'user', content: text });
    add('user', text);
    const typing = add('bot', 'كنكتب...', 'typing');
    sendBtn.disabled = true;
    try {
      const r = await fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-12) }) });
      const j = await r.json();
      typing.remove();
      if (!r.ok) { add('bot', j.error || 'وقع مشكل', 'err'); history.pop(); }
      else { history.push({ role: 'assistant', content: j.reply }); add('bot', j.reply); }
    } catch (e) {
      typing.remove(); history.pop();
      add('bot', 'ما قدرتش نتصل. تأكد من الأنترنت وعاود. (إلا كان السيرفر نعس، كيحتاج شي 50 ثانية يفيق)', 'err');
    }
    save(); sendBtn.disabled = false; input.focus();
  }
  $('chat-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = input.value.trim();
    if (!t || sendBtn.disabled) return;
    input.value = ''; input.style.height = 'auto';
    send(t);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('chat-form').requestSubmit(); } });
  input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
  $('clear').addEventListener('click', () => { history = []; save(); render(); });

  // التبويبات
  function tab(name) {
    $('chat-view').hidden = name !== 'chat'; $('dl-view').hidden = name !== 'dl';
    $('tab-chat').classList.toggle('active', name === 'chat'); $('tab-dl').classList.toggle('active', name === 'dl');
  }
  $('tab-chat').onclick = () => tab('chat'); $('tab-dl').onclick = () => tab('dl');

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
      re.onclick = () => { $('url').value = it.url; setQ(it.q); $('dl-form').requestSubmit(); window.scrollTo(0, 0); };
      const rm = document.createElement('button'); rm.className = 'icon-btn'; rm.title = 'حيد'; rm.setAttribute('aria-label', 'حيد'); rm.innerHTML = ic('trash');
      rm.onclick = () => { dls.splice(idx, 1); saveDl(); renderHist(); };
      li.appendChild(info); li.appendChild(re); li.appendChild(rm); ul.appendChild(li);
    });
  }
  $('hist-clear').onclick = () => { dls = []; saveDl(); renderHist(); };
  renderHist();
  function prog(p, txt) { const w = $('dl-prog'); w.hidden = p === null; if (p === null) return; w.querySelector('i').style.width = p + '%'; w.querySelector('small').textContent = txt; }
  $('dl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = $('dl-status'), btn = $('dl-btn'), link = $('url').value.trim(), q = quality;
    btn.disabled = true; st.className = ''; st.textContent = 'كنبدا التحميل...'; prog(0, '0%');
    try {
      const r = await fetch('/api/download', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: link, quality: q }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'وقع مشكل');
      for (let i = 0; i < 600; i++) {
        await sleep(1500);
        const p = await (await fetch('/api/job/' + j.job)).json();
        if (p.status === 'running') { prog(p.progress || 0, (p.progress || 0) + '% · ' + p.seconds + ' ثانية'); st.textContent = p.title || 'كنحمل...'; continue; }
        prog(null);
        if (p.status === 'done') {
          st.textContent = '';
          const mp3 = p.ext === 'mp3';
          const a = document.createElement('a'); a.href = p.url; a.download = mp3 ? 'jawbni-audio.mp3' : 'jawbni-video.mp4';
          a.innerHTML = ic('download') + (mp3 ? ' نزّل الصوت (' : ' نزّل الفيديو (') + fmtSize(p.size) + ')';
          st.appendChild(a);
          dls.unshift({ url: link, title: p.title || '', q, size: p.size, t: Date.now() }); saveDl(); renderHist();
        } else { st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(p.error || 'وقع مشكل')); st.className = 'err'; }
        btn.disabled = false; return;
      }
      prog(null); st.textContent = 'طال بزاف. عاود جرب.';
    } catch (err) { prog(null); st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(err.message || 'ما قدرتش نتصل بالسيرفر. عاود جرب.')); st.className = 'err'; }
    btn.disabled = false;
  });

  // الوضع الليلي: كيتحفظ فالتليفون، وإلا ما تختارش كيتبع إعدادات التليفون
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
  let deferred;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; $('install').hidden = false; });
  $('install-btn').onclick = async () => { if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; } $('install').hidden = true; };
  $('install-x').onclick = () => { $('install').hidden = true; };
})();
