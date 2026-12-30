// Offline cache for the web game. Bump VERSION on every release.
const VERSION = 'pv-0.1.1';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'privacy.html',
  'js/main.js', 'js/data.js', 'js/logic.js', 'js/state.js', 'js/api.js', 'js/config.js', 'js/city3d.js', 'js/view3d.js', 'js/art.js', 'js/ui.js', 'js/sfx.js',
  'vendor/three.module.js', 'fonts/inter-latin-wght-normal.woff2', 'fonts/bricolage-grotesque-latin-wght-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // never cache the score server
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
