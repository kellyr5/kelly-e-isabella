'use strict';
/* Chat. Usa as funções do app.js e do extras.js. */
DESENHOS.chat = '<path d="M4 5h16v11H10l-5 4v-4H4z"/>';
let conversa = ler('conversa', []), aEnviar = ler('aEnviar', []), temMais = false, erroChat = false, chatOcupado = null;
const PAGINA = 50, COLUNAS = 'select=id,de,texto,em';
const naTela = () => v.aba === 'chat' && !document.hidden && !!$('#msgs');
const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const comLinks = t => esc(t).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

TELAS.chat = () => `<div class="chat"><div class="chat-topo"><button class="ico" data-aba="inicio" aria-label="Voltar">${ic('antes')}</button><h2>${NOMES[eu === 'kelly' ? 'isabella' : 'kelly']}</h2></div>
  <div id="msgs" role="log" aria-label="Mensagens"></div>
  <form class="escrever" data-form="mensagem"><textarea id="texto" name="texto" rows="1" maxlength="2000" placeholder="Mensagem" aria-label="Mensagem"></textarea><button class="mais" aria-label="Enviar">${ic('depois')}</button></form></div>`;
const desenharComMapa = desenhar;
desenhar = function () {
  if (naTela() && sessao && eu) { pintarChat(); return; }   // não mexe no que está sendo digitado
  desenharComMapa();
  const aberto = v.aba === 'chat' && !!$('#msgs');
  document.body.classList.toggle('no-chat', aberto);
  if (aberto) { pintarChat(true); buscarChat(); }
  selo();
};
function pintarChat(descer) {
  const el = $('#msgs'); if (!el) return;
  const noFim = descer || el.scrollHeight - el.scrollTop - el.clientHeight < 80, altura = el.scrollHeight, topo = el.scrollTop; let dia = '';
  const bolha = (m, pendente) => {
    const d = iso(new Date(m.em)), sep = d === dia ? '' : `<p class="dia-chat">${d === hoje() ? 'Hoje' : d === somaDias(hoje(), -1) ? 'Ontem' : fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })}</p>`; dia = d;
    const minha = m.de === eu;
    return `${sep}<div class="msg ${minha ? 'minha ' + eu : ''}"><span>${comLinks(m.texto)}</span><small>${pendente ? 'enviando…' : hm(m.em)}${minha && !pendente ? ` <button data-acao="apagar-msg" data-id="${esc(m.id)}" aria-label="Apagar mensagem">apagar</button>` : ''}</small></div>`;
  };
  el.innerHTML = (temMais ? '<button class="link" data-acao="mais-msgs">Ver anteriores</button>' : '') + conversa.map(m => bolha(m)).join('') + aEnviar.map(m => bolha(m, true)).join('')
    + (!NUVEM ? '<p class="vazio">O chat precisa da nuvem ligada.</p>' : erroChat ? '<p class="vazio">Sem conexão com o chat. Tentando de novo…</p>' : conversa.length || aEnviar.length ? '' : '<p class="vazio">Mande a primeira mensagem 💜</p>');
  el.scrollTop = noFim ? el.scrollHeight : descer === false ? topo + el.scrollHeight - altura : topo;
  if (naTela() && conversa.length) { gravar('lido', conversa.at(-1).em); fecharAvisosChat(); selo(); }
}
function selo() {
  const lido = ler('lido', ''), n = eu ? conversa.filter(m => m.de !== eu && m.em > lido).length : 0, s = $('#selo');
  s.hidden = !n; s.textContent = n > 9 ? '9+' : n; $('#abrir-chat').setAttribute('aria-label', n ? `Chat, ${n} não lidas` : 'Chat');
}
async function fecharAvisosChat() { try { for (const n of await (await navigator.serviceWorker?.getRegistration())?.getNotifications({ tag: 'chat' }) || []) n.close(); } catch { /* sem suporte */ } }
function buscarChat() {
  if (!NUVEM || !sessao) return Promise.resolve();
  return chatOcupado ??= (async () => {
    const antes = JSON.stringify([conversa, aEnviar, temMais, erroChat]);
    try {
      while (aEnviar.length) {
        const m = aEnviar[0];
        await nuvem('/rest/v1/mensagens?on_conflict=id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ id: m.id, texto: m.texto }) });
        aEnviar = aEnviar.filter(x => x.id !== m.id); gravar('aEnviar', aEnviar);
      }
      const novas = (await (await nuvem(`/rest/v1/mensagens?${COLUNAS}&order=em.desc,id.desc&limit=${PAGINA}`)).json()).reverse();
      const velhas = novas.length === PAGINA ? conversa.filter(m => m.em < novas[0].em) : [];
      if (!velhas.length) temMais = novas.length === PAGINA;
      conversa = [...velhas, ...novas]; erroChat = false; gravar('conversa', novas);
    } catch (e) { erroChat = true; console.warn('chat', e); }
    chatOcupado = null;
    if (JSON.stringify([conversa, aEnviar, temMais, erroChat]) !== antes) { if (naTela()) pintarChat(); selo(); }
  })();
}
ENVIOS.mensagem = f => {
  const texto = f.texto.trim(); if (!texto) return;
  aEnviar.push({ id: novoId(), de: eu, texto, em: new Date().toISOString() }); gravar('aEnviar', aEnviar);
  const t = $('#texto'); t.value = ''; t.style.height = ''; t.focus(); pintarChat(true);
  (chatOcupado || Promise.resolve()).then(buscarChat);
};
Object.assign(ACOES, {
  chat: () => irPara('chat'),
  'mais-msgs': async () => {
    try {
      const l = (await (await nuvem(`/rest/v1/mensagens?${COLUNAS}&em=lt.${encodeURIComponent(conversa[0].em)}&order=em.desc,id.desc&limit=${PAGINA}`)).json()).reverse();
      conversa = [...l, ...conversa]; temMais = l.length === PAGINA; pintarChat(false);
    } catch { avisar('Não consegui carregar. Verifique a internet.'); }
  },
  'apagar-msg': async b => {
    if (!confirm('Apagar esta mensagem para as duas?')) return;
    try { await nuvem(`/rest/v1/mensagens?id=eq.${encodeURIComponent(b.dataset.id)}`, { method: 'DELETE' }); conversa = conversa.filter(m => m.id !== b.dataset.id); pintarChat(); buscarChat(); } catch { avisar('Não consegui apagar.'); }
  },
});
async function todaConversa() { // para a cópia de segurança
  const l = [];
  for (let p = 0; ; p += 500) { const x = await (await nuvem(`/rest/v1/mensagens?${COLUNAS}&order=em,id&limit=500&offset=${p}`)).json(); l.push(...x); if (x.length < 500) break; }
  return '\uFEFF' + l.map(m => `${new Date(m.em).toLocaleString('pt-BR')}  ${NOMES[m.de]}: ${m.texto}`).join('\r\n');
}
document.addEventListener('input', e => { if (e.target.id === 'texto') { e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight + 2) + 'px'; } });
document.addEventListener('keydown', e => { if (e.target.id === 'texto' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
// acompanha o teclado do celular
const ajustarAltura = () => { const vv = window.visualViewport; if (!vv) return; document.documentElement.style.setProperty('--altura', vv.height + 'px'); if (naTela()) { scrollTo(0, 0); $('#msgs').scrollTop = $('#msgs').scrollHeight; } };
window.visualViewport?.addEventListener('resize', ajustarAltura); ajustarAltura();
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.chegou === 'chat') buscarChat(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (naTela()) pintarChat(); buscarChat(); } });
let voltas = 0;
setInterval(() => { if (!document.hidden && (naTela() || ++voltas % 5 === 0)) buscarChat(); }, 3000);
if (location.hash === '#chat') { abaPedida('chat'); history.replaceState(null, '', location.pathname); }
selo(); buscarChat();
