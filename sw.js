// Rede primeiro, cópia guardada quando estiver sem internet. Só arquivos do próprio app.
const CACHE = 'casal-v1';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('casal-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const base = new URL('./', self.location).pathname;
  const relativo = url.pathname.slice(base.length) || './';
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !ARQUIVOS.includes(relativo)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
