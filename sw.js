// Abre sempre pela cópia guardada, sem esperar a internet. Versão nova só entra inteira: ao publicar, mude o número do CACHE.
const CACHE = 'casal-v44';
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

// O botão "Tomei" do aviso: marca na nuvem sem abrir o app e deixa um recado para o app deste celular (remedios.js)
self.window = self; try { importScripts('config.js'); } catch (e) { console.warn(e); }
const RECADOS = 'recados-tomei', dois = n => String(n).padStart(2, '0');
async function tomei({ hora, dia, codigo }, tag) {
  const n = new Date(), relogio = `${dois(n.getHours())}:${dois(n.getMinutes())}`, em = `${n.getFullYear()}-${dois(n.getMonth() + 1)}-${dois(n.getDate())}T${relogio}:${dois(n.getSeconds())}.${String(n.getMilliseconds()).padStart(3, '0')}`;
  let guardou = false, marcou = false;
  try { await (await caches.open(RECADOS)).put(`recado/${dia}/${hora.replace(':', '')}`, new Response(JSON.stringify({ dia, hora, em }))); guardou = true; } catch (e) { console.warn(e); }
  for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ tomei: true });
  try {
    const { supabaseUrl, supabaseKey } = self.CONFIG, r = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/remedio_tomei`, { method: 'POST', signal: AbortSignal.timeout?.(15000), headers: { apikey: supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ codigo }) });
    marcou = r.ok && await r.json() === true;
  } catch (e) { console.warn(e); }
  const base = { tag, silent: true, icon: 'icones/icone-192.png', lang: 'pt-BR', data: { aba: 'remedios' } };
  if (!marcou) return self.registration.showNotification(guardou ? 'Guardado neste celular' : 'Não consegui marcar', { ...base, body: guardou ? 'Toque para abrir o app e enviar.' : 'Toque para marcar no app.' });
  await self.registration.showNotification('Remédio marcado', { ...base, body: `Tomado às ${relogio}.` });
  await new Promise(r => setTimeout(r, 4000)); for (const x of await self.registration.getNotifications({ tag })) if (x.title === 'Remédio marcado') x.close();
}

// Notificações. As mensagens do chat se juntam numa só, uma por linha, até ela ser aberta ou dispensada.
let fila = Promise.resolve();   // uma de cada vez, para duas mensagens seguidas não se perderem
async function mostrar(d) {
  let titulo = d.titulo || 'Kelly e Isabella', corpo = d.corpo || '', extra = {}, tag = d.tag, botoes;
  if (d.tag === 'chat') {
    const antes = (await self.registration.getNotifications({ tag: 'chat' })).at(-1)?.data;
    const linhas = [...(antes?.linhas || []), corpo].slice(-8), total = (antes?.total || 0) + 1;
    extra = { linhas, total };
    if (total > 1) { titulo += ` · ${total} mensagens`; corpo = linhas.join('\n'); }
  }
  if (tag?.startsWith('remedio-') && tag.includes('~')) {   // remedio-hora~dia~código~quantos
    const [t, dia, codigo, n] = tag.split('~'); tag = t; extra = { dia, codigo, hora: t.slice(8) }; botoes = [{ action: 'tomei', title: +n > 1 ? `Tomei os ${n}` : 'Tomei' }];
  }
  await self.registration.showNotification(titulo, { body: corpo, tag, renotify: !!tag, ...(botoes && { actions: botoes }), icon: 'icones/icone-192.png', lang: 'pt-BR', ...(d.tag === 'chamada' && { requireInteraction: true, vibrate: [500, 250, 500, 250, 500, 250, 500] }), data: { aba: d.aba || 'inicio', ...extra } });
}
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* sem conteúdo */ }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => cs.forEach(c => c.postMessage({ chegou: d.tag }))));
  e.waitUntil(fila = fila.catch(() => {}).then(() => mostrar(d)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'tomei' && e.notification.data?.codigo) return e.waitUntil(tomei(e.notification.data, e.notification.tag));
  const aba = e.notification.data?.aba || 'inicio';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async cs => {
    const c = cs.find(x => x.url.startsWith(self.registration.scope));
    if (!c) return self.clients.openWindow(self.registration.scope + '#' + aba);
    await c.focus().catch(() => {}); c.postMessage({ aba });
  }));
});
