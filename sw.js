// Abre sempre pela cópia guardada, sem esperar a internet. Versão nova só entra inteira: ao publicar, mude o número do CACHE.
const CACHE = 'casal-v42';
const ARQUIVOS = ['./', 'index.html', 'style.css', 'tema.js', 'app.js', 'extras.js', 'chat.js', 'ligacao.js', 'inicio.js', 'album.js', 'aulas.js', 'financas.js', 'agenda.js', 'provas.js', 'validade.js', 'cantinho.js', 'ideias.js', 'remedios.js', 'caixa.js', 'leitor.js', 'conversa.js', 'figurinhas.js', 'avisos.js', 'rede.js', 'barra.js', 'config.js', 'manifest.webmanifest', 'icones/icone-180.png', 'icones/icone-192.png'];
const LEITOR = 'leitor-5.4.530';   // o leitor de PDF é grande e não muda: baixa uma vez e fica guardado entre as versões do app
// o ?v= pula as cópias de 10 minutos do navegador e do site; se um arquivo falhar, a versão antiga continua valendo
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(ARQUIVOS.map(async a => {
  const r = await fetch(`${a}?v=${CACHE}`, { cache: 'reload' }); if (!r.ok) throw new Error(a); await c.put(a, r);
}))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('casal-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const base = new URL('./', self.location).pathname;
  const relativo = url.pathname.slice(base.length) || './';
  if (e.request.method === 'GET' && url.origin === self.location.origin && relativo.startsWith('pdf/')) {
    return e.respondWith(caches.open(LEITOR).then(async c => await c.match(e.request) || fetch(e.request).then(r => { if (r.ok) e.waitUntil(c.put(e.request, r.clone())); return r; })));
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !ARQUIVOS.includes(relativo)) return;
  e.respondWith(caches.open(CACHE).then(async c => await c.match(relativo) || fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
    if (r.ok) e.waitUntil(c.put(relativo, r.clone()));
    return r;
  })));
});

// Notificações. As mensagens do chat se juntam numa só, uma por linha, até ela ser aberta ou dispensada.
let fila = Promise.resolve();   // uma de cada vez, para duas mensagens seguidas não se perderem
async function mostrar(d) {
  let titulo = d.titulo || 'Kelly e Isabella', corpo = d.corpo || '', extra = {};
  if (d.tag === 'chat') {
    const antes = (await self.registration.getNotifications({ tag: 'chat' })).at(-1)?.data;
    const linhas = [...(antes?.linhas || []), corpo].slice(-8), total = (antes?.total || 0) + 1;
    extra = { linhas, total };
    if (total > 1) { titulo += ` · ${total} mensagens`; corpo = linhas.join('\n'); }
  }
  await self.registration.showNotification(titulo, { body: corpo, tag: d.tag, renotify: !!d.tag, icon: 'icones/icone-192.png', lang: 'pt-BR', ...(d.tag === 'chamada' && { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] }), data: { aba: d.aba || 'inicio', ...extra } });
}
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* sem conteúdo */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ chegou: d.tag }))));
  e.waitUntil(fila = fila.catch(() => {}).then(() => mostrar(d)));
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
