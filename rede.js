'use strict';
/* Sem internet: avisa no topo e deixa os documentos guardados neste celular antes de precisar deles.
   O app em si abre pela cópia do sw.js, sem esperar a rede. */
const semRede = () => NUVEM && !!sessao && (navigator.onLine === false || falhasSync > 1);
function pintarRede() { const e = $('#rede'), n = semRede(); if (e.hidden === n) { e.hidden = !n; e.textContent = n ? 'Sem internet. Envia depois.' : ''; } }
addEventListener('offline', pintarRede); addEventListener('online', () => { falhasSync = 0; pintarRede(); }); setInterval(pintarRede, 2000); pintarRede();
let guardandoDocs = false; const naoDeu = new Set();   // tenta de novo na próxima vez que o app abrir
async function guardarDocs() {
  if (guardandoDocs || !NUVEM || !sessao || document.hidden || estadoSync !== 'ok' || semRede() || navigator.connection?.saveData) return;
  guardandoDocs = true;
  try {
    const docs = lista('documento');
    for (const i of docs) if (!naoDeu.has(i.id) && !await arqLer(i.id)) { try { await lerArquivo(i.id); } catch (e) { naoDeu.add(i.id); console.warn('guardar documento', e); } }
    if (docs.some(i => i.dados.mime === 'application/pdf') && !naoDeu.has('pdf') && navigator.serviceWorker?.controller && window.caches) { // o leitor de PDF também
      naoDeu.add('pdf'); for (const a of ['pdf.js', 'pdf.worker.js']) if (!await caches.match(noPdf(a))) await (await fetch(noPdf(a))).arrayBuffer();
    }
  } catch (e) { console.warn('guardar', e); } finally { guardandoDocs = false; }
}
setTimeout(guardarDocs, 6000); setInterval(guardarDocs, 60000);
navigator.storage?.persist?.().catch(() => {});   // pede ao celular para não apagar o que está guardado quando faltar espaço
