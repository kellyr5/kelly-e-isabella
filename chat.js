'use strict';
/* Chat com fotos, vídeos, áudios e arquivos. Usa as funções do app.js e do extras.js. */
Object.assign(DESENHOS, {
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
  clipe: '<path d="M20 11.500l-8.500 8.500a5 5 0 01-7-7L13 4.500a3.400 3.400 0 015 5L9.500 18a1.700 1.700 0 01-2.500-2.500L14.500 8"/>',
  microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
  enviar: '<path d="M4 12l16-8-5 16-3.500-6.500z"/>',
  telefone: '<path d="M6 3h3l2 5-2.500 1.500a11 11 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z"/>',
  video: '<rect x="3" y="6" width="12" height="12" rx="2.500"/><path d="M15 11l6-3.500v9L15 13z"/>',
  tocar: '<path d="M8 5l11 7-11 7z"/>', pausar: '<path d="M8 5v14M16 5v14"/>',
  camera: '<path d="M4 8h4l1.500-3h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.500"/>',
  galeria: '<rect x="4" y="4" width="16" height="16" rx="2.500"/><path d="M5 17l4.500-5 3.500 3.500 2.500-2.500 4 4"/><circle cx="15" cy="9" r="1.300"/>',
  relogio: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3 2"/>',
  lida: '<path d="M2.500 12.500l4.500 4.500 8.500-9.500M11.500 16.500l.5.500 8.500-9.500"/>',
  responder: '<path d="M9 6l-5 5 5 5M4 11h9a6 6 0 016 6v2"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  lixeira: '<path d="M5 7h14M10 4h4M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5"/>',
});
let conversa = ler('conversa', []), aEnviar = ler('aEnviar', []), temMais = false, erroChat = false, chatOcupado = null, filaOcupada = null, comAnexo = true;
let leu = ler('leu', ''), marquei = '', semLeituraAte = 0;   // até onde a outra leu; até onde já avisei que li
let semRespostaAte = 0;   // banco ainda sem a coluna das respostas: tenta de novo depois
let semNovoAte = 0, entregue = ler('entregue', ''), recebi = '', daOutra = {}, ultimaMexida = '', baixadaAte = '', baixeiEm = 0, fazendoAte = 0;   // reações, edição, entregue e digitando: precisam do nuvem/14
const novoAqui = () => Date.now() >= semNovoAte, escondidas = new Set(ler('escondidas', [])), outras = new Map();   // outras: achadas na busca, fora da tela
let abrindo = false, lidoAoAbrir = '', primeiraNova = null, velocidade = ler('velocidade', 1);
const comResposta = () => Date.now() >= semRespostaAte;
const PAGINA = 50, LIMITE = 50 * 1024 * 1024;   // 50 MB por arquivo: limite do plano gratuito
const colunas = () => 'select=id,de,texto,em' + (comAnexo ? ',anexo' : '') + (comResposta() ? ',resposta' : '') + (novoAqui() ? ',editada,apagada,reacoes,mexida' : '');
const outraPessoa = () => eu === 'kelly' ? 'isabella' : 'kelly';
const noChat = () => v.aba === 'chat' && !!$('#msgs'), naTela = () => noChat() && !document.hidden;
const hm = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const comLinks = t => { // links e o jeito de destacar do WhatsApp: *negrito* _itálico_ ~riscado~ `código` > citação e - lista
  const g = [], guarda = h => `\u0001${g.push(h) - 1}\u0001`; t = esc(String(t).replace(/\u0001/g, ''));
  t = t.replace(/```([^`]+)```|`([^`\n]+)`/g, (_, x, y) => guarda(`<code>${x ?? y}</code>`)).replace(/https?:\/\/[^\s<\u0001]+/g, u => guarda(`<a href="${u}" target="_blank" rel="noopener">${u}</a>`));
  for (const [c, el] of [['\\*', 'strong'], ['_', 'em'], ['~', 's']]) t = t.replace(new RegExp(`(^|[^\\p{L}\\p{N}${c}])${c}(?=\\S)([^${c}\\n]*[^\\s${c}])${c}(?![\\p{L}\\p{N}${c}])`, 'gmu'), `$1<${el}>$2</${el}>`);
  t = t.replace(/^[-*] (?=\S)/gm, '• ').replace(/^&gt; ?(.+)(\n|$)/gm, '<q>$1</q>');
  return t.replace(/\u0001(\d+)\u0001/g, (_, k) => g[k]);
};
const soEmoji = t => /^(?:\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*(?:\u200D\p{Extended_Pictographic}[\uFE0F\u{1F3FB}-\u{1F3FF}]*)*|[\u{1F1E6}-\u{1F1FF}]{2}){1,3}$/u.test(t);
const minSeg = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const tamanho = b => b >= 1048576 ? `${(b / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round((b || 0) / 1024))} KB`;
const ROTULO = { imagem: 'Foto', video: 'Vídeo', audio: 'Áudio', arquivo: 'Arquivo' }, rotuloDe = a => a.figurinha ? 'Figurinha' : ROTULO[a.tipo];

TELAS.chat = () => `<div class="chat"><div class="chat-topo"><button class="volta-chat" data-acao="sair-chat" aria-label="Voltar">${ic('antes')}<span class="av ${outraPessoa()}">${NOMES[outraPessoa()][0]}</span></button><button class="quem-chat" data-acao="menu-chat"><h2>${NOMES[outraPessoa()]}</h2><small id="status" role="status"></small></button>
    <button class="ico" data-acao="ligar-video" aria-label="Chamada de vídeo">${ic('video')}</button><button class="ico" data-acao="ligar-voz" aria-label="Chamada de voz">${ic('telefone')}</button><button class="ico" data-acao="menu-chat" aria-label="Opções da conversa">${ic('menu')}</button></div>
  <div class="chat-topo sel-topo"><button class="ico" data-acao="sel-fim" aria-label="Cancelar seleção">${ic('fechar')}</button><h2 id="sel-n" role="status"></h2><button class="ico" id="sel-responder" data-acao="sel-responder" aria-label="Responder">${ic('responder')}</button><button class="ico" id="sel-estrela" data-acao="sel-estrela" aria-label="Marcar com estrela">${ic('estrela')}</button><button class="ico" id="sel-copiar" data-acao="sel-copiar" aria-label="Copiar">${ic('copiar')}</button><button class="ico" id="sel-apagar" data-acao="sel-apagar" aria-label="Apagar">${ic('lixeira')}</button><button class="ico" id="sel-mais" data-acao="sel-mais" aria-label="Mais opções">${ic('menu')}</button></div>
  <div class="chat-topo busca-topo"><button class="ico" data-acao="busca-fim" aria-label="Fechar a busca">${ic('antes')}</button><input id="busca-chat" type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar na conversa" aria-label="Buscar na conversa"><small id="busca-n" role="status"></small><button class="ico" data-acao="busca-antes" aria-label="Resultado anterior">${ic('cima')}</button><button class="ico" data-acao="busca-depois" aria-label="Próximo resultado">${ic('baixo')}</button></div>
  <div id="fixada" hidden></div>
  <div class="meio"><p id="dia-topo" class="dia-chat" aria-hidden="true"></p><div id="msgs" role="log" aria-label="Mensagens"></div><button type="button" id="descer" data-acao="descer" aria-label="Ir para as últimas mensagens" hidden>${ic('baixo')}<b></b></button></div>
  <div id="reagir" role="toolbar" aria-label="Reagir" hidden></div><div id="citacao" hidden></div>
  <form class="escrever" data-form="mensagem"><div class="caixa"><button type="button" class="ico" id="botao-emoji" data-acao="emojis" aria-label="Emojis">${ic('carinha')}</button><textarea id="texto" name="texto" rows="1" maxlength="2000" placeholder="Mensagem" aria-label="Mensagem"></textarea><button type="button" class="ico" data-acao="anexar" aria-label="Anexar">${ic('clipe')}</button><button type="button" class="ico" id="camera-rapida" data-acao="tirar-foto" aria-label="Tirar foto">${ic('camera')}</button></div>
    <button type="button" class="ico" id="descartar" data-acao="descartar-audio" aria-label="Descartar áudio">${ic('lixeira')}</button><span class="gravando" role="status"><i></i><span class="so-leitor">Gravando</span> <b id="tempo-audio">0:00</b></span><span class="deslize" aria-hidden="true">${ic('antes')}deslize para cancelar</span><button type="button" class="ico" id="pausar-audio" data-acao="pausar-audio" aria-label="Pausar gravação">${ic('pausar')}</button>
    <span class="trave" aria-hidden="true">${ic('trava')}${ic('cima')}</span><button type="button" class="mais" id="gravar" data-acao="gravar" aria-label="Gravar áudio. Segure ou toque">${ic('microfone')}</button><button class="mais" id="enviar" aria-label="Enviar">${ic('enviar')}</button></form><div id="emojis" hidden></div></div>`;
const desenharComMapa = desenhar;
desenhar = function () {
  if (noChat() && sessao && eu) { pintarChat(); return; }   // não mexe no que está sendo digitado ou gravado
  descartarAudio(); tocador.pause(); selecionadas.clear(); respondendo = null; editando = null; busca = null; primeiraNova = null; abrindo = false;
  desenharComMapa();
  document.body.classList.toggle('no-chat', noChat());
  if (noChat()) {
    const t = $('#texto'); t.value = t.defaultValue = ler('rascunho', ''); t.dispatchEvent(new Event('input', { bubbles: true })); fazendoAte = 0;
    usarFundo(); lidoAoAbrir = ler('lido', ''); abrindo = true; pintarChat(true); pintarStatus(); buscarChat().then(() => { abrindo = false; }); $('#msgs').addEventListener('scroll', aoRolar, { passive: true });
  }
  selo();
};

/* ---------- mensagens na tela ---------- */
const urls = new Map();   // caminho do arquivo -> endereço local
const mimeSeguro = a => /^(image|video|audio)\/[\w.+-]+$/.test(a.mime) && !/svg/i.test(a.mime) || a.mime === 'application/pdf' ? a.mime : 'application/octet-stream';
async function midiaBlob(a) {
  const guardado = (await arqLer(a.caminho))?.blob; if (guardado) return guardado;
  const blob = new Blob([await (await nuvem(`/storage/v1/object/authenticated/documentos/${a.caminho}`)).arrayBuffer()], { type: mimeSeguro(a) });
  await arqGravar(a.caminho, { blob }).catch(() => {});   // abre sem internet da próxima vez
  return blob;
}
async function midiaUrl(a) { if (!urls.has(a.caminho)) { const b = await midiaBlob(a); if (!urls.has(a.caminho)) urls.set(a.caminho, URL.createObjectURL(b)); } return urls.get(a.caminho); }
const observador = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; observador.unobserve(e.target);
  const m = acharMsg(e.target.dataset.foto); if (m) midiaUrl(m.anexo).then(u => { e.target.src = u; }).catch(() => { e.target.alt = 'Foto não carregou. Toque para tentar de novo.'; });
}), { rootMargin: '300px' });
const acharMsg = id => conversa.find(m => m.id === id) || aEnviar.find(m => m.id === id) || outras.get(id);
function htmlAnexo(m) {
  const a = m.anexo, id = esc(m.id); if (!a) return '';
  if (a.tipo === 'audio') { const o = Array.isArray(a.onda) && a.onda.length ? a.onda.slice(0, 60).map(x => Math.max(1, Math.min(15, +x || 1))) : Array(40).fill(2), d = o.map((x, k) => `M${k * 4 + 1.5} ${16 - x}v${2 * x}`).join(''), svg = `<svg viewBox="0 0 ${o.length * 4 - 1} 32" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
    return `<div class="som" data-som="${id}"><span class="av ${m.de in NOMES ? m.de : ''}">${NOMES[m.de]?.[0] || ''}<em>${ic('microfone')}</em></span><button type="button" data-acao="tocar" data-id="${id}" aria-label="Ouvir áudio">${ic('tocar')}</button><span class="onda">${svg}<span class="feita">${svg}</span></span><button type="button" class="veloz" data-acao="velocidade" aria-label="Velocidade do áudio" hidden></button><small>${minSeg(a.dur)}</small></div>`; }
  if (a.tipo === 'arquivo') return `<button type="button" class="arquivo" data-acao="ver-midia" data-id="${id}">${ic('arquivo')}<span>${esc(a.nome || 'Arquivo')}<small>${tamanho(a.tam)}</small></span></button>`;
  if (a.figurinha) return `<button type="button" class="figurinha" data-acao="ver-fig" data-id="${id}" aria-label="Figurinha"><img alt="" data-foto="${id}"></button>`;
  const w = +a.w || 4, h = +a.h || 3, prop = Math.max(.6, Math.min(1.9, w / h)), mini = /^data:image\/jpeg;base64,[\w+/=]+$/.test(a.mini || '') ? a.mini : '';
  return `<button type="button" class="midia" style="aspect-ratio:${prop}" data-acao="ver-midia" data-id="${id}" aria-label="Abrir ${a.tipo === 'video' ? 'vídeo' : 'foto'}">${a.tipo === 'imagem' ? `<img alt="Foto" data-foto="${id}">` : `${mini ? `<img alt="" src="${mini}">` : ''}<span class="play">${ic('tocar')}</span><em>${minSeg(a.dur)} · ${tamanho(a.tam)}</em>`}</button>`;
}
const estadoMsg = m => !conversa.includes(m) && !m.enviado ? 'enviando' : leu && new Date(m.em) <= new Date(leu) ? 'lida' : entregue && new Date(m.em) <= new Date(entregue) ? 'entregue' : 'enviada';
const sinalDe = e => `<i class="sinal ${e}" role="img" aria-label="${e}">${ic({ enviando: 'relogio', enviada: 'check' }[e] || 'lida')}</i>`;
const nomeDia = d => d === hoje() ? 'Hoje' : d === somaDias(hoje(), -1) ? 'Ontem' : fmt(d, { day: 'numeric', month: 'long', year: 'numeric' });
function pintarChat(descer) {
  const el = $('#msgs'); if (!el) return;
  const noFim = descer || Date.now() < (el.descendo || 0) || el.scrollHeight - el.scrollTop - el.clientHeight < 80, altura = el.scrollHeight, topo = el.scrollTop, novos = []; let dia = '', antesDe = '';
  if (temMais) novos.push(['mais', '<button class="link" data-acao="mais-msgs">Ver anteriores</button>']);
  const ids = new Set(conversa.map(m => m.id)), todas = [...conversa, ...aEnviar.filter(m => !ids.has(m.id))].filter(m => !escondidas.has(m.id)), tinhaNova = primeiraNova;
  if (abrindo && lidoAoAbrir) { const n = conversa.filter(m => m.de !== eu && m.em > lidoAoAbrir && !m.apagada && !escondidas.has(m.id)); primeiraNova = n.length ? { id: n[0].id, n: n.length } : null; }
  for (const m of todas) {
    const d = iso(new Date(m.em)), minha = m.de === eu, id = esc(m.id), nova = primeiraNova?.id === m.id, ponta = d !== dia || m.de !== antesDe || nova;
    if (d !== dia) novos.push(['dia' + d, `<p class="dia-chat" data-dia="${d}">${nomeDia(d)}</p>`]);
    if (nova) novos.push(['novas', `<p class="dia-chat novas">${primeiraNova.n === 1 ? '1 mensagem não lida' : `${primeiraNova.n} mensagens não lidas`}</p>`]);
    dia = d; antesDe = m.de;
    const rodapeMsg = m.erro ? `não foi enviada <button data-acao="reenviar" data-id="${id}">tentar de novo</button> <button data-acao="descartar-msg" data-id="${id}">descartar</button>`
      : `${marcada(m.id) ? `<i class="sinal estrela" role="img" aria-label="marcada">${ic('estrela')}</i> ` : ''}${m.editada ? 'editada ' : ''}${hm(m.em)}${minha && !m.apagada ? sinalDe(estadoMsg(m)) : ''}`;
    const reacoes = htmlReacoes(m), emojao = m.anexo ? !!m.anexo.figurinha && !m.resposta : !m.resposta && soEmoji(m.texto || '');
    const corpo = `<div class="msg ${minha ? 'minha ' + eu : ''} ${m.anexo ? 'com-anexo' : ''} ${ponta ? 'ponta' : ''} ${reacoes ? 'reagida' : ''} ${emojao ? 'emojao' : ''} ${m.apagada ? 'apagada' : ''}">${ponta && !emojao ? '<svg class="bico" viewBox="0 0 8 13" aria-hidden="true"><path d="M8 0v13L.600 2.200C-.300 1 .300 0 1.800 0z"/></svg>' : ''}${m.apagada ? `<span>${ic('proibido')}${minha ? 'Você apagou esta mensagem' : 'Mensagem apagada'}</span>` : `${htmlCita(m.resposta)}${htmlAnexo(m)}${m.texto ? `<span>${comLinks(m.texto)}</span>` : ''}`}${reacoes}`;
    novos.push([m.id, `${corpo}<small>${rodapeMsg}</small></div>`, corpo, rodapeMsg]);
  }
  const recado = !NUVEM ? 'O chat precisa da nuvem ligada.' : erroChat ? 'Sem conexão com o chat. Tentando de novo…' : conversa.length || aEnviar.length ? '' : 'Mande a primeira mensagem 💜';
  if (recado) novos.push(['recado', `<p class="vazio">${recado}</p>`]);
  // só troca o que mudou, para não cortar um áudio tocando nem piscar as fotos
  const antes = new Map([...el.children].map(n => [n.chave, n])); let aqui = el.firstElementChild, entrou = false;
  for (const [chave, html, corpo, pe] of novos) {
    const n = antes.get(chave);
    if (n && corpo && n.corpo === corpo && n.html !== html) { n.lastElementChild.innerHTML = pe; n.html = html; }   // de "enviando" para "enviada" sem piscar
    if (n && n.html === html && n.isConnected) { while (aqui && aqui !== n) { const x = aqui.nextElementSibling; aqui.remove(); aqui = x; } if (aqui === n) { aqui = n.nextElementSibling; continue; } }
    const t = document.createElement('template'); t.innerHTML = html; const novo = t.content.firstElementChild; novo.chave = chave; novo.html = html; novo.corpo = corpo;
    if (el.pintado && corpo && !aqui && !n) { novo.classList.add('entra'); entrou = true; }
    el.insertBefore(novo, aqui);
    const foto = novo.querySelector('[data-foto]');
    if (foto) { const u = urls.get(acharMsg(foto.dataset.foto)?.anexo.caminho); if (u) foto.src = u; else observador.observe(foto); }
  }
  while (aqui) { const x = aqui.nextElementSibling; aqui.remove(); aqui = x; }
  pintarSom(); pintarSelecao(); pintarFixada();
  const novas = primeiraNova && primeiraNova.id !== tinhaNova?.id && naLista('novas'); if (novas && el.scrollHeight - novas.offsetTop > el.clientHeight) { el.scrollTop = novas.offsetTop - 40; el.pintado = true; }
  else {
  const fim = noFim ? el.scrollHeight : descer === false ? topo + el.scrollHeight - altura : topo; if (noFim && el.pintado && (entrou || Date.now() < el.descendo) && !matchMedia('(prefers-reduced-motion:reduce)').matches) { if (entrou) el.descendo = Date.now() + 400; el.scrollTo({ top: fim, behavior: 'smooth' }); }
  else if (el.scrollTop !== fim) el.scrollTop = fim;
  el.pintado = true; }
  const ult = todas.at(-1); if (el.ultima !== ult?.id) { if (el.ultima && ult?.de !== eu && !noFim) el.chegaram = (el.chegaram || 0) + 1; el.ultima = ult?.id; } aoRolar();
  if (naTela() && conversa.length) { gravar('lido', conversa.at(-1).em); fecharAvisos('chat'); selo(); }
}
let relogioDia = 0;
function aoRolar() {
  const el = $('#msgs'); if (!el) return; const falta = el.scrollHeight - el.scrollTop - el.clientHeight, b = $('#descer'), t = $('#dia-topo'); if (falta < 80) el.chegaram = 0;
  b.hidden = falta < 250 && !el.chegaram; b.lastElementChild.textContent = el.chegaram || ''; b.lastElementChild.hidden = !el.chegaram;
  const d = [...el.querySelectorAll('[data-dia]')].filter(x => x.offsetTop < el.scrollTop).at(-1); t.textContent = d?.textContent || ''; if (el.antesY !== undefined && el.antesY !== el.scrollTop && d) { t.classList.add('on'); clearTimeout(relogioDia); relogioDia = setTimeout(() => t.classList.remove('on'), 1200); } if (!d) t.classList.remove('on'); el.antesY = el.scrollTop;
  if (selecionadas.size) posicionarReacoes();
}
function selo() {
  const lido = ler('lido', ''), n = eu ? conversa.filter(m => m.de !== eu && m.em > lido && !m.apagada && !escondidas.has(m.id)).length : 0, s = $('#selo');
  s.hidden = !n; s.textContent = n > 9 ? '9+' : n; $('#abrir-chat').setAttribute('aria-label', n ? `Chat, ${n} não lidas` : 'Chat');
}
async function fecharAvisos(tag) { try { for (const n of await (await navigator.serviceWorker?.getRegistration())?.getNotifications({ tag }) || []) n.close(); } catch { /* sem suporte */ } }

/* ---------- nuvem ---------- */
function enviarFila() {
  const proxima = () => aEnviar.find(m => !m.enviado && !m.erro);
  if (!NUVEM || !sessao || !proxima()) return filaOcupada || Promise.resolve();
  return filaOcupada ??= (async () => {
    for (let m; (m = proxima());) {
      try {
        if (m.anexo && !m.anexo.figurinha) {   // a figurinha já está na nuvem
          const a = await arqLer(m.anexo.caminho); if (!a) throw Object.assign(new Error('arquivo sumiu'), { status: 400 });
          if (a.pendente) {
            await nuvem(`/storage/v1/object/documentos/${m.anexo.caminho}`, { method: 'POST', headers: { 'Content-Type': mimeSeguro(m.anexo), 'x-upsert': 'true' }, body: a.blob });
            await arqGravar(m.anexo.caminho, { blob: a.blob });
          }
        }
        await nuvem('/rest/v1/mensagens?on_conflict=id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ id: m.id, texto: m.texto, ...(m.anexo && { anexo: m.anexo }), ...(m.resposta && comResposta() && { resposta: m.resposta }) }) });
        m.enviado = true;
      } catch (e) {
        console.warn('envio', e); if (e.status === 400 && m.resposta && comResposta()) { semRespostaAte = Date.now() + 60000; avisar('Enviada sem a citação: falta preparar as respostas no Supabase.'); continue; }
        if (![400, 403, 413, 415].includes(e.status)) break;   // sem internet: tenta depois
        m.erro = true; if (noChat()) pintarChat();
      }
      gravar('aEnviar', aEnviar);
    }
  })().finally(() => { filaOcupada = null; });
}
async function leituras() { // só com o chat aberto: avisa o que li e vê até onde a outra leu
  if (Date.now() < semLeituraAte || !naTela()) return;
  const dela = conversa.filter(m => m.de !== eu).at(-1)?.em || '', minha = conversa.filter(m => m.de === eu).at(-1)?.em, avisar = dela && dela !== marquei;
  if (!avisar && !(minha && !(leu && new Date(minha) <= new Date(leu)))) return;
  try { const r = await rpc('chat_li', { ate: avisar ? dela : null }); if (avisar) marquei = dela; if (r && r !== leu) { leu = r; gravar('leu', leu); } }
  catch (e) { if (e.status === 404) semLeituraAte = Date.now() + 60000; else console.warn('leitura', e); }
}
async function vivo() { // até onde li e recebi, o que estou fazendo; devolve o mesmo da outra
  if (!novoAqui()) { daOutra = {}; return leituras(); }
  const dela = conversa.filter(m => m.de !== eu).at(-1)?.em || '', lida = naTela() && dela && dela !== marquei ? dela : null, recebida = dela && dela !== recebi ? dela : null;
  try {
    const r = await rpc('chat_vivo', { lida, recebida, fazendo: grav?.rec && !grav.pausado ? 'audio' : Date.now() < fazendoAte && naTela() ? 'texto' : null, aqui: !document.hidden }); if (!r) return;
    if (lida) marquei = lida; if (recebida) recebi = recebida; daOutra = r;
    if (r.lida && r.lida !== leu) gravar('leu', leu = r.lida); if (r.recebida && r.recebida !== entregue) gravar('entregue', entregue = r.recebida);
    if (r.mexida && r.mexida !== ultimaMexida) { // reação ou edição em mensagem antiga que já está na tela
      if (ultimaMexida && conversa.length > PAGINA) { const l = await (await nuvem(`/rest/v1/mensagens?${colunas()}&mexida=gt.${encodeURIComponent(ultimaMexida)}&order=em,id&limit=200`)).json(), novas = new Map(l.map(m => [m.id, m])); conversa = conversa.map(m => novas.get(m.id) || m); }
      ultimaMexida = r.mexida;
    }
    return true;
  } catch (e) { if (e.status === 404) semNovoAte = Date.now() + 60000; else { daOutra = {}; console.warn('vivo', e); } }
}
function buscarChat() {
  if (!NUVEM || !sessao) return Promise.resolve();
  return chatOcupado ??= (async () => {
    const antes = JSON.stringify([conversa, aEnviar, temMais, erroChat, leu, entregue]);
    // Nada mudou desde a última vez que baixei: só confere a situação. A cada 30 s baixa de qualquer jeito, por garantia.
    const emDia = () => conversa.length && ultimaMexida && ultimaMexida === baixadaAte && !erroChat && !aEnviar.length && Date.now() - baixeiEm < 30000;
    const pular = novoAqui() && emDia() && await vivo() && emDia();
    if (!pular) try {
      const sabia = ultimaMexida, fila = enviarFila(); if (!aEnviar.some(m => m.anexo && !m.enviado && !m.erro)) await fila;   // um vídeo subindo não segura a conversa
      const idas = new Set(aEnviar.filter(m => m.enviado).map(m => m.id));
      const novas = (await (await nuvem(`/rest/v1/mensagens?${colunas()}&order=em.desc,id.desc&limit=${PAGINA}`)).json()).reverse();
      const velhas = novas.length === PAGINA ? conversa.filter(m => m.em < novas[0].em) : [];
      if (!velhas.length) temMais = novas.length === PAGINA;
      conversa = [...velhas, ...novas]; erroChat = false; gravar('conversa', novas); baixadaAte = sabia; baixeiEm = Date.now();
      if (idas.size) { aEnviar = aEnviar.filter(m => !idas.has(m.id)); gravar('aEnviar', aEnviar); }
    } catch (e) { if (e.status === 400 && novoAqui()) semNovoAte = Date.now() + 60000; else if (e.status === 400 && comResposta()) semRespostaAte = Date.now() + 60000; else if (e.status === 400 && comAnexo) comAnexo = false; else erroChat = true; console.warn('chat', e); }   // banco ainda sem a parte de mídia
    if (pular) ; else if (!erroChat) await vivo(); else daOutra = {};
    pintarStatus();
    if (JSON.stringify([conversa, aEnviar, temMais, erroChat, leu, entregue]) !== antes) { if (noChat()) pintarChat(); selo(); }
  })().finally(() => { chatOcupado = null; });
}
function porNaFila(texto, anexo) {
  if (editando) editar(null);
  aEnviar.push({ id: novoId(), de: eu, texto, em: new Date().toISOString(), ...(anexo && { anexo }), ...(respondendo && { resposta: respondendo }) }); gravar('aEnviar', aEnviar); responder(null); primeiraNova = null; abrindo = false; fazendoAte = 0; pintarChat(true);
  Promise.all([chatOcupado, filaOcupada]).then(buscarChat).then(() => filaOcupada).then(buscarChat);
}
async function mandarArquivo(blob, dados, texto = '') {
  const caminho = `chat/${novoId()}`; await arqGravar(caminho, { blob, pendente: true });
  porNaFila(texto, { ...dados, caminho, tam: blob.size, mime: blob.type.split(';')[0] });
}
ENVIOS.mensagem = f => {
  const texto = f.texto.trim(); if (!texto) return;
  if (editando) return salvarEdicao(texto);
  const t = $('#texto'); t.value = t.defaultValue = ''; gravar('rascunho', ''); t.style.height = ''; t.form.classList.remove('tem-texto'); if ($('#emojis').hidden) t.focus(); porNaFila(texto);
};

/* ---------- fotos, vídeos e arquivos ---------- */
function escolher(atributos, usar) { // abre a câmera ou a galeria
  const i = Object.assign(document.createElement('input'), { type: 'file', hidden: true, ...atributos }); if (atributos.capture) i.setAttribute('capture', atributos.capture);
  i.onchange = () => { const l = [...i.files]; i.remove(); if (l.length) usar(l); }; i.oncancel = () => i.remove(); (folha.open ? folha : document.body).append(i); i.click();
}
async function reduzir(blob, lado, q) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; img.src = url; });   // decode() para com o app em segundo plano, como ao voltar da câmera
    const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, blob: await new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('imagem')), 'image/jpeg', q)) };
  } finally { URL.revokeObjectURL(url); }
}
async function dadosVideo(blob) { // tamanho, duração e uma miniatura; se não der, segue sem
  const url = URL.createObjectURL(blob), el = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto' }), d = {};
  const quando = ev => new Promise((ok, erro) => { el.addEventListener(ev, ok, { once: true }); el.addEventListener('error', erro, { once: true }); setTimeout(erro, 4000, new Error('demorou')); });
  try {
    const meta = quando('loadeddata'); el.src = url; await meta; Object.assign(d, { w: el.videoWidth, h: el.videoHeight, dur: Number.isFinite(el.duration) ? Math.round(el.duration) : 0 });
    const pulo = quando('seeked'); el.currentTime = Math.min(.5, (d.dur || 1) / 2); await pulo;
    const c = document.createElement('canvas'), k = 260 / Math.max(d.w, d.h); c.width = d.w * k; c.height = d.h * k; c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); d.mini = c.toDataURL('image/jpeg', .55);
  } catch (e) { console.warn('miniatura', e); } finally { el.removeAttribute('src'); URL.revokeObjectURL(url); }
  return d;
}
let escolhidos = [];
function previa(arquivos) {
  const grandes = arquivos.filter(a => a.size > LIMITE && !a.type.startsWith('image/')); escolhidos = arquivos.filter(a => !grandes.includes(a)).slice(0, 10);
  if (grandes.length) avisar(`${grandes.length > 1 ? 'Alguns arquivos passam' : 'O arquivo passa'} de 50 MB. Mande um vídeo mais curto.`);
  if (!escolhidos.length) return;
  abrir('Enviar', `<form data-form="midia"><div class="previa">${escolhidos.map((a, k) => a.type.startsWith('image/') ? `<img alt="" data-k="${k}">` : a.type.startsWith('video/') ? `<video data-k="${k}" muted playsinline controls></video>` : `<p class="dica">${esc(a.name)} · ${tamanho(a.size)}</p>`).join('')}</div>${campo('Legenda (opcional)', '<input name="legenda" maxlength="1000" autocomplete="off">')}<p class="erro" role="alert"></p><button class="botao">Enviar</button></form>`);
  for (const el of folha.querySelectorAll('[data-k]')) { const u = URL.createObjectURL(escolhidos[el.dataset.k]); el.src = u; folha.addEventListener('close', () => URL.revokeObjectURL(u), { once: true }); }
}
ENVIOS.midia = async f => {
  const l = escolhidos; escolhidos = [];
  for (const [k, a] of l.entries()) {
    const texto = k ? '' : (f.legenda || '').trim(); let foto = null;
    if (a.type === 'image/gif' && a.size < 5e6) { const r = await reduzir(a, 1600, .8).catch(() => null); foto = r && { ...r, blob: a }; }
    else if (a.type.startsWith('image/')) foto = await reduzir(a, 1600, .82).catch(() => null);
    if (foto) await mandarArquivo(foto.blob, { tipo: 'imagem', w: foto.w, h: foto.h }, texto);
    else if (a.type.startsWith('video/')) await mandarArquivo(a, { tipo: 'video', nome: a.name.slice(-120), ...await dadosVideo(a) }, texto);
    else if (a.size <= LIMITE) await mandarArquivo(a, { tipo: 'arquivo', nome: a.name.slice(-120) }, texto);
    else throw 'Esse arquivo passa de 50 MB.';
  }
};
const verMidia = async m => {
  const a = m.anexo; abrir(a.tipo === 'arquivo' ? 'Arquivo' : `${m.de === eu ? 'Você' : NOMES[m.de]}<small>${nomeDia(iso(new Date(m.em)))} às ${hm(m.em)}</small>`, '<p class="vazio" id="carregando">Abrindo…</p>'); const minha = $('#carregando');
  try {
    const url = await midiaUrl(a), blob = await midiaBlob(a); if (!minha.isConnected) return; urlAberta = URL.createObjectURL(blob);
    const ext = (a.mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov').replace(/[^a-z0-9]/gi, '');
    arquivoAberto = new File([blob], a.nome ? a.nome.replace(/[\\/:*?"<>|]/g, '-') : `${ROTULO[a.tipo]} ${iso(new Date(m.em))}.${ext}`, { type: mimeSeguro(a) });
    minha.outerHTML = `${a.tipo === 'arquivo' ? `<p class="dica">${esc(a.nome)} · ${tamanho(a.tam)}</p>${a.mime === 'application/pdf' ? visorPdf(a.nome) : ''}` : `<div class="cheio">${a.tipo === 'video' ? `<video src="${url}" controls autoplay playsinline></video>` : `<img src="${url}" alt="Foto. Toque para aproximar">`}</div>`}<div class="dupla"><button class="botao" data-acao="baixar">Salvar no celular</button><button class="botao leve" data-acao="compartilhar">Compartilhar</button></div>`;
    if (a.tipo === 'arquivo' && a.mime === 'application/pdf') mostrarPdf(blob);
  } catch (e) { console.warn(e); if (minha.isConnected) minha.textContent = 'Não foi possível abrir. Verifique a internet e tente de novo.'; }
};

/* ---------- áudio ---------- */
const tocador = new Audio(), ouvidas = new Set(ler('ouvidas', [])); let tocando = null, grav = null;
function pintarSom() {
  for (const el of document.querySelectorAll('[data-som]')) {
    const meu = el.dataset.som === tocando, dur = meu && Number.isFinite(tocador.duration) ? tocador.duration : acharMsg(el.dataset.som)?.anexo.dur, b = el.querySelector('button'), toca = meu && !tocador.paused;
    if (!meu && !el.tocou) continue; el.tocou = true;
    b.innerHTML = ic(toca ? 'pausar' : 'tocar'); b.setAttribute('aria-label', toca ? 'Pausar áudio' : 'Ouvir áudio');
    const p = meu && dur ? Math.min(100, tocador.currentTime / dur * 100) : 0, vel = el.querySelector('.veloz'); el.querySelector('.feita').style.clipPath = `inset(0 ${100 - p}% 0 0)`;
    el.querySelector('em').classList.toggle('ouvida', ouvidas.has(el.dataset.som) && !el.closest('.minha')); vel.hidden = !meu; vel.textContent = String(velocidade).replace('.', ',') + '×'; el.querySelector('small').textContent = minSeg(meu && tocador.currentTime ? tocador.currentTime : dur);
  }
}
for (const ev of ['play', 'pause', 'timeupdate', 'ended']) tocador.addEventListener(ev, () => {
  if (ev === 'ended') { // o próximo áudio da mesma pessoa toca em seguida
    const k = conversa.findIndex(m => m.id === tocando), p = k >= 0 && conversa[k + 1]; tocando = null;
    if (p?.anexo?.tipo === 'audio' && p.de === conversa[k].de && p.de !== eu && !escondidas.has(p.id)) ACOES.tocar({ dataset: { id: p.id } });
  }
  pintarSom();
});
async function irNoAudio(id, onde) {
  if (tocando !== id) await ACOES.tocar({ dataset: { id } }); if (tocando !== id) return;
  const d = Number.isFinite(tocador.duration) ? tocador.duration : acharMsg(id)?.anexo.dur; if (d) { tocador.currentTime = d * onde; pintarSom(); }
}
async function gravarAudio() {
  if (!navigator.mediaDevices || !window.MediaRecorder) return avisar('Este celular não grava áudio pelo navegador.');
  const minha = grav = { partes: [] }; tocador.pause();
  try { minha.fluxo = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { if (grav === minha) grav = null; return avisar('Permita o microfone para gravar.'); }
  if (grav !== minha) return minha.fluxo.getTracks().forEach(t => t.stop());
  const tipo = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  minha.rec = new MediaRecorder(minha.fluxo, tipo ? { mimeType: tipo, audioBitsPerSecond: 48000 } : {}); minha.rec.ondataavailable = e => { if (e.data.size) minha.partes.push(e.data); };
  minha.rec.onstop = () => { // só aqui a gravação está completa
    minha.fluxo.getTracks().forEach(t => t.stop()); if (!minha.mandar) return;
    if (minha.dur < 1) return avisar('Áudio curto demais.');
    mandarArquivo(new Blob(minha.partes, { type: minha.rec.mimeType || tipo || 'audio/mp4' }), { tipo: 'audio', dur: Math.round(minha.dur), ...(minha.niveis.length > 3 && { onda: resumirOnda(minha.niveis) }) }).catch(() => avisar('Não consegui guardar o áudio.'));
  };
  minha.rec.start(1000); minha.ini = Date.now(); minha.antes = 0; minha.niveis = []; $('.escrever')?.classList.add('grava'); vivo();
  try { const c = minha.som = new AudioContext(), a = c.createAnalyser(); a.fftSize = 512; c.createMediaStreamSource(minha.fluxo).connect(a); minha.medir = () => { const d = new Uint8Array(512); a.getByteTimeDomainData(d); minha.niveis.push(Math.max(...d.map(x => Math.abs(x - 128)))); }; } catch (e) { console.warn('onda', e); }
  minha.relogio = setInterval(() => { if (minha.pausado) return; minha.medir?.(); const s = duracaoGrav(minha); if ($('#tempo-audio')) $('#tempo-audio').textContent = minSeg(s); if (s >= 600) pararAudio(true); }, 100);
}
const duracaoGrav = g => (g.antes + (g.pausado ? 0 : Date.now() - g.ini)) / 1000;
const resumirOnda = l => { const n = Math.min(44, l.length), g = Array.from({ length: n }, (_, k) => Math.max(...l.slice(Math.floor(k * l.length / n), Math.max(Math.floor(k * l.length / n) + 1, Math.floor((k + 1) * l.length / n))))), m = Math.max(12, ...g); return g.map(x => Math.max(1, Math.round(x / m * 15))); };
function pausarAudio() {
  const g = grav; if (!g?.rec) return; if (g.pausado) { g.pausado = false; g.ini = Date.now(); g.rec.resume(); } else { g.antes += Date.now() - g.ini; g.pausado = true; g.rec.pause(); }
  const b = $('#pausar-audio'); if (b) { b.innerHTML = ic(g.pausado ? 'microfone' : 'pausar'); b.setAttribute('aria-label', g.pausado ? 'Continuar gravação' : 'Pausar gravação'); } $('.escrever')?.classList.toggle('pausada', g.pausado);
}
function pararAudio(mandar) {
  const g = grav; grav = null; $('.escrever')?.classList.remove('grava', 'segura', 'pausada'); if ($('#pausar-audio')) $('#pausar-audio').innerHTML = ic('pausar'); if ($('#tempo-audio')) $('#tempo-audio').textContent = '0:00';
  if (!g?.rec) return; clearInterval(g.relogio); g.mandar = mandar; g.dur = duracaoGrav(g); g.som?.close(); if (g.rec.state !== 'inactive') g.rec.stop();
}
function descartarAudio() { if (grav) pararAudio(false); }

/* ---------- responder e selecionar ---------- */
let respondendo = null; const selecionadas = new Set();
const citar = m => ({ id: m.id, de: m.de, t: m.apagada ? 'Mensagem apagada' : [...`${m.anexo ? rotuloDe(m.anexo) + ' ' : ''}${m.texto}`.trim()].slice(0, 140).join('') });
const htmlCita = r => r && r.de in NOMES ? `<button type="button" class="cita ${r.de}" data-acao="ver-citada" data-id="${esc(String(r.id))}"><b>${r.de === eu ? 'Você' : NOMES[r.de]}</b><span>${esc(String(r.t || ''))}</span></button>` : '';
function responder(m) {
  if (m?.apagada) m = null; if (m && editando) editar(null);
  respondendo = m ? citar(m) : null; const el = $('#citacao'), l = $('#msgs'); if (!el) return;
  const noFim = l.scrollHeight - l.scrollTop - l.clientHeight < 80;
  el.hidden = !m; el.innerHTML = m ? `${htmlCita(respondendo)}<button type="button" class="ico" data-acao="sem-citar" aria-label="Cancelar resposta">${ic('fechar')}</button>` : '';
  if (m) { if (noFim) l.scrollTop = l.scrollHeight; $('#texto').focus(); }
}
const naLista = id => [...$('#msgs')?.children || []].find(n => n.chave === id);
async function verCitada(id) {
  for (let i = 0, n = -1; i < 40 && !naLista(id) && temMais && n !== conversa.length; i++) { n = conversa.length; await ACOES['mais-msgs'](); }
  const el = naLista(id); if (!el) return avisar('Essa mensagem foi apagada ou é antiga demais.');
  el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('entra', 'acha'); void el.offsetWidth; el.classList.add('acha');
}
const marcadas = () => [...conversa, ...aEnviar].filter((m, k, l) => selecionadas.has(m.id) && l.findIndex(x => x.id === m.id) === k);
function pintarSelecao() {
  const l = marcadas(), n = l.length; if (n !== selecionadas.size) { selecionadas.clear(); l.forEach(m => selecionadas.add(m.id)); }
  $('.chat')?.classList.toggle('selecionando', !!n); for (const el of $('#msgs')?.children || []) if (el.corpo) el.classList.toggle('sel', selecionadas.has(el.chave));
  if (!n) { posicionarReacoes(); return; } const naNuvem = new Set(conversa.map(m => m.id));
  $('#sel-n').textContent = n; $('#sel-n').setAttribute('aria-label', n === 1 ? '1 selecionada' : `${n} selecionadas`); $('#sel-responder').hidden = $('#sel-mais').hidden = n > 1 || l[0].apagada; $('#sel-copiar').hidden = !l.some(m => m.texto); $('#sel-estrela').hidden = !l.every(m => naNuvem.has(m.id) && !m.apagada); posicionarReacoes();
}
function marcar(id) { if (!selecionadas.delete(id)) selecionadas.add(id); navigator.vibrate?.(15); pintarSelecao(); acertar(); }
function desmarcar() { const havia = selecionadas.size > 0; selecionadas.clear(); pintarSelecao(); acertar(); return havia; }
// Dedo: puxar para a direita responde; segurar seleciona. Mouse: botão direito seleciona.
let dedo = null, engolir = 0;   // engolir: o toque que terminou um gesto não conta como clique
const soltarDedo = () => { if (!dedo) return; clearTimeout(dedo.espera); const n = dedo.n; if (dedo.puxa) { n.classList.add('solta'); n.classList.remove('puxa'); n.style.transform = ''; setTimeout(() => n.classList.remove('solta'), 220); } dedo = null; };
document.addEventListener('pointerdown', e => {
  engolir = 0; if (dedo) return soltarDedo(); const n = e.target.closest?.('#msgs > .msg'); if (!n || e.pointerType === 'mouse' || e.target.closest('.onda')) return;
  const meu = dedo = { n, pid: e.pointerId, x: e.clientX, y: e.clientY, d: 0 };
  if (!selecionadas.size) meu.espera = setTimeout(() => { if (dedo === meu && n.isConnected) { dedo = null; engolir = Date.now() + 5000; marcar(n.chave); } }, 450);
});
document.addEventListener('pointermove', e => {
  if (dedo?.pid !== e.pointerId) return; const dx = e.clientX - dedo.x, dy = Math.abs(e.clientY - dedo.y);
  if (!dedo.puxa) {
    if (Math.max(Math.abs(dx), dy) < 10) return; clearTimeout(dedo.espera);
    if (dx < dy || selecionadas.size || acharMsg(dedo.n.chave)?.erro || acharMsg(dedo.n.chave)?.apagada) { dedo = null; return; }
    dedo.puxa = true; dedo.n.classList.remove('entra'); dedo.n.classList.add('puxa'); try { dedo.n.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ }
  }
  const d = Math.max(0, Math.min(80, dx - 10)); if (d >= 50 && dedo.d < 50) navigator.vibrate?.(10); dedo.d = d;
  dedo.n.style.transform = `translateX(${d}px)`; dedo.n.style.setProperty('--p', Math.min(1, d / 50));
});
document.addEventListener('pointerup', e => {
  if (dedo?.pid !== e.pointerId) return; const { puxa, d, n } = dedo; soltarDedo(); if (!puxa) return;
  engolir = Date.now() + 400; if (d >= 50) { const m = acharMsg(n.chave); if (m) responder(m); }
});
document.addEventListener('pointercancel', e => { if (dedo?.pid === e.pointerId) soltarDedo(); });
document.addEventListener('contextmenu', e => { const n = e.target.closest?.('#msgs > .msg'); if (!n) return; e.preventDefault(); if (e.pointerType === 'mouse') marcar(n.chave); });
document.addEventListener('click', e => {
  const n = e.target.closest?.('#msgs > .msg'), comeu = Date.now() < engolir; engolir = 0; if (!n || (!comeu && !selecionadas.size)) return;
  e.preventDefault(); e.stopPropagation(); if (!comeu) marcar(n.chave);
}, true);

/* ---------- fundo da conversa (só neste celular) ---------- */
let fundoUrl = null;
async function usarFundo() {
  if (!fundoUrl) { const b = (await arqLer('fundo-chat').catch(() => null))?.blob; if (b) fundoUrl = URL.createObjectURL(b); }
  const el = $('#msgs'); if (el) { el.style.backgroundImage = fundoUrl ? `url("${fundoUrl}")` : ''; el.classList.toggle('com-fundo', !!fundoUrl); }
}
async function trocarFundo(blob) { if (fundoUrl) URL.revokeObjectURL(fundoUrl); fundoUrl = null; if (blob) await arqGravar('fundo-chat', { blob }); else await arqApagar('fundo-chat'); await usarFundo(); folha.close(); }

Object.assign(ACOES, {
  chat: () => irPara('chat'), 'sair-chat': () => irPara(trilha.at(-1) || 'inicio'),
  'mais-msgs': async () => {
    try {
      const l = (await (await nuvem(`/rest/v1/mensagens?${colunas()}&em=lt.${encodeURIComponent(conversa[0].em)}&order=em.desc,id.desc&limit=${PAGINA}`)).json()).reverse();
      conversa = [...l, ...conversa]; temMais = l.length === PAGINA; pintarChat(false);
    } catch { avisar('Não consegui carregar. Verifique a internet.'); }
  },
  'sel-fim': () => desmarcar(),
  'sel-responder': () => { const m = acharMsg([...selecionadas][0]); desmarcar(); responder(m); },
  'sel-copiar': async () => { const t = marcadas().map(m => m.texto).filter(Boolean).join('\n'); try { await navigator.clipboard.writeText(t); avisar('Copiado.'); desmarcar(); } catch { avisar('Não consegui copiar.'); } },
  'ver-citada': b => verCitada(b.dataset.id),
  reenviar: b => { const m = acharMsg(b.dataset.id); if (m) delete m.erro; gravar('aEnviar', aEnviar); pintarChat(); buscarChat(); },
  'descartar-msg': b => { const m = acharMsg(b.dataset.id); aEnviar = aEnviar.filter(x => x !== m); gravar('aEnviar', aEnviar); if (m?.anexo && !m.anexo.figurinha) arqApagar(m.anexo.caminho); pintarChat(); },
  anexar: () => abrir('Enviar', `<div class="opcoes anexos">${[['camera', 'Tirar foto', 'tirar-foto'], ['video', 'Gravar vídeo', 'filmar'], ['galeria', 'Galeria', 'galeria'], ['arquivo', 'Documento', 'mandar-arquivo'], ['lugar', 'Localização', 'mandar-lugar']].map(([i, n, a]) => `<button data-acao="${a}">${ic(i)}${n}</button>`).join('')}</div><p class="dica">Até 50 MB por arquivo. As fotos são reduzidas para enviar mais rápido.</p>`),
  'tirar-foto': () => escolher({ accept: 'image/*', capture: 'environment' }, previa), filmar: () => escolher({ accept: 'video/*', capture: 'environment' }, previa),
  galeria: () => escolher({ accept: 'image/*,video/*', multiple: true }, previa), 'mandar-arquivo': () => escolher({ multiple: true }, previa),
  'ver-midia': b => { const m = acharMsg(b.dataset.id); if (m) return verMidia(m); },
  tocar: async b => {
    const id = b.dataset.id; if (tocando === id && !tocador.paused) return tocador.pause();
    try { if (tocando !== id) { const m = acharMsg(id); tocando = id; const u = await midiaUrl(m.anexo); if (tocando !== id) return; tocador.src = u; } tocador.defaultPlaybackRate = tocador.playbackRate = velocidade; await tocador.play(); if (!ouvidas.has(id)) { ouvidas.add(id); gravar('ouvidas', [...ouvidas].slice(-500)); pintarSom(); } }
    catch (e) { console.warn(e); tocando = null; if (e?.name !== 'AbortError') avisar('Não consegui tocar o áudio. Verifique a internet.'); }
  },
  baixar: () => { const a = document.createElement('a'); a.href = urlAberta; a.download = arquivoAberto.name; a.click(); },
  'descartar-audio': () => descartarAudio(),
  fundo: () => escolher({ accept: 'image/*' }, async ([a]) => { try { await trocarFundo((await reduzir(a, 1600, .82)).blob); } catch { avisar('Não consegui abrir essa foto.'); } }),
  'sem-fundo': () => trocarFundo(null),
});
async function todaConversa() { // para a cópia de segurança
  const l = [];
  for (let p = 0; ; p += 500) { const x = await (await nuvem(`/rest/v1/mensagens?${colunas()}&order=em,id&limit=500&offset=${p}`)).json(); l.push(...x); if (x.length < 500) break; }
  return { anexos: l.filter((m, k) => m.anexo && (!m.anexo.figurinha || l.findIndex(x => x.anexo?.caminho === m.anexo.caminho) === k)), texto: '\uFEFF' + l.map(m => `${new Date(m.em).toLocaleString('pt-BR')}  ${NOMES[m.de]}: ${m.resposta ? `(respondendo "${m.resposta.t}") ` : ''}${m.anexo ? `[${rotuloDe(m.anexo)}] ` : ''}${m.apagada ? 'Mensagem apagada' : m.texto}${m.editada ? ' (editada)' : ''}${Object.values(m.reacoes || {}).length ? ` [${Object.values(m.reacoes).join(' ')}]` : ''}`).join('\r\n') };
}
document.addEventListener('submit', e => { if (grav && e.target.matches('.escrever')) { e.preventDefault(); e.stopPropagation(); pararAudio(true); } }, true);
document.addEventListener('input', e => { if (e.target.id === 'texto') { e.target.form.classList.toggle('tem-texto', !!e.target.value.trim()); e.target.style.height = 'auto'; e.target.style.height = Math.min(120, e.target.scrollHeight + 2) + 'px'; } });
document.addEventListener('keydown', e => { if (e.target.id === 'texto' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
// acompanha o teclado do celular
const ajustarAltura = () => { const vv = window.visualViewport; if (!vv) return; document.documentElement.style.setProperty('--altura', vv.height + 'px'); if (naTela()) { scrollTo(0, 0); $('#msgs').scrollTop = $('#msgs').scrollHeight; } };
window.visualViewport?.addEventListener('resize', ajustarAltura); ajustarAltura();
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.chegou === 'chat') buscarChat(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (naTela()) pintarChat(); buscarChat(); } });
let voltas = 0;
setInterval(() => { voltas++; if (!document.hidden && (naTela() ? daOutra.online || voltas % 2 === 0 : voltas % 10 === 0)) buscarChat(); }, 1500);   // com a outra online, confere mais vezes
if (location.hash === '#chat') { history.replaceState(null, '', location.pathname); addEventListener('DOMContentLoaded', () => abaPedida('chat')); }
selo(); buscarChat();
