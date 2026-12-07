(function () {
  const $ = (id) => document.getElementById(id);
  const msgsEl = $('msgs'), input = $('input'), sendBtn = $('send');
  let history = [];
  try { history = JSON.parse(localStorage.getItem('jawbni-history') || '[]'); } catch (e) {}
  const save = () => { try { localStorage.setItem('jawbni-history', JSON.stringify(history.slice(-40))); } catch (e) {} };

  function add(role, text, cls) {
    const row = document.createElement('div');
    row.className = 'row ' + role;
    if (role === 'bot') { const av = document.createElement('div'); av.className = 'av'; av.textContent = 'ج'; row.appendChild(av); }
    const d = document.createElement('div');
    d.className = 'm' + (cls ? ' ' + cls : '');
    if (cls === 'typing') d.innerHTML = '<span class="dots"><span></span><span></span><span></span></span>';
    else d.textContent = text;
    if (role === 'bot' && !cls) {
      const cp = document.createElement('button'); cp.className = 'cp'; cp.textContent = 'نسخ';
      cp.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(text); cp.textContent = 'تنسخ ✓'; setTimeout(() => (cp.textContent = 'نسخ'), 1500); };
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
    if (!history.length) add('bot', 'السلام! أنا جاوبني 👋\nسولني أي حاجة بالدارجة، ولا مور لتبويب "تحميل" وحط رابط فيديو.');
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
    btn.disabled = true; st.textContent = 'كنبدا التحميل... ⏳';
    try {
      const r = await fetch('/api/download', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: $('url').value.trim() }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'وقع مشكل');
      for (let i = 0; i < 600; i++) {
        await sleep(2000);
        const p = await (await fetch('/api/job/' + j.job)).json();
        if (p.status === 'running') { st.textContent = 'كنحمل... ' + p.seconds + ' ثانية ⏳ (الفيديوهات الكبار كياخدو شي دقايق)'; continue; }
        if (p.status === 'done') {
          st.textContent = '';
          const a = document.createElement('a'); a.href = p.url; a.download = 'jawbni-video.mp4';
          const mb = p.size / 1048576;
          a.textContent = '⬇️ نزّل الفيديو (' + (mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB') + ')';
          st.appendChild(a);
        } else { st.textContent = '❌ ' + (p.error || 'وقع مشكل'); }
        btn.disabled = false; return;
      }
      st.textContent = '❌ طال بزاف. عاود جرب.';
    } catch (err) { st.textContent = '❌ ' + (err.message || 'ما قدرتش نتصل بالسيرفر. عاود جرب.'); }
    btn.disabled = false;
  });

  // الوضع الليلي: كيتحفظ فالتليفون، وإلا ما تختارش كيتبع إعدادات التليفون
  const root = document.documentElement, themeBtn = $('theme'), metaTheme = document.querySelector('meta[name=theme-color]');
  const isDark = () => (root.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
  function paintTheme() { themeBtn.textContent = isDark() ? '☀️' : '🌙'; themeBtn.title = isDark() ? 'الوضع النهاري' : 'الوضع الليلي'; if (metaTheme) metaTheme.content = isDark() ? '#0b1020' : '#e9f0ff'; }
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
