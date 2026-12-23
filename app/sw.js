// Offline support: keep the app shell, the pictures and the Firebase SDK on the phone.
// v151: a weak connection must not keep the app waiting. Pages: network first, but after 3.5 s without an answer the saved copy opens.
// Files and pictures: the saved copy at once, and a fresh one is fetched behind it for next time (new versions have a new ?v=, so they are never stale).
// Firebase API calls (googleapis.com) are never cached here.
const CACHE = 'arctest-app-v29967604', PICS = 'arctest-app-pics';
const SHELL = ['./', 'index.html', 'imgs.js?v=29967604', 'howto.js?v=29967604', 'howto_en.js?v=29967604', 'i18n.js?v=29967604', 'pdf.js?v=29967604', 'ui.css?v=29967604', 'fx.js?v=29967604', 'story.js?v=29967604', 'muscles.js?v=29967604', 'app.js?v=29967604', 'cloud.js?v=29967604', 'manifest.webmanifest', 'manifest-light.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('arctest-app-') && k !== CACHE && k !== PICS).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (name, req, r) => { if (r && r.ok && r.status === 200) { const c = r.clone(); caches.open(name).then(x => x.put(req, c)).catch(() => { }); } return r; };
// How-to videos: saved on the phone the first time one is watched, after that never loaded again (a replaced video has a new ?p=).
// A player asks for a part of the file ("range") and needs a 206 answer; the first time it is passed on while it is still loading.
const video = async e => {
  const c = await caches.open(PICS), url = e.request.url, rg = /^bytes=(\d+)-(\d*)$/.exec(e.request.headers.get('range') || '');
  let r = await c.match(url); const fresh = !r;
  if (fresh) { r = await fetch(url); if (r.status !== 200) return r; e.waitUntil(c.put(url, r.clone()).catch(() => { })); }
  if (!rg) return r;
  const type = r.headers.get('content-type') || 'video/mp4', part = (body, a, b, n) => new Response(body, { status: 206, headers: { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${a}-${b}/${n}`, 'Content-Length': String(b - a + 1) } });
  const from = +rg[1], len = +r.headers.get('content-length');
  if (fresh && !from && !rg[2] && len && !r.headers.get('content-encoding')) return part(r.body, 0, len - 1, len);
  const all = await r.blob(), to = Math.min(rg[2] ? +rg[2] : all.size - 1, all.size - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.size}` } });
  return part(all.slice(from, to + 1), from, to, all.size);
};
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.searchParams.has('x') || !(u.origin === location.origin || u.hostname === 'www.gstatic.com')) return;
  if (e.request.mode === 'navigate') {
    const saved = () => caches.match(e.request).then(m => m || caches.match('index.html'));
    if (navigator.onLine === false) return e.respondWith(saved().then(m => m || fetch(e.request)));   // surely no internet: do not wait at all
    const net = fetch(new Request(e.request, { cache: 'no-cache' })).then(r => keep(CACHE, e.request, r));
    const slow = new Promise(res => setTimeout(res, 3500)).then(saved).then(m => m || net);
    e.respondWith(Promise.race([net.catch(saved), slow]).then(r => r || Response.error()));
    e.waitUntil(net.catch(() => { })); return;
  }
  if (/\.mp4$/i.test(u.pathname)) { const p = video(e); e.waitUntil(p.catch(() => { })); return e.respondWith(p); }
  const name = /\.(webp|png|jpe?g|svg|gif)$/i.test(u.pathname) ? PICS : CACHE;
  e.respondWith(caches.match(e.request).then(m => {
    const net = fetch(e.request).then(r => keep(name, e.request, r));
    if (!m) return name === PICS ? net.catch(x => caches.match(e.request, { ignoreSearch: true }).then(o => o || Promise.reject(x))) : net;   // no internet: an older copy of the picture is better than none
    e.waitUntil(net.catch(() => { })); return m;
  }));
});
