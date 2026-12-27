'use strict';
/* Figurinhas do casal: guardadas uma vez na nuvem, valem para as duas. Vão no chat como imagem com a marca "figurinha". Usa chat.js e conversa.js. */
const MAX_FIG = 1024 * 1024, POR_VEZ = 600;
let modoPainel = ler('painel', 'emojis'), arrumando = false, trazendo = [], guardando = false;
const figurinhas = () => { const u = ler('figs-usadas', []), k = i => { const n = u.indexOf(i.id); return n < 0 ? 1e6 : n; }; return lista('figurinha').sort((a, b) => k(a) - k(b) || b.dados.em - a.dados.em); };
const olheiro = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; olheiro.unobserve(e.target); const d = itens[e.target.dataset.fig]?.dados; if (d) midiaUrl(d).then(u => { e.target.src = u; }).catch(() => { e.target.alt = 'Não carregou'; });
}), { rootMargin: '200px' });

function htmlPainel() {
  const abas = `<div class="abas-painel">${[['emojis', 'Emojis'], ['figurinhas', 'Figurinhas']].map(([k, n]) => `<button type="button" data-acao="painel" data-k="${k}" aria-pressed="${k === modoPainel}">${n}</button>`).join('')}</div>`; if (modoPainel === 'emojis') return abas + htmlEmojis('poe-emoji');
  const l = figurinhas();
  return abas + (l.length ? `<div class="dupla"><button type="button" class="botao leve" data-acao="trazer-figs">${ic('mais')}Adicionar</button><button type="button" class="botao leve" data-acao="arrumar-figs" aria-pressed="${arrumando}">${arrumando ? 'Pronto' : 'Tirar alguma'}</button></div>${arrumando ? '<p class="dica">Toque na figurinha que quer tirar.</p>' : ''}<div class="grade-fig ${arrumando ? 'arruma' : ''}">${l.map((i, k) => `<button type="button" data-acao="${arrumando ? 'tira-fig' : 'manda-fig'}" data-id="${esc(i.id)}" aria-label="${arrumando ? 'Tirar' : 'Enviar'} figurinha ${k + 1}"><img alt="" data-fig="${esc(i.id)}">${arrumando ? ic('fechar') : ''}</button>`).join('')}</div>`
    : '<div class="vazio">Nenhuma figurinha ainda.<button type="button" class="botao" data-acao="trazer-figs">Trazer do WhatsApp</button></div>');
}
function pintarPainel(topo) { const p = $('#emojis'); if (!p || p.hidden) return; const y = p.scrollTop; p.innerHTML = htmlPainel(); p.querySelectorAll('[data-fig]').forEach(i => { const u = urls.get(itens[i.dataset.fig]?.dados.caminho); if (u) i.src = u; else olheiro.observe(i); }); p.scrollTop = topo ? 0 : y; }

/* ---------- ler os arquivos ---------- */
async function tipoFig(b) { // confere pelo conteúdo, não pelo nome
  const h = String.fromCharCode(...new Uint8Array(await b.slice(0, 12).arrayBuffer()));
  return /^RIFF[^]{4}WEBP/.test(h) ? 'image/webp' : h.startsWith('\x89PNG') ? 'image/png' : h.startsWith('GIF8') ? 'image/gif' : null;
}
async function abrirZip(f) { // só as figurinhas de dentro da conversa exportada; o resto nem é lido
  const ini = Math.max(0, f.size - 65557), fim = new DataView(await f.slice(ini).arrayBuffer()); let p = fim.byteLength - 22; while (p >= 0 && fim.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) throw 'Esse .zip não abriu. Exporte a conversa de novo.';
  const tam = fim.getUint32(p + 12, true), onde = fim.getUint32(p + 16, true); if (onde === 0xffffffff) throw 'Esse .zip é grande demais para abrir aqui.';
  const b = await f.slice(onde, onde + tam).arrayBuffer(), d = new DataView(b), l = [];
  for (let i = 0; i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50;) {
    const n = d.getUint16(i + 28, true), nome = new TextDecoder().decode(new Uint8Array(b, i + 46, n)), dentro = d.getUint32(i + 20, true), real = d.getUint32(i + 24, true), jeito = d.getUint16(i + 10, true), lugar = d.getUint32(i + 42, true);
    if (/\.webp$/i.test(nome) && dentro && dentro <= MAX_FIG && real <= MAX_FIG && (jeito === 0 || jeito === 8)) l.push({ dentro, jeito, lugar });
    i += 46 + n + d.getUint16(i + 30, true) + d.getUint16(i + 32, true);
  }
  const saida = [];
  for (const x of l.slice(-POR_VEZ)) {
    const c = new DataView(await f.slice(x.lugar, x.lugar + 30).arrayBuffer()), de = x.lugar + 30 + c.getUint16(26, true) + c.getUint16(28, true), cru = f.slice(de, de + x.dentro);
    try { saida.push(x.jeito ? await desinflar(cru) : cru); } catch (e) { console.warn('zip', e); }
  }
  return saida;
}
async function desinflar(b) { // para no limite: um arquivo malfeito não enche a memória
  const r = b.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = []; let n = 0;
  for (let p; !(p = await r.read()).done;) { n += p.value.length; if (n > MAX_FIG) { r.cancel(); throw new Error('grande demais'); } partes.push(p.value); }
  return new Blob(partes);
}
async function prepararFigs(arquivos) {
  limparTrazidas(); abrir('Trazer figurinhas', '<p class="vazio" id="lendo">Lendo os arquivos…</p>'); const el = $('#lendo'), soltos = [], achadas = new Map(); let repetidas = 0, fora = 0;
  try {
    for (const f of arquivos) if (/\.zip$/i.test(f.name) || /zip/.test(f.type)) soltos.push(...await abrirZip(f)); else soltos.push(f);
    for (const f of soltos) {
      if (!el.isConnected) return limparTrazidas(achadas.values()); if (achadas.size >= POR_VEZ) { fora++; continue; }
      const mime = f.size <= MAX_FIG && await tipoFig(f); if (!mime) { fora++; continue; }
      const id = 'fig-' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer()))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
      if (achadas.has(id) || (itens[id] && !itens[id].apagado)) { repetidas++; continue; }
      let bmp; try { bmp = await createImageBitmap(f); } catch { fora++; continue; }
      const blob = new Blob([f], { type: mime }); achadas.set(id, { id, blob, url: URL.createObjectURL(blob), w: bmp.width, h: bmp.height, mime }); bmp.close(); if (achadas.size % 10 === 0) el.textContent = `Lendo os arquivos… ${achadas.size}`;
    }
  } catch (e) { console.warn(e); if (el.isConnected) el.textContent = typeof e === 'string' ? e : 'Não consegui ler esse arquivo.'; return; }
  if (!el.isConnected) return limparTrazidas(achadas.values()); trazendo = [...achadas.values()];
  if (!trazendo.length) { el.innerHTML = repetidas ? 'Essas figurinhas já estão guardadas.' : 'Não achei figurinhas aqui. Elas são arquivos que terminam em <b>.webp</b>.'; return; }
  const obs = [repetidas && `${repetidas} já ${repetidas > 1 ? 'estavam guardadas' : 'estava guardada'}`, fora && `${fora} ${fora > 1 ? 'ficaram' : 'ficou'} de fora`].filter(Boolean).join(' e ');
  el.outerHTML = `<p class="dica">Toque para tirar as que não quer.${obs ? ` ${obs}.` : ''}</p><button class="link" data-acao="marca-figs">Desmarcar todas</button><div class="grade-fig escolhe">${trazendo.map((x, k) => `<button type="button" data-acao="escolhe-fig" data-k="${k}" aria-pressed="true" aria-label="Figurinha ${k + 1}"><img alt="" loading="lazy" src="${x.url}">${ic('check')}</button>`).join('')}</div><div class="pe-fig"><button class="botao" id="guarda-figs" data-acao="guarda-figs"></button></div>`; contarFigs();
}
const limparTrazidas = (l = trazendo) => { for (const x of l) URL.revokeObjectURL(x.url); if (l === trazendo) trazendo = []; };
const escolhidas = () => [...folha.querySelectorAll('.escolhe [aria-pressed=true]')].map(b => trazendo[b.dataset.k]);
function contarFigs() { const n = escolhidas().length, b = $('#guarda-figs'); b.disabled = !n; b.textContent = n ? `Guardar ${n} figurinha${n > 1 ? 's' : ''}` : 'Escolha pelo menos uma'; $('[data-acao=marca-figs]', folha).textContent = n ? 'Desmarcar todas' : 'Marcar todas'; }
async function guardarFigs() {
  if (guardando) return; const l = escolhidas(), b = $('#guarda-figs'); if (!l.length) return; guardando = true; b.disabled = true; let feitas = [], falhou = 0, n = 0; const fila = [...l];
  const anota = () => { for (const x of feitas) itens[x.id] = { id: x.id, tipo: 'figurinha', dados: { caminho: `chat/${x.id}`, mime: x.mime, w: x.w, h: x.h, tam: x.blob.size, quem: eu, em: Date.now() }, apagado: false, versao: novoId(), sujo: true }; feitas = []; gravar('itens', itens); };
  try {
    await Promise.all([1, 2, 3].map(async () => { for (let x; falhou < 5 && (x = fila.shift());) {
      try { await nuvem(`/storage/v1/object/documentos/chat/${x.id}`, { method: 'POST', headers: { 'Content-Type': x.mime, 'x-upsert': 'true' }, body: x.blob }); await arqGravar(`chat/${x.id}`, { blob: x.blob }).catch(() => {}); feitas.push(x); n++; if (feitas.length >= 25) anota(); } catch (e) { console.warn('figurinha', e); falhou++; }
      if (b.isConnected) b.textContent = `Guardando ${n} de ${l.length}…`;
    } })); anota(); sincronizar();
  } finally { guardando = false; }
  if (b.isConnected) folha.close(); limparTrazidas(); arrumando = false; if (n) gravar('painel', modoPainel = 'figurinhas'); pintarPainel(true);
  const faltou = l.length - n; avisar(!n ? 'Não consegui guardar. Verifique a internet.' : faltou ? `${n} guardadas. ${faltou} não foram: escolha os arquivos de novo para completar.` : n > 1 ? `${n} figurinhas guardadas para as duas.` : 'Figurinha guardada para as duas.');
}
const guiaFigs = () => abrir('Trazer figurinhas', `<p class="dica">Escolha os arquivos das figurinhas. Elas ficam guardadas para as duas.</p>
  <details open><summary>No Android</summary><ol><li>Toque em <b>Escolher arquivos</b>, aqui embaixo.</li><li>Toque no menu ☰ e no nome do seu celular.</li><li>Entre em <b>Android, media, com.whatsapp, WhatsApp, Media, WhatsApp Stickers</b>.</li><li>Segure uma figurinha, marque as outras e confirme. No menu ⋮ dá para selecionar todas.</li></ol></details>
  <details><summary>No iPhone, ou se a pasta não aparecer</summary><ol><li>No WhatsApp, abra uma conversa com muitas figurinhas.</li><li>Toque em <b>Exportar conversa</b> e em <b>Anexar mídia</b>.</li><li>Salve o arquivo <b>.zip</b> no celular.</li><li>Volte aqui e escolha esse arquivo. O app só aproveita as figurinhas; as mensagens não saem do celular.</li></ol></details>
  <button class="botao" data-acao="escolher-figs">Escolher arquivos</button>`);
const anexoFig = d => ({ tipo: 'imagem', figurinha: true, caminho: d.caminho, mime: d.mime, w: d.w, h: d.h, tam: d.tam });
const idFig = a => a.caminho.replace('chat/', '');
folha.addEventListener('close', () => { if (!guardando) setTimeout(() => { if (!folha.open && !guardando) limparTrazidas(); }, 400); });
Object.assign(ACOES, {
  painel: b => { gravar('painel', modoPainel = b.dataset.k); arrumando = false; pintarPainel(true); }, 'trazer-figs': guiaFigs, 'arrumar-figs': () => { arrumando = !arrumando; pintarPainel(); },
  'escolher-figs': () => escolher({ multiple: true }, prepararFigs), 'guarda-figs': () => guardarFigs(),
  'escolhe-fig': b => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); contarFigs(); }, 'marca-figs': () => { const n = escolhidas().length; folha.querySelectorAll('.escolhe button').forEach(b => b.setAttribute('aria-pressed', !n)); contarFigs(); },
  'manda-fig': b => { const d = itens[b.dataset.id]?.dados; if (!d) return; gravar('figs-usadas', [b.dataset.id, ...ler('figs-usadas', []).filter(x => x !== b.dataset.id)].slice(0, 60)); porNaFila('', anexoFig(d)); },
  'tira-fig': b => { const i = itens[b.dataset.id], d = i?.dados; if (!d) return; apagar(i.id); pintarPainel(); avisar('Figurinha tirada para as duas.', { rotulo: 'Desfazer', fazer: () => { salvar('figurinha', d, i.id); pintarPainel(); } }); },   // o arquivo fica: mensagens antigas usam
  'ver-fig': async b => {
    const m = acharMsg(b.dataset.id); if (!m) return; const i = itens[idFig(m.anexo)], tem = i && !i.apagado;
    abrir('Figurinha', `<div class="uma-fig"><img alt="Figurinha"></div>${tem ? '<button class="botao" data-acao="repete-fig">Enviar também</button>' : '<button class="botao" data-acao="guarda-fig">Guardar nas figurinhas</button>'}`); folha.ids = [m.id]; const img = $('.uma-fig img', folha); try { img.src = await midiaUrl(m.anexo); } catch { img.alt = 'Não carregou. Verifique a internet.'; }
  },
  'repete-fig': () => { const m = acharMsg(folha.ids[0]); folha.close(); if (m) porNaFila('', anexoFig(m.anexo)); },
  'guarda-fig': () => { const a = acharMsg(folha.ids[0])?.anexo; folha.close(); if (a) { const { caminho, mime, w, h, tam } = a; salvar('figurinha', { caminho, mime, w, h, tam, quem: eu, em: Date.now() }, idFig(a)); avisar('Figurinha guardada para as duas.'); } },
});
