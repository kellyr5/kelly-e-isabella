// Rede primeiro, cópia guardada quando estiver sem internet. Só arquivos do próprio app.
const CACHE = 'casal-v6';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'app.js', 'extras.js', 'chat.js', 'ligacao.js', 'album.js', 'config.js', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png'];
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

// Notificações
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* sem conteúdo */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ chegou: d.tag }))));
  e.waitUntil(self.registration.showNotification(d.titulo || 'Kelly e Isabella', { body: d.corpo || '', tag: d.tag, renotify: !!d.tag, icon: 'icones/icone-192.png', lang: 'pt-BR', ...(d.tag === 'chamada' && { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] }), data: { aba: d.aba || 'inicio' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const aba = e.notification.data?.aba || 'inicio';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(self.registration.scope + '#' + aba);
    await c.focus().catch(() => {}); c.postMessage({ aba });
  }));
});
