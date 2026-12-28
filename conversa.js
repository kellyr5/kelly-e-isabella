'use strict';
/* O que deixa o chat completo: reações, editar, apagar, marcar, fixar, buscar, mídia, emojis, situação da outra e gestos de gravar. Usa o chat.js. */
Object.assign(DESENHOS, {
  carinha: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14a4 4 0 007 0M9 9.500v.500M15 9.500v.500"/>', teclado: '<rect x="3" y="6" width="18" height="12" rx="2.500"/><path d="M7 10h.01M11 10h.01M15 10h.01M8 14h8"/>',
  lupa: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>', estrela: '<path d="M12 4l2.500 5.200 5.700.700-4.200 3.900 1.100 5.700-5.100-2.800-5.100 2.800L8 13.800 3.800 9.900l5.700-.700z"/>',
  alfinete: '<path d="M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6"/>', lapis: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>', baixo: '<path d="M6 9l6 6 6-6"/>', cima: '<path d="M6 15l6-6 6 6"/>',
  lugar: '<path d="M12 21c-4-5-6.500-8-6.500-11a6.500 6.500 0 0113 0c0 3-2.500 6-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>', trava: '<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 018 0v3"/>', proibido: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>',
});
const RAPIDAS = ['👍', '❤️', '😂', '😮', '😢', '🙏'], MAX_EDITAR = 15 * 60000;
const semBanco = e => { console.warn('chat', e); avisar(e?.status === 404 || !novoAqui() ? 'Falta preparar o chat no Supabase.' : 'Não consegui. Verifique a internet.'); };

/* ---------- situação da outra ---------- */
function pintarStatus() {
  const el = $('#status'); if (!el) return; const s = daOutra; let t = '';
  if (s.fazendo) t = s.fazendo === 'audio' ? 'gravando áudio…' : 'digitando…'; else if (s.online) t = 'online';
  else if (s.visto) { const d = iso(new Date(s.visto)); t = `visto por último ${d === hoje() ? 'hoje' : d === somaDias(hoje(), -1) ? 'ontem' : fmt(d, { day: '2-digit', month: '2-digit' })} às ${hm(s.visto)}`; }
  if (el.textContent !== t) el.textContent = t; el.classList.toggle('fazendo', !!s.fazendo);
}

/* ---------- reações ---------- */
const htmlReacoes = m => { const r = Object.entries(m.reacoes || {}).filter(([q]) => q in NOMES); return r.length ? `<button type="button" class="reacoes" data-acao="reacoes" data-id="${esc(m.id)}" aria-label="Reações: ${esc(r.map(([q, x]) => `${NOMES[q]} ${x}`).join(', '))}">${esc([...new Set(r.map(x => x[1]))].join(''))}${r.length > 1 ? ' ' + r.length : ''}</button>` : ''; };
async function reagir(id, emoji) {
  const m = acharMsg(id); desmarcar(); if (!m) return; const nova = m.reacoes?.[eu] === emoji ? null : emoji;
  const r = { ...m.reacoes }; if (nova) { r[eu] = nova; recentes(nova); } else delete r[eu]; m.reacoes = r; pintarChat();
  try { await rpc('chat_reagir', { id, emoji: nova }); } catch (e) { semBanco(e); } buscarChat();
}
function posicionarReacoes() {
  const b = $('#reagir'); if (!b) return; const l = marcadas(), m = l[0], pode = novoAqui() && l.length === 1 && !m.apagada && conversa.some(x => x.id === m.id), n = pode && naLista(m.id);
  b.hidden = !n; if (!n) { b.dataset.id = ''; return; }
  if (b.dataset.id !== m.id + (m.reacoes?.[eu] || '')) { b.dataset.id = m.id + (m.reacoes?.[eu] || ''); b.innerHTML = RAPIDAS.map(x => `<button type="button" data-acao="reage" data-e="${x}" aria-label="Reagir com ${x}" aria-pressed="${m.reacoes?.[eu] === x}">${x}</button>`).join('') + `<button type="button" class="ico" data-acao="reage-mais" aria-label="Outros emojis">${ic('mais')}</button>`; }
  const c = $('.chat').getBoundingClientRect(), r = n.getBoundingClientRect(), a = $('#msgs').getBoundingClientRect(), alto = 56;
  const y = r.top - alto - 6 >= a.top ? r.top - alto - 6 : Math.min(r.bottom + 6, a.bottom - alto - 6);
  b.style.top = Math.max(a.top + 6, y) - c.top + 'px'; b.classList.toggle('direita', m.de === eu);
}

/* ---------- emojis ---------- */
const EMOJIS = [['Carinhas', '😀😃😄😁😆😅😂🤣🥹😊😇🙂🙃😉😌😍🥰😘😗😙😚😋😛😝😜🤪🤨🧐🤓😎🥳🤩😏😒😞😔😟😕🙁😣😖😫😩🥺😢😭😤😠😡🤬🤯😳🥵🥶😱😨😰😥😓🤗🤔🫣🤭🤫🫡🤥😶😐😑😬🙄😯😮😲🥱😴🤤😪😵🤐🥴🤢🤮🤧😷🤒🤕🤑🤠😈👻💀👽🤖🎃😺😻🙈🙉🙊'],
  ['Amor e gestos', '❤️🧡💛💚🩵💙💜🖤🤍🤎💔❤️‍🔥💕💞💓💗💖💘💝💌💋💍👩‍❤️‍👩👩‍❤️‍💋‍👩👭👍👎👌🤌🤏✌️🤞🫰🤟🤘🤙👈👉👆👇👋✋🖐️👏🙌🫶👐🤝🙏💪✍️💅🤳👀🧠🫂'], ['Bichos e natureza', '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🐔🐧🐦🐤🦆🦉🐴🦄🐝🦋🐌🐞🐢🐍🐙🐠🐬🐳🦈🌵🌲🌴🌱🌿🍀🌷🌹🌺🌸🌼🌻💐🍄🌙⭐🌟✨⚡🔥🌈☀️⛅🌧️❄️☃️🌊'],
  ['Comida', '🍎🍌🍉🍇🍓🍒🥭🍍🥥🥑🍅🌽🥕🍞🧀🥚🍳🥓🍔🍟🍕🌭🥪🌮🥗🍝🍜🍣🍚🍗🥩🍦🍩🍪🎂🍰🧁🍫🍿🍬☕🍵🧉🥤🍺🍻🥂🍷🍹'], ['Passeios e lazer', '⚽🏀🏐🎾🏆🎮🎲🎯🎨🎬🎤🎧🎸🎹📷🎁🎈🎉🎊🚗🚌🚲🏍️✈️🚀🏠🏡🏖️🏕️⛰️🎡🎢🗺️🏃‍♀️🧘‍♀️🏊‍♀️🛌🛍️'],
  ['Objetos e sinais', '📱💻⌚💡🔑🔒📚📖✏️📝📅📌📎✂️💰💳💸🧾💊🩺🧹🧺🛒🧸💄👑🎒☂️✅❌❓❗💯⏰⏳🔔🎵➕➖♻️💤💬📍🇧🇷🏳️‍🌈']];
const separar = t => window.Intl?.Segmenter ? [...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(t)].map(x => x.segment) : [...t];
const recentes = x => { const l = ler('emojis', []); if (!x) return l; gravar('emojis', [x, ...l.filter(y => y !== x)].slice(0, 24)); };
const htmlEmojis = acao => [...(recentes().length ? [['Recentes', null]] : []), ...EMOJIS].map(([n, t]) => `<h3>${n}</h3><div class="grade-emoji">${(t ? separar(t) : recentes()).map(x => `<button type="button" data-acao="${acao}" data-e="${esc(x)}" aria-label="${esc(x)}">${esc(x)}</button>`).join('')}</div>`).join('');
function painelEmojis(abrirPainel) {
  const p = $('#emojis'); if (!p) return; const l = $('#msgs'), noFim = l.scrollHeight - l.scrollTop - l.clientHeight < 80;
  p.hidden = !abrirPainel; const b = $('#botao-emoji'); b.innerHTML = ic(abrirPainel ? 'teclado' : 'carinha'); b.setAttribute('aria-label', abrirPainel ? 'Voltar ao teclado' : 'Emojis');
  if (abrirPainel) { $('#texto').blur(); arrumando = false; pintarPainel(true); } if (noFim) l.scrollTop = l.scrollHeight; acertar();
}
document.addEventListener('focusin', e => { if (e.target.id === 'texto' && !$('#emojis').hidden && matchMedia('(pointer:coarse)').matches) painelEmojis(false); });

/* ---------- editar e apagar ---------- */
let editando = null;
const podeEditar = m => novoAqui() && m?.de === eu && !m.apagada && !!m.texto && Date.now() - new Date(m.em) < MAX_EDITAR && conversa.some(x => x.id === m.id);
function editar(m) {
  responder(null); const t = $('#texto'); if (!m) { if (editando) { editando = null; t.value = ler('rascunho', ''); t.dispatchEvent(new Event('input', { bubbles: true })); } return; }
  editando = m.id; const el = $('#citacao'); el.hidden = false; el.innerHTML = `<div class="cita ${eu}"><b>Editar mensagem</b><span>${esc(m.texto)}</span></div><button type="button" class="ico" data-acao="sem-citar" aria-label="Cancelar edição">${ic('fechar')}</button>`;
  t.value = m.texto; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus();
}
async function salvarEdicao(texto) {
  const id = editando, m = acharMsg(id), antes = m?.texto; if (!m || texto === antes) return editar(null); m.texto = texto; m.editada = true; editar(null); pintarChat();
  try { if (await rpc('chat_editar', { id, texto }) === false) { m.texto = antes; avisar('Só dá para editar até 15 minutos depois de enviar.'); } } catch (e) { m.texto = antes; semBanco(e); if (noChat() && !editando && podeEditar(m)) { editar(m); $('#texto').value = texto; } }   // o que foi escrito não se perde
  pintarChat(); buscarChat();
}
function perguntarApagar(ids) {
  const l = ids.map(acharMsg).filter(Boolean), minhas = l.length && l.every(m => m.de === eu && !m.apagada && conversa.includes(m)); if (!l.length) return;
  abrir(l.length > 1 ? `Apagar ${l.length} mensagens?` : 'Apagar mensagem?', `${minhas ? '<button class="botao perigo" data-acao="apaga-todas">Apagar para as duas</button>' : ''}<button class="botao leve" data-acao="apaga-mim">Apagar para mim</button><button class="botao leve" data-acao="fechar">Cancelar</button><p class="dica fim">“Para mim” some só neste celular.</p>`); folha.ids = l.map(m => m.id);
}
async function apagarMsgs(ids) {
  const anexos = ids.map(id => acharMsg(id)?.anexo).filter(a => a && !a.figurinha); desmarcar();
  try {
    if (novoAqui()) { await rpc('chat_apagar', { ids }); for (const id of ids) { const m = acharMsg(id); if (m) Object.assign(m, { texto: '', anexo: null, resposta: null, reacoes: {}, editada: false, apagada: true }); } }
    else for (const id of ids) { await nuvem(`/rest/v1/mensagens?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }); conversa = conversa.filter(m => m.id !== id); }
    for (const a of anexos) { await arqApagar(a.caminho); await nuvem(`/storage/v1/object/documentos/${a.caminho}`, { method: 'DELETE' }).catch(e => console.warn(e)); }
  } catch (e) { console.warn(e); avisar('Não consegui apagar.'); }
  pintarChat(); buscarChat();
}
function esconder(ids) {
  desmarcar(); ids.forEach(id => escondidas.add(id)); const salva = () => gravar('escondidas', [...escondidas].slice(-2000)); salva(); pintarChat();
  avisar(ids.length > 1 ? 'Mensagens apagadas para você.' : 'Mensagem apagada para você.', { rotulo: 'Desfazer', fazer: () => { ids.forEach(id => escondidas.delete(id)); salva(); pintarChat(); } });
}

/* ---------- marcar com estrela e fixar ---------- */
const idMarca = id => `marca-${eu}-${id}`, marcada = id => !!itens[idMarca(id)] && !itens[idMarca(id)].apagado;
function pintarFixada() {
  const el = $('#fixada'); if (!el) return; const i = itens['chat-fixada'], d = i && !i.apagado && i.dados.ate > Date.now() ? i.dados : null, m = d && acharMsg(d.msg), tem = d && !m?.apagada && !escondidas.has(d.msg);
  el.hidden = !tem; const h = tem ? `<button type="button" data-acao="ver-citada" data-id="${esc(d.msg)}">${ic('alfinete')}<span>${esc(m ? citar(m).t : d.t)}</span></button><button type="button" class="ico" data-acao="desafixar" aria-label="Desafixar">${ic('fechar')}</button>` : ''; if (el.html !== h) { el.html = h; el.innerHTML = h; }
}

/* ---------- buscar, mídia e marcadas ---------- */
let busca = null, relogioBusca = 0;
const pedir = async filtro => { const l = await (await nuvem(`/rest/v1/mensagens?${colunas()}&${filtro}&order=em.desc,id.desc&limit=200`)).json(); l.forEach(m => outras.set(m.id, m)); return l.filter(m => !m.apagada && !escondidas.has(m.id)); };
const comTexto = q => `texto=ilike.${encodeURIComponent('*' + q.replace(/[*%_\\]/g, '_') + '*')}`;
function abrirBusca(sim) { if (!$('.chat')) return; busca = sim ? { l: [], k: -1 } : null; $('.chat').classList.toggle('buscando', sim); $('#busca-chat').value = ''; $('#busca-n').textContent = ''; if (sim) $('#busca-chat').focus(); acertar(); }
async function buscarTexto(q) {
  if (!busca) return; const minha = busca = { l: [], k: -1 }; if (q.length < 2) { $('#busca-n').textContent = ''; return; }
  try { const l = await pedir(comTexto(q)); if (busca !== minha) return; minha.l = l; if (!l.length) { $('#busca-n').textContent = 'Nada'; return; } irBusca(1); } catch (e) { console.warn(e); if (busca === minha) $('#busca-n').textContent = 'Sem internet'; }
}
function irBusca(p) { if (!busca?.l.length) return; busca.k = Math.max(0, Math.min(busca.l.length - 1, busca.k + p)); $('#busca-n').textContent = `${busca.k + 1} de ${busca.l.length}`; verCitada(busca.l[busca.k].id); }
const linhaMsg = m => `<button type="button" class="linha achada" data-acao="ir-msg" data-id="${esc(m.id)}"><span class="corpo"><small>${m.de === eu ? 'Você' : NOMES[m.de]}, ${fmt(iso(new Date(m.em)), { day: '2-digit', month: '2-digit', year: '2-digit' })} às ${hm(m.em)}</small>${esc(citar(m).t)}</span></button>`;
const ABAS_MIDIA = { midia: ['Fotos e vídeos', 'anexo->>tipo=in.(imagem,video)&anexo->>figurinha=is.null'], arquivos: ['Arquivos', 'anexo->>tipo=eq.arquivo'], links: ['Links', comTexto('http')] };
async function verGaleria(k = 'midia') {
  abrir('Mídia, links e arquivos', `<div class="chips">${Object.entries(ABAS_MIDIA).map(([x, [n]]) => `<button data-acao="galeria-chat" data-k="${x}" aria-pressed="${x === k}">${n}</button>`).join('')}</div><div id="achados"><p class="vazio">Abrindo…</p></div>`); const el = $('#achados', folha);
  try {
    const l = await pedir(ABAS_MIDIA[k][1]); if (!el.isConnected) return;
    el.innerHTML = !l.length ? `<p class="vazio">Nada por aqui ainda.</p>` : k === 'midia' ? `<div class="grade-midia">${l.map(htmlAnexo).join('')}</div>` : k === 'arquivos' ? l.map(htmlAnexo).join('') : l.map(m => `<div class="linha"><span class="corpo"><small>${m.de === eu ? 'Você' : NOMES[m.de]}, ${fmt(iso(new Date(m.em)), { day: '2-digit', month: '2-digit' })}</small>${(m.texto.match(/https?:\/\/[^\s<]+/g) || []).map(comLinks).join('<br>')}</span></div>`).join('');
    el.querySelectorAll('[data-foto]').forEach(f => observador.observe(f));
  } catch (e) { console.warn(e); if (el.isConnected) el.innerHTML = '<p class="vazio">Não consegui abrir. Verifique a internet.</p>'; }
}
async function verMarcadas() {
  abrir('Mensagens marcadas', '<div id="achados"><p class="vazio">Abrindo…</p></div>'); const el = $('#achados', folha), ids = lista('marcada').filter(i => i.dados.quem === eu).map(i => i.dados.msg).slice(-100);
  try { const l = ids.length ? await pedir(`id=in.(${ids.map(encodeURIComponent).join(',')})`) : []; if (el.isConnected) el.innerHTML = l.map(linhaMsg).join('') || '<p class="vazio">Segure uma mensagem e toque na estrela para guardar aqui.</p>'; }
  catch (e) { console.warn(e); if (el.isConnected) el.innerHTML = '<p class="vazio">Não consegui abrir. Verifique a internet.</p>'; }
}

/* ---------- segurar para gravar ---------- */
let puxo = null, semClique = 0;
const fimDoPuxo = () => { puxo = null; $('.escrever')?.classList.remove('segura'); $('.escrever')?.style.removeProperty('--dx'); };
document.addEventListener('pointerdown', e => {
  const b = e.target.closest?.('#gravar'); if (!b || grav || e.button > 0) return; semClique = Date.now() + 100000;
  puxo = { id: e.pointerId, x: e.clientX, y: e.clientY, t: Date.now() }; $('.escrever').classList.add('segura'); try { b.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ } gravarAudio(); navigator.vibrate?.(15);
});
document.addEventListener('pointermove', e => {
  if (puxo?.id !== e.pointerId) return; const dx = Math.min(0, e.clientX - puxo.x), dy = e.clientY - puxo.y; $('.escrever')?.style.setProperty('--dx', Math.max(-120, dx) + 'px');
  if (dx < -100) { fimDoPuxo(); descartarAudio(); navigator.vibrate?.(30); avisar('Áudio descartado.'); } else if (dy < -70) { fimDoPuxo(); navigator.vibrate?.(15); }   // para cima trava: continua gravando sem o dedo
});
const soltarPuxo = (e, cancelou) => { if (puxo?.id !== e.pointerId) return; const curto = Date.now() - puxo.t < 400; fimDoPuxo(); semClique = Date.now() + 500; if (!curto && !cancelou && grav?.rec) pararAudio(true); };   // toque rápido deixa gravando
document.addEventListener('pointerup', e => soltarPuxo(e)); document.addEventListener('pointercancel', e => soltarPuxo(e, true));
document.addEventListener('contextmenu', e => { if (e.target.closest?.('#gravar')) e.preventDefault(); });

/* ---------- toques fora dos botões ---------- */
document.addEventListener('click', e => {
  const o = e.target.closest?.('.onda'); if (o && !selecionadas.size) { const r = o.getBoundingClientRect(); return irNoAudio(o.closest('[data-som]').dataset.som, Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); }
  const c = e.target.closest?.('.cheio'), i = c?.querySelector('img'); if (!i) return; const r = i.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, perto = c.classList.toggle('perto');
  if (perto) { c.scrollLeft = x * c.scrollWidth - c.clientWidth / 2; c.scrollTop = y * c.scrollHeight - c.clientHeight / 2; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'busca-chat') { clearTimeout(relogioBusca); relogioBusca = setTimeout(buscarTexto, 350, e.target.value.trim()); }
  if (e.target.id !== 'texto') return; if (!editando) gravar('rascunho', e.target.value); if (!e.target.value.trim()) { fazendoAte = 0; return; }
  const parado = Date.now() > fazendoAte; fazendoAte = Date.now() + 4000; if (parado && naTela()) vivo().then(pintarStatus);
});
document.addEventListener('keydown', e => { if (e.target.id === 'busca-chat' && e.key === 'Enter') { e.preventDefault(); irBusca(1); } });

desfazerNoChat = () => { if (selecionadas.size) desmarcar(); else if ($('#emojis') && !$('#emojis').hidden) painelEmojis(false); else if (busca) abrirBusca(false); };
marcandoNoChat = () => noChat() && (selecionadas.size > 0 || !!busca || !$('#emojis').hidden);
const umaSo = () => acharMsg([...selecionadas][0]);
Object.assign(ACOES, {
  reage: b => reagir([...selecionadas][0], b.dataset.e), 'reage-mais': () => { const id = [...selecionadas][0]; desmarcar(); abrir('Reagir', `<div class="lista-emojis">${htmlEmojis('reage-com')}</div>`); folha.ids = [id]; }, 'reage-com': b => { const [id] = folha.ids; folha.close(); reagir(id, b.dataset.e); },
  reacoes: b => { const m = acharMsg(b.dataset.id); if (!m) return; abrir('Reações', Object.entries(m.reacoes).map(([q, x]) => `<div class="linha"><span class="av ${q}">${NOMES[q][0]}</span><span class="corpo">${q === eu ? 'Você' : NOMES[q]}</span><span class="emojao">${esc(x)}</span></div>`).join('') + (m.reacoes[eu] ? '<button class="botao leve" data-acao="tira-reacao">Tirar a minha reação</button>' : '')); folha.ids = [m.id]; },
  'tira-reacao': () => { const m = acharMsg(folha.ids[0]); folha.close(); if (m) reagir(m.id, m.reacoes[eu]); },
  emojis: () => { const abre = $('#emojis').hidden; painelEmojis(abre); if (!abre) $('#texto').focus(); },
  'poe-emoji': b => { const t = $('#texto'), a = t.selectionStart, x = b.dataset.e; if (t.value.length + x.length > 2000) return; t.setRangeText(x, a, t.selectionEnd, 'end'); recentes(x); t.dispatchEvent(new Event('input', { bubbles: true })); },
  'sem-citar': () => editando ? editar(null) : responder(null), 'sel-apagar': () => perguntarApagar([...selecionadas]),
  'apaga-todas': () => { const l = folha.ids; folha.close(); return apagarMsgs(l); }, 'apaga-mim': () => { const l = folha.ids; folha.close(); const f = l.filter(id => aEnviar.some(m => m.id === id && !m.enviado)); f.forEach(id => ACOES['descartar-msg']({ dataset: { id } })); const r = l.filter(id => !f.includes(id)); if (r.length) esconder(r); },
  'sel-estrela': () => { const l = [...selecionadas], todas = l.every(marcada); l.forEach(id => todas ? apagar(idMarca(id)) : marcada(id) || salvar('marcada', { quem: eu, msg: id }, idMarca(id))); desmarcar(); pintarChat(); avisar(todas ? 'Estrela tirada.' : 'Guardada em Mensagens marcadas.'); },
  'sel-mais': () => { const m = umaSo(); if (!m) return; abrir('Mensagem', `${podeEditar(m) ? `<button class="botao leve" data-acao="edita">${ic('lapis')}Editar</button>` : ''}${itens['chat-fixada']?.dados.msg === m.id && !itens['chat-fixada'].apagado ? `<button class="botao leve" data-acao="desafixar">${ic('alfinete')}Desafixar</button>` : `<button class="botao leve" data-acao="fixar">${ic('alfinete')}Fixar no topo</button>`}<p class="dica fim">Enviada em ${fmt(iso(new Date(m.em)), { day: 'numeric', month: 'long' })} às ${hm(m.em)}${m.de === eu ? `. ${{ lida: 'Já foi lida.', entregue: 'Já chegou, ainda não foi lida.', enviada: 'Ainda não chegou no outro celular.', enviando: 'Ainda não saiu deste celular.' }[estadoMsg(m)]}` : ''}</p>`); folha.ids = [m.id]; },
  edita: () => { const m = acharMsg(folha.ids[0]); folha.close(); desmarcar(); if (m) editar(m); },
  fixar: () => abrir('Fixar por quanto tempo?', [[1, '24 horas'], [7, '7 dias'], [30, '30 dias']].map(([n, t]) => `<button class="botao leve" data-acao="fixa" data-n="${n}">${t}</button>`).join('') + '<p class="dica fim">Aparece no topo da conversa para as duas.</p>'),
  fixa: b => { const m = acharMsg(folha.ids[0]); folha.close(); desmarcar(); if (m) { salvar('fixada', { msg: m.id, t: citar(m).t, de: eu, ate: Date.now() + b.dataset.n * 864e5 }, 'chat-fixada'); pintarFixada(); } },
  desafixar: () => { if (folha.open) folha.close(); desmarcar(); apagar('chat-fixada'); pintarFixada(); },
  'buscar-conversa': () => { if (folha.open) folha.close(); abrirBusca(true); }, 'busca-fim': () => abrirBusca(false), 'busca-antes': () => irBusca(1), 'busca-depois': () => irBusca(-1),
  'galeria-chat': b => verGaleria(b.dataset.k), marcadas: () => verMarcadas(), 'ir-msg': b => { folha.close(); verCitada(b.dataset.id); },
  descer: () => { const l = $('#msgs'); l.scrollTo({ top: l.scrollHeight, behavior: calmo.matches ? 'auto' : 'smooth' }); }, gravar: () => { if (!grav && Date.now() > semClique) gravarAudio(); }, 'pausar-audio': () => pausarAudio(),
  'mandar-lugar': async () => { folha.close(); avisar('Procurando onde você está…'); try { const c = await gps(); porNaFila(`📍 Minha localização\nhttps://www.google.com/maps?q=${c.latitude.toFixed(6)},${c.longitude.toFixed(6)}`); } catch { avisar('Não consegui ver a localização. Confira se ela está ligada e permitida.'); } },
  velocidade: () => { velocidade = { 1: 1.5, 1.5: 2, 2: 1 }[velocidade] || 1; gravar('velocidade', velocidade); tocador.playbackRate = velocidade; pintarSom(); },
  'menu-chat': () => abrir('Conversa', `<button class="botao leve" data-acao="buscar-conversa">${ic('lupa')}Buscar</button><button class="botao leve" data-acao="galeria-chat" data-k="midia">${ic('galeria')}Mídia, links e arquivos</button><button class="botao leve" data-acao="marcadas">${ic('estrela')}Mensagens marcadas</button><button class="botao leve" data-acao="fundo">${ic('camera')}${fundoUrl ? 'Trocar' : 'Escolher'} a imagem de fundo</button>${fundoUrl ? `<button class="botao leve" data-acao="sem-fundo">${ic('fechar')}Voltar ao fundo padrão</button>` : ''}<p class="dica">O fundo muda só neste celular. Para destacar um texto: *negrito*, _itálico_, ~riscado~.</p>`),
});
