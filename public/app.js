(function () {
  const IC = {"moon": "<path d=\"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z\"/>", "sun": "<circle cx=\"12\" cy=\"12\" r=\"4\"/><path d=\"M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41\"/>", "newchat": "<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/><path d=\"M18.4 2.6a2 2 0 0 1 3 3L12.4 14.6l-4 1 1-4Z\"/>", "chat": "<path d=\"M7.9 20A9 9 0 1 0 4 16.1L2 22Z\"/>", "download": "<path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/><path d=\"M12 15V3\"/>", "send": "<path d=\"m22 2-7 20-4-9-9-4Z\"/><path d=\"M22 2 11 13\"/>", "phone": "<rect width=\"14\" height=\"20\" x=\"5\" y=\"2\" rx=\"2\"/><path d=\"M12 18h.01\"/>", "x": "<path d=\"M18 6 6 18M6 6l12 12\"/>", "alert": "<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 8v4M12 16h.01\"/>", "copy": "<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>", "check": "<path d=\"M20 6 9 17l-5-5\"/>"};
  const ic = (n) => '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[n] + '</svg>';
  const $ = (id) => document.getElementById(id);
  const msgsEl = $('msgs'), input = $('input'), sendBtn = $('send');
  let history = [];
  try { history = JSON.parse(localStorage.getItem('jawbni-history') || '[]'); } catch (e) {}
  const save = () => { try { localStorage.setItem('jawbni-history', JSON.stringify(history.slice(-40))); } catch (e) {} };

  function add(role, text, cls) {
    const row = document.createElement('div');
    row.className = 'row ' + role;
    if (role === 'bot') { const av = document.createElement('div'); av.className = 'av'; av.innerHTML = '<img class="l-light" src="/logo-light.png" alt=""><img class="l-dark" src="/logo-dark.png" alt="">'; row.appendChild(av); }
    const d = document.createElement('div');
    d.className = 'm' + (cls ? ' ' + cls : '');
    if (cls === 'typing') d.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
    else d.textContent = text;
    if (role === 'bot' && !cls) {
      const cp = document.createElement('button'); cp.className = 'cp'; cp.textContent = 'نسخ';
      cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(text); cp.textContent = 'تنسخ'; setTimeout(() => (cp.textContent = 'نسخ'), 1500); };
      d.appendChild(cp);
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

  // التحميل (كيبدا job فالسيرفر وكنسولو على الحالة)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  $('dl-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = $('dl-status'), btn = $('dl-btn');
    btn.disabled = true; st.className = ''; st.textContent = 'كنبدا التحميل...';
    try {
      const r = await fetch('/api/download', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: $('url').value.trim() }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'وقع مشكل');
      for (let i = 0; i < 600; i++) {
        await sleep(2000);
        const p = await (await fetch('/api/job/' + j.job)).json();
        if (p.status === 'running') { st.textContent = 'كنحمل... ' + p.seconds + ' ثانية (الفيديوهات الكبار كياخدو شي دقايق)'; continue; }
        if (p.status === 'done') {
          st.textContent = '';
          const a = document.createElement('a'); a.href = p.url; a.download = 'jawbni-video.mp4';
          const mb = p.size / 1048576;
          a.innerHTML = ic('download') + ' نزّل الفيديو (' + (mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB') + ')';
          st.appendChild(a);
        } else { st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(p.error || 'وقع مشكل')); st.className = 'err'; }
        btn.disabled = false; return;
      }
      st.textContent = 'طال بزاف. عاود جرب.';
    } catch (err) { st.innerHTML = ic('alert') + ' '; st.appendChild(document.createTextNode(err.message || 'ما قدرتش نتصل بالسيرفر. عاود جرب.')); st.className = 'err'; }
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
