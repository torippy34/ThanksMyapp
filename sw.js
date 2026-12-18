// Plandeck：アプリの画面ファイルをキャッシュして、起動を速く・オフラインでも開けるようにする
// 通信できるときは常に最新を取りに行く（更新がすぐ反映されるように）
const CACHE = 'plandeck-v30';
const SHELL = ['./', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-180.png', 'js/main.js', 'js/util.js', 'js/ui.js', 'js/feeds.js', 'js/people.js', 'js/reader.js', 'js/chat.js', 'js/mail.js', 'js/tasks.js', 'js/faces.js', 'js/calendar.js', 'js/cover.js', 'js/store.js', ...['fujisaki','morikawa','hayase','sakurai','mizuno','shiraishi','sasaki','nishimura','ono','nakamura','onodera','takahashi', 'matsuda', 'miyashita', 'ichinose', 'akiyama'].map((n) => `img/people/${n}.jpg`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
