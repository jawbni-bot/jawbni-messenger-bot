// Service worker بسيط: كيخبي الواجهة، والـ API كيمشي دايما للشبكة
const CACHE = 'jawbni-v91';
const ASSETS = ['/', '/style.css', '/app.js', '/weather.js', '/weather.css', '/privacy.html', '/news.html', '/news.js', '/article.html', '/article.js', '/football.js', '/football.css', '/anime.js', '/anime.css', '/anime-playground.html', '/tv.html', '/tv.js', '/player.html', '/player.js', '/manifest.webmanifest', '/icon-192.png', '/logo-light.png', '/logo-dark.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
});
