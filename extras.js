'use strict';
/* Mapa, notificações e cópia de segurança. Usa as funções do app.js. */
const rpc = async (nome, corpo = {}) => {
  const t = await (await nuvem(`/rest/v1/rpc/${nome}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })).text();
  return t ? JSON.parse(t) : null;
};
const FUNCAO = `${URL_BASE}/functions/v1/casal`;
const ehIphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- mapa ---------- */
Object.assign(DESENHOS, {
  mapa: '<path d="M12 21s7-6.200 7-11.500A7 7 0 005 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  menos: '<path d="M5 12h14"/>',
});
ABAS.mapa = 'Mapa';
let pessoas = null, erroMapa = false;
const vista = { lat: -14.2, lon: -51.9, z: 4, seguir: true };
const proj = (lat, lon, z) => { // graus -> pixels do mapa (Web Mercator)
  const n = 256 * 2 ** z, s = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180);
  return [(lon + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
};
const desproj = (x, y, z) => { const n = 256 * 2 ** z; return [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, x / n * 360 - 180]; };
const comPosicao = () => (pessoas || []).filter(p => p.lat != null);
const haQuanto = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60000)); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dia${m >= 2880 ? 's' : ''}`; };
function enquadrar(w, h) {
  const l = comPosicao(); if (!l.length) return;
  for (vista.z = 16; vista.z > 3; vista.z--) {
    const p = l.map(q => proj(q.lat, q.lon, vista.z)), dx = Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0])), dy = Math.max(...p.map(q => q[1])) - Math.min(...p.map(q => q[1]));
    if (dx < w - 90 && dy < h - 110) break;
  }
  const p = l.map(q => proj(q.lat, q.lon, vista.z)), meio = k => (Math.max(...p.map(q => q[k])) + Math.min(...p.map(q => q[k]))) / 2;
  [vista.lat, vista.lon] = desproj(meio(0), meio(1), vista.z);
}
function pintarMapa() {
  const el = $('#mapa'); if (!el) return;
  const w = el.clientWidth, h = el.clientHeight; if (vista.seguir) enquadrar(w, h);
  // o zoom pode ser quebrado (dois dedos); as imagens só existem em níveis inteiros e são esticadas até ele
  const z = vista.z, zi = Math.round(z), max = 2 ** zi, T = 256 * 2 ** (z - zi), [cx, cy] = proj(vista.lat, vista.lon, z), x0 = cx - w / 2, y0 = cy - h / 2; let s = '';
  for (let ty = Math.floor(y0 / T); ty * T < y0 + h; ty++) for (let tx = Math.floor(x0 / T); tx * T < x0 + w; tx++) if (ty >= 0 && ty < max) {
    const l = Math.round(tx * T - x0), t = Math.round(ty * T - y0);
    s += `<img alt="" draggable="false" src="https://tile.openstreetmap.org/${zi}/${((tx % max) + max) % max}/${ty}.png" style="left:${l}px;top:${t}px;width:${Math.round((tx + 1) * T - x0) - l}px;height:${Math.round((ty + 1) * T - y0) - t}px">`;
  }
  const escala = lat => 156543.034 * Math.cos(lat * Math.PI / 180) / 2 ** z;
  for (const i of lista('lugar')) { const [x, y] = proj(i.dados.lat, i.dados.lon, z), r = Math.max(5, i.dados.raio / escala(i.dados.lat)); if (r < 2000) s += `<i class="area" style="left:${x - x0 - r}px;top:${y - y0 - r}px;width:${2 * r}px;height:${2 * r}px"></i>`; }
  for (const p of comPosicao()) { const [x, y] = proj(p.lat, p.lon, z); s += `<span class="pino av ${p.quem}" style="left:${x - x0}px;top:${y - y0}px">${NOMES[p.quem][0]}</span>`; }
  $('#camada').style.cssText = ''; $('#camada').innerHTML = s;
}
const nomeLugar = p => itens[p.lugar] && !itens[p.lugar].apagado ? itens[p.lugar].dados.nome : '';
function painelMapa() {
  const euP = pessoas?.find(p => p.eu);
  const linhas = pessoas ? pessoas.map(p => `<div class="linha"><span class="av ${p.quem}">${NOMES[p.quem][0]}</span><span class="corpo">${NOMES[p.quem]}${nomeLugar(p) ? ` · ${esc(nomeLugar(p))}` : ''}<small>${p.lat == null ? 'Localização desligada' : `${haQuanto(p.em)}${p.bateria != null ? ` · bateria ${p.bateria}%` : ''}${p.acc > 100 ? ` · precisão de ${p.acc} m` : ''}`}</small></span>
    ${p.lat == null ? '' : `<button class="ico" data-acao="ver-no-mapa" data-q="${p.quem}" aria-label="Centralizar em ${NOMES[p.quem]}">${ic('mapa')}</button><a class="rota" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}">Abrir</a>`}</div>`).join('')
    : `<p class="vazio">${!NUVEM ? 'O mapa precisa da nuvem ligada.' : erroMapa ? 'Sem conexão. Tentando de novo…' : 'Carregando…'}</p>`;
  return `${linhas}<p class="sub">Minha localização</p><p class="dica">${euP?.continuo ? 'Ligada o tempo todo, pelo OwnTracks.' : euP?.lat != null ? 'Compartilhada só quando você toca em atualizar.' : 'Desligada. Ninguém vê onde você está.'}</p>
    <button class="botao" data-acao="rastreio">${euP?.continuo ? 'Configurar de novo' : 'Ligar o tempo todo'}</button><button class="botao leve" data-acao="posicao-agora">Atualizar minha posição agora</button>
    ${euP?.continuo || euP?.lat != null ? '<button class="botao perigo" data-acao="rastreio-off">Desligar e apagar minha posição</button>' : ''}`;
}
TELAS.mapa = () => `<section class="cartao">${cab('mapa', 'Mapa')}<div id="mapa"><div id="camada"></div>
    <div class="zoom"><button data-acao="zoom" data-n="1" aria-label="Aproximar">${ic('mais')}</button><button data-acao="zoom" data-n="-1" aria-label="Afastar">${ic('menos')}</button><button data-acao="ver-no-mapa" aria-label="Mostrar todas">${ic('mapa')}</button></div>
    <a class="credito" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a></div><div id="pessoas">${painelMapa()}</div></section>
  <section class="cartao">${cab('inicio', 'Lugares', 'novo-lugar', 'Novo lugar')}<p class="dica">Quando uma chega ou sai de um destes lugares, a outra recebe um aviso.</p>
    ${lista('lugar').sort((a, b) => a.dados.nome.localeCompare(b.dados.nome)).map(i => `<button class="linha" data-acao="lugar" data-id="${esc(i.id)}"><span class="corpo">${esc(i.dados.nome)}<small>raio de ${i.dados.raio} m</small></span></button>`).join('') || '<p class="vazio">Cadastre casa, trabalho, faculdade…</p>'}</section>`;
const desenharBase = desenhar;
desenhar = function () { if (gesto && v.aba === 'mapa') { redesenhar = true; return; } dedos.clear(); gesto = null; desenharBase(); if (v.aba === 'mapa') { pintarMapa(); if (!pessoas) buscarMapa(); } };
let buscando = null;
function buscarMapa() {
  if (!NUVEM || !sessao) return Promise.resolve();
  return buscando ??= (async () => {
    try { pessoas = await rpc('mapa'); erroMapa = false; } catch (e) { erroMapa = true; console.warn(e); }
    buscando = null;
    if (v.aba === 'mapa' && $('#pessoas')) { $('#pessoas').innerHTML = painelMapa(); if (!gesto) pintarMapa(); }
  })();
}
// Um dedo arrasta; dois dedos aproximam, afastam e arrastam
const ZMIN = 3, ZMAX = 19, dedos = new Map();
let gesto = null, redesenhar = false;
const medir = () => { const [a, b = a] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
function comecarGesto() { const q = $('#mapa').getBoundingClientRect(); gesto = { ...medir(), q, k: 1, dx: 0, dy: 0 }; }
function aplicarGesto() { // passa o movimento dos dedos para a vista
  const { q, x, y, k, dx, dy } = gesto; if (k === 1 && Math.abs(dx) + Math.abs(dy) <= 3) return;
  const z = Math.max(ZMIN, Math.min(ZMAX, vista.z + Math.log2(k))), [cx, cy] = proj(vista.lat, vista.lon, vista.z);
  const px = x - q.left - q.width / 2, py = y - q.top - q.height / 2;   // ponto entre os dedos, a partir do centro
  [vista.lat, vista.lon] = desproj((cx + px) * k - px - dx, (cy + py) * k - py - dy, z); vista.z = z; vista.seguir = false;
}
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#mapa') || e.target.closest('button,a') || dedos.size > 1) return;
  if (gesto) { aplicarGesto(); pintarMapa(); }
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); comecarGesto();
  try { $('#mapa').setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ }
});
document.addEventListener('pointermove', e => {
  if (!gesto || !dedos.has(e.pointerId) || !$('#camada')) return;
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const m = medir(), { q, x, y, d } = gesto;
  gesto.dx = m.x - x; gesto.dy = m.y - y;
  gesto.k = d > 0 ? Math.max(2 ** (ZMIN - vista.z), Math.min(2 ** (ZMAX - vista.z), m.d / d)) : 1;
  const c = $('#camada').style, k = gesto.k;
  c.transformOrigin = `${x - q.left}px ${y - q.top}px`; c.transform = `translate(${gesto.dx}px,${gesto.dy}px) scale(${k})`; c.setProperty('--k', 1 / k);
});
const soltar = e => {
  if (!dedos.delete(e.pointerId)) return;
  if (gesto) aplicarGesto();
  gesto = null; pintarMapa();
  if (dedos.size && $('#mapa')) comecarGesto(); else { dedos.clear(); if (redesenhar) { redesenhar = false; desenhar(); } }
};
document.addEventListener('pointerup', soltar); document.addEventListener('pointercancel', soltar);
addEventListener('resize', pintarMapa);
const gps = () => new Promise((ok, erro) => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), erro, { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }) : erro(new Error('sem gps')));

function formLugar(id) {
  const l = itens[id]?.dados || { nome: '', raio: 150 };
  const opcoes = [...(id ? [['manter', 'Não mudar']] : []), ['gps', 'Onde estou agora'], ['centro', 'Centro do mapa']];
  abrir(id ? 'Editar lugar' : 'Novo lugar', `<form data-form="lugar" data-id="${esc(id || '')}">${campo('Nome', `<input name="nome" required maxlength="60" placeholder="Casa, trabalho…" value="${esc(l.nome)}">`)}
    ${campo('Posição', `<select name="onde">${opcoes.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>`)}
    ${campo('Tamanho da área', `<select name="raio">${[100, 150, 300, 500, 1000].map(r => `<option value="${r}" ${r === l.raio ? 'selected' : ''}>${r} m em volta</option>`).join('')}</select>`)}${rodape(id)}</form>`);
}
ENVIOS.lugar = async (f, id) => {
  let p = f.onde === 'centro' ? { lat: vista.lat, lon: vista.lon } : itens[id]?.dados;
  if (f.onde === 'gps') { try { const c = await gps(); p = { lat: c.latitude, lon: c.longitude }; } catch { throw 'Não consegui pegar sua posição. Permita a localização ou use o centro do mapa.'; } }
  salvar('lugar', { nome: f.nome.trim(), raio: +f.raio, lat: p.lat, lon: p.lon }, id);
};
function linkOwnTracks(senha, modo) {
  let t = JSON.stringify({ _type: 'configuration', mode: 3, url: `${FUNCAO}/local`, auth: true, username: eu, password: senha, deviceId: 'celular', tid: eu === 'kelly' ? 'KE' : 'IS',
    // Android: usa Wi-Fi e antenas em vez de GPS ligado; no máximo uma leitura a cada poucos minutos
    ...(ehIphone ? { monitoring: modo, locatorInterval: 300, locatorDisplacement: 100 }
      : { monitoring: 1, locatorInterval: modo === 2 ? 120 : 300, locatorDisplacement: modo === 2 ? 100 : 200, pegLocatorFastestIntervalToInterval: true, ping: 60 }) });
  while (t.length % 3) t += ' ';   // evita "=" no fim do código
  return `owntracks:///config?inline=${encodeURIComponent(btoa(t))}`;
}
function telaRastreio() {
  abrir('Localização o tempo todo', `<p class="dica">Só você liga e desliga a sua. ${NOMES[eu === 'kelly' ? 'isabella' : 'kelly']} vê sua última posição no mapa; o app não guarda histórico.</p>
    <p class="sub">1. Instale o OwnTracks (grátis)</p><a class="botao leve" target="_blank" rel="noopener" href="${ehIphone ? 'https://apps.apple.com/app/owntracks/id692424691' : 'https://play.google.com/store/apps/details?id=org.owntracks.android'}">Abrir na loja</a>
    <p class="sub">2. Escolha como atualizar</p><div class="seg"><label><input type="radio" name="modo" value="1" checked><span>Econômico</span></label><label><input type="radio" name="modo" value="2"><span>Frequente</span></label></div>
    <p class="dica">${ehIphone ? 'Econômico atualiza quando você se desloca uns 500 m. Frequente acompanha de perto, mas gasta bem mais bateria.' : 'Econômico confere a cada 5 minutos, se você andou uns 200 m. Frequente, a cada 2 minutos e 100 m. Nenhum dos dois deixa o GPS ligado direto.'}</p>
    <p class="sub">3. Conecte</p><div id="conectar"><button class="botao" data-acao="rastreio-gerar">Gerar minha conexão</button></div><p class="erro" role="alert"></p>
    <p class="sub">4. Permita</p><p class="dica">${ehIphone ? 'Em Ajustes > OwnTracks > Localização, escolha “Sempre” e ligue a “Localização precisa”. Não feche o OwnTracks deslizando para cima.' : 'Na localização, escolha “Permitir o tempo todo”. Na bateria, deixe o OwnTracks “Sem restrições”.'}</p>`);
}

/* ---------- notificações ---------- */
const podeAvisar = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let avisosAqui = false;
const meusAvisos = () => ({ outra: true, presenca: true, tarefas: true, ...(itens['avisos-' + eu]?.dados) });
document.addEventListener('change', e => {
  if (e.target.name === 'aviso') { salvar('avisos', { ...meusAvisos(), [e.target.value]: e.target.checked }, 'avisos-' + eu); avisar('Salvo.'); }
  if (e.target.id === 'liberei') $('#abrir-ot').hidden = !e.target.checked;
});
async function verAvisos() { try { avisosAqui = podeAvisar() && Notification.permission === 'granted' && !!(await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()); } catch { avisosAqui = false; } }
verAvisos();
function painelAvisos() {
  if (!NUVEM) return '';
  const b = !podeAvisar() ? `<p class="dica">${ehIphone ? 'No iPhone, instale o app na Tela de Início e abra pelo ícone (iOS 16.4 ou mais novo).' : 'Este navegador não aceita notificações.'}</p>`
    : avisosAqui ? '<p class="dica">Ligadas neste celular.</p><button class="botao leve" data-acao="avisos-teste">Enviar um teste</button><button class="botao leve" data-acao="avisos-off">Desligar neste celular</button>'
      : '<p class="dica">Compromissos, contas, novidades da outra e chegada nos lugares.</p><button class="botao" data-acao="avisos-on">Ligar notificações</button>';
  const p = meusAvisos(), outra = NOMES[eu === 'kelly' ? 'isabella' : 'kelly'];
  return `${b}<p class="sub">O que você quer receber</p>${[['outra', `Compromissos de ${outra}`, 'Quando for marcado e 1 hora antes. Os do casal sempre avisam.'], ['presenca', 'Presença nas aulas', 'No fim do dia, só se faltou marcar alguma.'], ['tarefas', 'Tarefas', 'De manhã, a lista do dia; com horário, 15 minutos antes.']].map(([k, n, d]) => `<label class="opcao"><input type="checkbox" name="aviso" value="${k}" ${p[k] ? 'checked' : ''}><span>${n}<small>${d}</small></span></label>`).join('')}<p class="dica fim">Vale para todos os seus aparelhos. ${outra} escolhe no outro celular.</p>`;
}
async function desligarAvisos() {
  const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
  if (s) { await rpc('avisos_desligar', { endpoint: s.endpoint }).catch(e => console.warn(e)); await s.unsubscribe(); }
  avisosAqui = false;
}

/* ---------- cópia de segurança (.zip sem compressão) ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function fazerZip(arquivos) {
  const partes = [], indice = []; let pos = 0, tam = 0;
  const d = new Date(), hora = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dia = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  const bloco = campos => { const b = new DataView(new ArrayBuffer(campos.reduce((s, c) => s + c[0], 0))); let o = 0; for (const [n, x] of campos) { n === 4 ? b.setUint32(o, x, true) : b.setUint16(o, x, true); o += n; } return b.buffer; };
  for (const [nome, bytes] of arquivos) {
    const n = new TextEncoder().encode(nome), comum = [[2, 20], [2, 0x800], [2, 0], [2, hora], [2, dia], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, n.length], [2, 0]];
    const cab1 = bloco([[4, 0x04034b50], ...comum]), cab2 = bloco([[4, 0x02014b50], [2, 20], ...comum, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]);
    partes.push(cab1, n, bytes); indice.push(cab2, n); pos += cab1.byteLength + n.length + bytes.length; tam += cab2.byteLength + n.length;
  }
  return new Blob([...partes, ...indice, bloco([[4, 0x06054b50], [2, 0], [2, 0], [2, arquivos.length], [2, arquivos.length], [4, tam], [4, pos], [2, 0]])], { type: 'application/zip' });
}
async function lerArquivo(id) { // do aparelho ou, se preciso, da nuvem
  const a = (await arqLer(id))?.blob; if (a) return a;
  if (!NUVEM) throw new Error('arquivo ausente');
  return (await nuvem(`/storage/v1/object/authenticated/documentos/${id}`)).blob();
}
async function copiaDeTudo(progresso) {
  await sincronizar();
  const txt = s => new TextEncoder().encode(s), dia = s => fmt(s, { day: '2-digit', month: '2-digit', year: 'numeric' }), arquivos = [], faltou = [], usados = new Set();
  const por = (t, fn, ordem) => lista(t).sort((a, b) => String(a.dados[ordem]).localeCompare(String(b.dados[ordem]))).map(i => '- ' + fn(i.dados)).join('\r\n') || '(vazio)';
  arquivos.push(['resumo.txt', txt(['\uFEFFKelly e Isabella: cópia de ' + new Date().toLocaleString('pt-BR'),
    'AGENDA\r\n' + por('evento', e => `${dia(e.data)}${e.hora ? ' ' + e.hora : ''}${e.ate ? ' até ' + dia(e.ate) : ''}  ${e.titulo} (${NOMES[e.quem]})${e.repete ? ', repete ' + e.repete : ''}${e.obs ? ' | ' + e.obs : ''}`, 'data'),
    'CONTAS E COMPRAS\r\n' + por('boleto', b => b.cartao ? `Cartão ${b.nome} (${NOMES[b.quem]}), fecha dia ${b.cartao.fecha}, vence dia ${b.cartao.vence}` : `${dia(b.vence)}  ${b.nome}  ${reais(todoMes(b) ? valorMes(b, mesAgora()) : b.valor)} (${NOMES[b.quem]})${b.mensal ? ', todo mês' : b.fixa ? ', mensal encerrada' : b.parcelas > 1 ? `, em ${b.parcelas} parcelas` : ''}, meses pagos: ${Object.keys(b.pagos || {}).filter(m => b.pagos[m]).sort().map(m => m + (nomePagador(b.pagos[m]) ? ` (${nomePagador(b.pagos[m])})` : '')).join(', ') || 'nenhum'}`, 'vence'),
    'GASTOS\r\n' + por('gasto', g => `${dia(g.data)}  ${g.nome}  ${reais(g.valor)} (${NOMES[g.quem]}), ${g.cartao ? `no cartão ${itens[g.cartao]?.dados.nome || ''}${g.mensal ? ', todo mês' : g.vezes > 1 ? ` em ${g.vezes}x` : ''}, fatura de ${g.fatura}` : `pago por ${nomePagador(g.pagador)}`}`, 'data'),
    'ENTRADAS\r\n' + por('entrada', x => `${dia(x.data)}  ${x.nome}  ${reais(x.mensal ? valorMes(x, mesAgora()) : x.valor)} (${NOMES[x.quem]})${x.mensal ? ', todo mês' : ''}`, 'data'),
    'METAS\r\n' + (lista('meta').map(i => `- ${i.dados.nome}: ${reais(guardadoMeta(i))} de ${reais(i.dados.alvo)} (${NOMES[i.dados.quem]})`).join('\r\n') || '(vazio)'),
    'INVESTIMENTOS\r\n' + (lista('investimento').map(i => `- ${i.dados.nome}, ${i.dados.onde}: ${reais(valorAgora(i))} (${NOMES[i.dados.quem]})`).join('\r\n') || '(vazio)'),
    'MERCADO\r\n' + por('compra', c => `${c.comprado ? '[x]' : '[ ]'} ${c.nome}${c.qtd ? ' (' + c.qtd + ')' : ''}${itens[c.cat]?.dados.nome ? `, ${itens[c.cat].dados.nome}` : ''}${c.por in NOMES ? `, colocado por ${NOMES[c.por]}` : ''}`, 'criado'),
    'DOCUMENTOS\r\n' + por('documento', d => `${d.nome} (${NOMES[d.quem]})`, 'nome'), 'LUGARES\r\n' + por('lugar', l => `${l.nome}: ${l.lat}, ${l.lon}`, 'nome')].join('\r\n\r\n'))]);
  arquivos.push(['dados.json', txt(JSON.stringify(Object.values(itens).filter(i => !i.apagado).map(({ id, tipo, dados }) => ({ id, tipo, dados })), null, 1))]);
  if (NUVEM) { progresso('Conversa…'); try {
    const { texto, anexos } = await todaConversa(); arquivos.push(['conversa.txt', txt(texto)]); let total = 0, fora = 0;
    for (const [k, m] of anexos.entries()) {
      if ((total += m.anexo.tam) > 200e6) { fora++; total -= m.anexo.tam; continue; }   // o celular monta o arquivo na memória
      progresso(`Mídia ${k + 1} de ${anexos.length}…`);
      const a = m.anexo, ext = a.nome?.includes('.') ? a.nome.split('.').pop() : (a.mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('quicktime', 'mov');
      try { arquivos.push([`conversa/${m.em.slice(0, 19).replace(/[:T]/g, '-')} ${NOMES[m.de]} ${k + 1}.${ext.replace(/[^a-z0-9]/gi, '')}`, new Uint8Array(await (await midiaBlob(a)).arrayBuffer())]); } catch (e) { console.warn(e); fora++; }
    }
    if (fora) faltou.push(`${fora} arquivo(s) da conversa`);
  } catch (e) { console.warn(e); faltou.push('conversa do chat'); } }
  const docs = lista('documento');
  for (const [k, i] of docs.entries()) {
    progresso(`Documento ${k + 1} de ${docs.length}…`);
    try {
      const b = await lerArquivo(i.id), base = `documentos/${NOMES[i.dados.quem] || 'Casal'} - ${i.dados.nome.replace(/[\\/:*?"<>|\x00-\x1f]/g, '-')}`, ext = i.dados.mime === 'application/pdf' ? 'pdf' : (i.dados.mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      let nome = `${base}.${ext}`; for (let n = 2; usados.has(nome.toLowerCase()); n++) nome = `${base} (${n}).${ext}`;
      usados.add(nome.toLowerCase()); arquivos.push([nome, new Uint8Array(await b.arrayBuffer())]);
    } catch (e) { console.warn(e); faltou.push(i.dados.nome); }
  }
  return { zip: new File([fazerZip(arquivos)], `Kelly e Isabella ${hoje()}.zip`, { type: 'application/zip' }), faltou };
}
let copiaPronta = null;

/* ---------- ações ---------- */
Object.assign(ACOES, {
  zoom: b => { vista.seguir = false; vista.z = Math.max(ZMIN, Math.min(ZMAX, Math.round(vista.z + +b.dataset.n))); pintarMapa(); },
  'ver-no-mapa': b => { const p = comPosicao().find(q => q.quem === b.dataset.q); if (p) Object.assign(vista, { lat: p.lat, lon: p.lon, z: 16, seguir: false }); else vista.seguir = true; pintarMapa(); $('#mapa').scrollIntoView({ block: 'center' }); },
  'novo-lugar': () => formLugar(), lugar: b => formLugar(b.dataset.id),
  rastreio: () => NUVEM ? telaRastreio() : avisar('O mapa precisa da nuvem ligada.'),
  'rastreio-gerar': async b => {
    b.disabled = true;
    try {
      const modo = +$('input[name=modo]:checked', folha).value, senha = await rpc('rastreio_ligar');
      if ($('#conectar')) $('#conectar').innerHTML = `<p class="dica">O OwnTracks vem com a configuração por link bloqueada. Libere antes, senão aparece <b>“External configuration loading is disabled”</b>:</p>
        <ol class="passos"><li>Abra o OwnTracks e aceite as permissões.</li><li>${ehIphone ? 'Toque no (i) no canto, entre em <b>Settings</b> e, perto do fim da lista, em <b>Remote Control</b>.' : 'No menu ☰, entre em <b>Preferências</b> e depois em <b>Remote Control</b> (fica em inglês).'}</li><li>Ligue <b>Allow external configuration</b> (também em inglês) e confirme.</li><li>Volte aqui e marque abaixo.</li></ol>
        <label class="opcao"><input type="checkbox" id="liberei"><span>Já liguei o Allow external configuration</span></label>
        <a class="botao" id="abrir-ot" hidden href="${esc(linkOwnTracks(senha, modo))}">Abrir no OwnTracks</a><p class="dica">Confirme a importação e toque em enviar a localização dentro dele. Depois, desligue de novo o <b>Allow external configuration</b>.</p>
        <details><summary>Não abriu? Configure à mão</summary><p class="dica">No OwnTracks, em ${ehIphone ? 'Settings' : 'Preferences > Connection (Ligação)'}, escolha o modo <b>HTTP</b>${ehIphone ? ', ligue <b>Authentication</b>' : ''} e cole:</p>
        ${[['Endereço (URL)', `${FUNCAO}/local`], ['Usuário (Username)', eu], ['Senha (Password)', senha]].map(([n, t]) => `<button class="botao leve" data-acao="copiar-texto" data-t="${esc(t)}">Copiar ${n}</button>`).join('')}</details>`;
      buscarMapa();
    } catch (e) { console.warn(e); b.disabled = false; if ($('.erro', folha)) $('.erro', folha).textContent = 'Não consegui gerar. Verifique a internet.'; }
  },
  'copiar-texto': async b => { try { await navigator.clipboard.writeText(b.dataset.t); avisar('Copiado.'); } catch { avisar('Não consegui copiar.'); } },
  'rastreio-off': async () => {
    if (!confirm('Desligar sua localização e apagar sua última posição?')) return;
    try { await rpc('rastreio_desligar'); await buscarMapa(); avisar('Localização desligada. Você já pode apagar o OwnTracks.'); } catch { avisar('Não consegui desligar. Verifique a internet.'); }
  },
  'posicao-agora': async b => {
    if (!NUVEM) return avisar('O mapa precisa da nuvem ligada.');
    b.disabled = true;
    try { const c = await gps(); await rpc('minha_posicao', { lat: c.latitude, lon: c.longitude, acc: Math.round(c.accuracy) }); vista.seguir = true; await buscarMapa(); avisar('Posição atualizada.'); }
    catch (e) { console.warn(e); avisar(e.code === 1 ? 'Permita a localização para este app nos ajustes do celular.' : 'Não consegui atualizar sua posição.'); } finally { b.disabled = false; }
  },
  'avisos-on': async b => {
    b.disabled = true;
    try {
      if (await Notification.requestPermission() !== 'granted') { avisar('As notificações estão bloqueadas nos ajustes do celular.'); return; }
      const reg = await navigator.serviceWorker.ready, { chave } = await (await fetch(`${FUNCAO}/chave`)).json();
      const bytes = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      await (await reg.pushManager.getSubscription())?.unsubscribe();
      const s = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })).toJSON();
      await rpc('avisos_ligar', { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth });
      avisosAqui = true; avisar('Notificações ligadas.'); if (folha.open) ajustes();
    } catch (e) { console.warn(e); avisar('Não consegui ligar as notificações. Tente de novo.'); } finally { b.disabled = false; }
  },
  'avisos-off': async () => { await desligarAvisos(); if (folha.open) ajustes(); },
  'avisos-teste': async () => { try { await rpc('avisos_teste'); avisar('Enviado. Deve chegar em alguns segundos.'); } catch { avisar('Não consegui enviar o teste.'); } },
  copia: async b => {
    b.disabled = true; b.textContent = 'Preparando…';
    try {
      const { zip, faltou } = await copiaDeTudo(t => { b.textContent = t; }); copiaPronta = zip;
      if (b.isConnected) b.parentElement.innerHTML = `${faltou.length ? `<p class="erro">Não entraram: ${esc(faltou.join(', '))}. Verifique a internet e tente de novo.</p>` : ''}<button class="botao" data-acao="copia-salvar">Salvar o arquivo (${(zip.size / 1048576).toFixed(1).replace('.', ',')} MB)</button>`;
    } catch (e) { console.warn(e); b.disabled = false; b.textContent = 'Baixar cópia de tudo'; avisar('Não consegui montar a cópia.'); }
  },
  'copia-salvar': async () => {
    if (navigator.canShare?.({ files: [copiaPronta] })) { try { await navigator.share({ files: [copiaPronta] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'), u = URL.createObjectURL(copiaPronta); a.href = u; a.download = copiaPronta.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  },
});
const painelCopia = () => '<p class="dica">Um arquivo com tudo, inclusive os documentos. Ele não tem senha: guarde em lugar seguro.</p><div><button class="botao leve" data-acao="copia">Baixar cópia de tudo</button></div>';

/* ---------- partida ---------- */
const abaPedida = a => { if (a in TELAS && eu && !(NUVEM && !sessao)) irPara(a); };
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.aba) { abaPedida(e.data.aba); sincronizar(); } });
if (location.hash && location.hash !== '#chat') { const a = location.hash.slice(1); addEventListener('DOMContentLoaded', () => abaPedida(a)); history.replaceState(null, '', location.pathname); } else desenhar();
setInterval(() => { if (v.aba === 'mapa' && !document.hidden) buscarMapa(); }, 15000);
document.addEventListener('visibilitychange', () => { if (v.aba === 'mapa' && !document.hidden) buscarMapa(); });
