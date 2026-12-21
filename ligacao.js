'use strict';
/* Chamadas de voz e vídeo (WebRTC). A nuvem só apresenta um celular ao outro; som e imagem vão direto entre eles. */
Object.assign(DESENHOS, {
  mudo: '<path d="M9 9v2a3 3 0 005 2.200M15 10V6a3 3 0 00-5.800-1M5 11a7 7 0 0011 5.700M19 11a7 7 0 01-.7 3M12 18v3M4 4l16 16"/>',
  minimizar: '<path d="M4 5h16v14H4zM12 12h5v4h-5z"/>',
  virar: '<path d="M4 12a8 8 0 0113.500-5.800L20 9M20 4v5h-5M20 12a8 8 0 01-13.500 5.800L4 15M4 20v-5h5"/>',
});
const GELO = CFG.gelo || [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
let lig = null, temLigacao = true;
const painel = document.createElement('div'); painel.id = 'ligacao'; painel.hidden = true; painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', 'Chamada'); document.body.append(painel);
const caminhoLig = id => `/rest/v1/chamadas?id=eq.${encodeURIComponent(id)}`;
const mudarLig = async (id, corpo, filtro = '', opcoes = {}) => (await nuvem(caminhoLig(id) + filtro, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: JSON.stringify(corpo), ...opcoes })).json();
function telaLigacao(tocandoAqui) {
  const b = (acao, icone, nome, classe = '') => `<button class="${classe}" data-acao="${acao}" aria-label="${nome}">${ic(icone)}<small>${nome}</small></button>`;
  painel.innerHTML = `${tocandoAqui ? '' : `<button class="lig-min" data-acao="lig-minimizar" aria-label="Minimizar">${ic('minimizar')}</button><button class="lig-abrir" data-acao="lig-abrir" aria-label="Voltar para a chamada"></button>`}<video id="video-dela" autoplay playsinline></video><video id="video-meu" autoplay playsinline muted hidden></video>
    <div class="lig-topo"><span class="av ${lig.com}">${NOMES[lig.com][0]}</span><h2>${NOMES[lig.com]}</h2><p id="lig-estado" role="status">${tocandoAqui ? (lig.video ? 'Chamada de vídeo' : 'Chamada de voz') : 'Chamando…'}</p></div>
    <div class="lig-botoes">${tocandoAqui ? b('recusar', 'telefone', 'Recusar', 'fim') + b('atender', lig.video ? 'video' : 'telefone', 'Atender', 'sim')
      : b('lig-mudo', 'microfone', 'Microfone') + (lig.video ? b('lig-camera', 'video', 'Câmera') + b('lig-virar', 'virar', 'Virar') : '') + b('desligar', 'telefone', 'Desligar', 'fim')}</div>`;
  painel.hidden = false; painel.classList.toggle('com-video', !!lig.video); painel.classList.remove('mini', 'com-cartao');
  if (!tocandoAqui) { telaCheia(); if (!history.state?.lig) history.pushState({ lig: 1 }, ''); }   // o gesto de voltar minimiza em vez de sair
}
// Em tela cheia, o Android costuma abrir a janela flutuante sozinho quando a pessoa sai do aplicativo
const telaCheia = () => { painel.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); };
const sairTelaCheia = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
async function minimizar() { // no app vira cartão; por cima dos outros aplicativos, janela flutuante
  if (!lig || lig.toca || painel.classList.contains('mini')) return;
  painel.classList.add('mini'); if (lig.desde) await flutuar(); sairTelaCheia();
}
/* Minimizar: dentro do app vira um cartão; fora dele, uma janela flutuante sobre os outros aplicativos (quando o celular aceita). */
function cartaoVoz(minha) { // a janela flutuante só mostra vídeo; na chamada de voz, desenha um
  if (minha.cartao) return minha.cartao;
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 320; c.height = 320;
  minha.desenhar = () => {
    x.fillStyle = '#17141a'; x.fillRect(0, 0, 320, 320); x.fillStyle = minha.com === 'kelly' ? '#6d3fa0' : '#0b6e6a'; x.beginPath(); x.arc(160, 120, 70, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '600 70px sans-serif'; x.fillText(NOMES[minha.com][0], 160, 145); x.font = '30px sans-serif'; x.fillText(NOMES[minha.com], 160, 235); x.fillText($('#lig-estado')?.textContent || '', 160, 280);
  };
  minha.desenhar(); const el = minha.cartao = Object.assign(document.createElement('video'), { muted: true, playsInline: true, className: 'cartao-voz cheio', srcObject: c.captureStream() });
  painel.prepend(el); painel.classList.add('com-cartao'); el.play().catch(() => {}); minha.pinta = setInterval(minha.desenhar, 1000); return el;
}
async function flutuar() {
  const minha = lig, el = minha && (minha.video ? $('#video-dela') : cartaoVoz(minha));
  if (!el || !document.pictureInPictureEnabled || document.pictureInPictureElement) return false;
  try {
    if (!el.dataset.pip) { el.dataset.pip = 1; el.addEventListener('leavepictureinpicture', () => { if (lig === minha && !document.hidden) painel.classList.remove('mini'); }); }
    await el.requestPictureInPicture(); if (lig !== minha) document.exitPictureInPicture().catch(() => {}); return true;
  } catch (e) { console.warn('flutuar', e); return false; }
}
function prepararFlutuar(minha) { // alguns celulares já abrem a janela sozinhos ao trocar de aplicativo
  const el = minha.video ? $('#video-dela') : cartaoVoz(minha); if (el) el.autoPictureInPicture = true;
  for (const [acao, fn] of [['enterpictureinpicture', flutuar], ['hangup', () => ACOES.desligar()]]) try { navigator.mediaSession?.setActionHandler(acao, fn); } catch { /* sem suporte */ }
}
const dizer = t => { const e = $('#lig-estado'); if (e) e.textContent = t; };
function toque(ligado, recebendo) { // toca enquanto chama
  clearInterval(toque.t); toque.ctx?.close().catch(() => {}); toque.ctx = null; navigator.vibrate?.(0); if (!ligado) return;
  try { toque.ctx = new AudioContext(); } catch { /* sem som */ }
  const bip = () => {
    if (recebendo) navigator.vibrate?.([500, 250, 500]); const c = toque.ctx; if (!c || c.state !== 'running') return;
    for (const [q, f] of (recebendo ? [[0, 660], [.25, 880], [.5, 660]] : [[0, 425]])) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = recebendo ? .15 : .05; o.connect(g).connect(c.destination); o.start(c.currentTime + q); o.stop(c.currentTime + q + (recebendo ? .2 : .9)); }
  };
  bip(); toque.t = setInterval(bip, recebendo ? 2000 : 4000);
}
async function minhaMidia(video) {
  const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
  if (video) try { return await navigator.mediaDevices.getUserMedia({ audio, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } } }); } catch (e) { console.warn('câmera', e); avisar('Sem a câmera: a chamada vai só com voz.'); }
  return navigator.mediaDevices.getUserMedia({ audio });
}
async function prepararLig(minha) {
  descartarAudio(); tocador.pause();
  const fluxo = await minhaMidia(minha.video); if (lig !== minha) { fluxo.getTracks().forEach(t => t.stop()); throw new Error('cancelada'); }
  minha.fluxo = fluxo; const pc = minha.pc = new RTCPeerConnection({ iceServers: GELO });
  const dela = new MediaStream();
  pc.ontrack = e => { dela.addTrack(e.track); const el = $('#video-dela'); if (el) { el.srcObject = dela; el.play().catch(() => {}); } };
  pc.onconnectionstatechange = () => {
    if (lig !== minha) return; const s = pc.connectionState; clearTimeout(minha.queda);
    if (s === 'connected') { toque(false); if (!minha.desde) { minha.desde = Date.now(); clearTimeout(minha.prazo); minha.relogio = setInterval(() => { if (pc.connectionState === 'connected') dizer(minSeg((Date.now() - minha.desde) / 1000)); }, 1000); telaAcesa(minha); prepararFlutuar(minha); } dizer(minSeg((Date.now() - minha.desde) / 1000)); painel.classList.add('ligada'); }
    else if (s === 'disconnected') { dizer('Reconectando…'); minha.queda = setTimeout(() => encerrar('fim', 'A conexão caiu.'), 20000); }
    else if (s === 'failed') encerrar('fim', minha.desde ? 'A conexão caiu.' : 'As duas redes não conseguiram se conectar. Tentem no Wi-Fi ou usem a ligação comum.');
  };
  return pc;
}
const telaAcesa = async minha => { try { minha.trava = await navigator.wakeLock?.request('screen'); if (lig !== minha) minha.trava?.release(); } catch { /* sem suporte */ } };
function mostrarMeuVideo() { const t = lig.fluxo.getVideoTracks()[0], el = $('#video-meu'); if (el && t) { el.srcObject = lig.fluxo; el.hidden = false; } }
const comRotas = pc => new Promise(ok => { // junta os caminhos de rede para mandar tudo de uma vez
  if (pc.iceGatheringState === 'complete') return ok(); const fim = () => { clearTimeout(t); ok(); }, t = setTimeout(fim, 3500);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') fim(); });
});
async function ligar(video) {
  if (lig) return; if (!NUVEM || !navigator.mediaDevices || !window.RTCPeerConnection) return avisar('Este celular não faz chamadas pelo navegador.');
  const minha = lig = { id: novoId(), com: outraPessoa(), video, liguei: true }; telaLigacao(false); toque(true, false);
  try {
    const recebida = await rpc('chamada_tocando').catch(e => { throw e.status === 404 ? 'As chamadas ainda não foram ligadas no banco.' : e; });
    if (lig !== minha) return; if (recebida) { lig = null; toque(false); return receberLig(recebida); }   // as duas ligaram ao mesmo tempo
    const pc = await prepararLig(minha); mostrarMeuVideo(); minha.fluxo.getTracks().forEach(t => pc.addTrack(t, minha.fluxo));
    await pc.setLocalDescription(await pc.createOffer()); await comRotas(pc); if (lig !== minha) return;
    minha.criando = nuvem('/rest/v1/chamadas', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ id: minha.id, video: !!video, oferta: pc.localDescription.sdp }) });
    await minha.criando; if (lig !== minha) return;
    minha.criada = true; minha.prazo = setTimeout(() => encerrar('perdida', `${NOMES[minha.com]} não atendeu.`), 45000); vigiar(minha);
  } catch (e) { if (lig === minha) { console.warn(e); encerrar('fim', typeof e === 'string' ? e : e.name === 'NotAllowedError' ? 'Permita o microfone para ligar.' : 'Não consegui ligar. Verifique a internet.'); } }
}
async function vigiar(minha) { // espera a resposta e, depois, o fim
  while (lig === minha) {
    try {
      const [c] = await (await nuvem(caminhoLig(minha.id) + '&select=estado,resposta')).json(); if (lig !== minha) return;
      if (!c || ['recusada', 'perdida', 'fim'].includes(c.estado)) return encerrar(null, c?.estado === 'recusada' ? `${NOMES[minha.com]} não pôde atender.` : minha.toca ? 'A chamada terminou antes.' : 'Chamada encerrada.');
      if (minha.liguei && c.resposta && !minha.respondida) {
        minha.respondida = true; clearTimeout(minha.prazo); toque(false); dizer('Conectando…'); minha.prazo = setTimeout(() => encerrar('fim', 'As duas redes não conseguiram se conectar. Tentem no Wi-Fi ou usem a ligação comum.'), 30000);
        await minha.pc.setRemoteDescription({ type: 'answer', sdp: c.resposta });
      }
    } catch (e) { console.warn('chamada', e); }
    await new Promise(r => setTimeout(r, minha.desde ? 2000 : 1000));
  }
}
function receberLig(c) {
  if (lig || !(c.de in NOMES)) return; const minha = lig = { id: c.id, com: c.de, video: c.video, oferta: c.oferta, criada: true, toca: true };
  folha.close(); telaLigacao(true); toque(true, true); minha.prazo = setTimeout(() => encerrar(null, 'Chamada perdida.'), 60000); vigiar(minha);
}
async function atender() {
  const minha = lig; if (!minha?.toca) return; minha.toca = false; clearTimeout(minha.prazo); toque(false); fecharAvisos('chamada'); telaLigacao(false); dizer('Conectando…');
  minha.prazo = setTimeout(() => encerrar('fim', 'As duas redes não conseguiram se conectar. Tentem no Wi-Fi ou usem a ligação comum.'), 35000);
  try {
    const pc = await prepararLig(minha); mostrarMeuVideo();
    await pc.setRemoteDescription({ type: 'offer', sdp: minha.oferta }); minha.fluxo.getTracks().forEach(t => pc.addTrack(t, minha.fluxo));
    await pc.setLocalDescription(await pc.createAnswer()); await comRotas(pc); if (lig !== minha) return;
    if (!(await mudarLig(minha.id, { estado: 'atendida', resposta: pc.localDescription.sdp }, '&estado=eq.tocando')).length) encerrar(null, 'A chamada terminou antes.');
  } catch (e) { if (lig === minha) { console.warn(e); encerrar('fim', e.name === 'NotAllowedError' ? 'Permita o microfone para atender.' : 'Não consegui atender. Verifique a internet.'); } }
}
function encerrar(estado, recado) {
  const minha = lig; if (!minha) return; lig = null; toque(false); clearTimeout(minha.prazo); clearTimeout(minha.queda); clearInterval(minha.relogio);
  minha.pc?.close(); minha.fluxo?.getTracks().forEach(t => t.stop()); minha.trava?.release().catch(() => {}); clearInterval(minha.pinta); if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
  for (const acao of ['enterpictureinpicture', 'hangup']) try { navigator.mediaSession?.setActionHandler(acao, null); } catch { /* sem suporte */ }
  painel.hidden = true; painel.innerHTML = ''; painel.className = ''; painel.style.cssText = ''; sairTelaCheia(); if (history.state?.lig) history.back(); fecharAvisos('chamada'); if (recado) avisar(recado);
  if (estado && (minha.criada || minha.criando)) Promise.resolve(minha.criando).then(() => mudarLig(minha.id, { estado }, '', { keepalive: true })).catch(e => console.warn(e));
}
let vendoLig = false;
async function verLigacao() {
  if (!temLigacao || vendoLig || lig || !NUVEM || !sessao || !eu) return; vendoLig = true;
  try { const c = await rpc('chamada_tocando'); if (c && !lig) receberLig(c); } catch (e) { if (e.status === 404) temLigacao = false; } finally { vendoLig = false; }
}
Object.assign(ACOES, {
  'ligar-voz': () => abrir('Ligar', `<button class="botao" data-acao="ligar-net">Chamada de voz pela internet</button>${itens['tel-' + outraPessoa()]?.dados.tel ? `<a class="botao leve" href="tel:${esc(itens['tel-' + outraPessoa()].dados.tel)}">Ligação comum (${esc(itens['tel-' + outraPessoa()].dados.tel)})</a>` : ''}
    <form data-form="telefone">${campo(`Número de ${NOMES[outraPessoa()]} para ligação comum`, `<input name="tel" type="tel" maxlength="20" placeholder="(35) 99999-9999" value="${esc(itens['tel-' + outraPessoa()]?.dados.tel)}">`)}<p class="erro" role="alert"></p><button class="botao leve">Salvar número</button></form>`),
  'ligar-net': () => { folha.close(); ligar(false); }, 'ligar-video': () => ligar(true), atender: () => { atender(); },
  recusar: () => encerrar('recusada'), desligar: () => encerrar(lig?.liguei && !lig.respondida ? 'perdida' : 'fim'),
  'lig-minimizar': () => { minimizar(); },
  'lig-abrir': () => { painel.classList.remove('mini'); telaCheia(); if (!history.state?.lig) history.pushState({ lig: 1 }, ''); if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); },
  'lig-mudo': b => { const t = lig?.fluxo?.getAudioTracks()[0]; if (!t) return; t.enabled = !t.enabled; b.classList.toggle('off', !t.enabled); b.innerHTML = `${ic(t.enabled ? 'microfone' : 'mudo')}<small>${t.enabled ? 'Microfone' : 'Mudo'}</small>`; b.setAttribute('aria-label', t.enabled ? 'Desligar microfone' : 'Ligar microfone'); },
  'lig-camera': b => { const t = lig?.fluxo?.getVideoTracks()[0]; if (!t) return; t.enabled = !t.enabled; b.classList.toggle('off', !t.enabled); $('#video-meu').hidden = !t.enabled; },
  'lig-virar': async b => {
    const minha = lig, t = minha?.fluxo?.getVideoTracks()[0], envio = minha?.pc?.getSenders().find(s => s.track === t); if (!t || !envio) return; b.disabled = true;
    const lado = minha.tras ? 'user' : 'environment'; t.stop(); minha.fluxo.removeTrack(t);   // o Android só libera uma câmera por vez
    for (const l of [lado, minha.tras ? 'environment' : 'user']) try {
      const n = (await navigator.mediaDevices.getUserMedia({ video: { facingMode: l, width: { ideal: 960 }, height: { ideal: 540 } } })).getVideoTracks()[0];
      if (lig !== minha) return n.stop(); minha.fluxo.addTrack(n); await envio.replaceTrack(n); minha.tras = l === 'environment'; $('#video-meu').classList.toggle('tras', minha.tras); mostrarMeuVideo(); break;
    } catch (e) { console.warn(e); }
    b.disabled = false;
  },
});
ENVIOS.telefone = f => { const tel = f.tel.replace(/[^\d+]/g, ''); if (tel && tel.length < 8) throw 'Confira o número, com DDD.'; salvar('telefone', { tel }, 'tel-' + outraPessoa()); };
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.chegou === 'chamada') verLigacao(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (lig?.desde) flutuar(); } else { verLigacao(); if (lig?.desde) telaAcesa(lig); } });
addEventListener('pagehide', () => { if (lig && !lig.toca) encerrar(lig.liguei && !lig.respondida ? 'perdida' : 'fim'); });
addEventListener('popstate', () => { minimizar(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && lig && !document.pictureInPictureElement) minimizar(); });
// arrastar a chamada para cima ou para baixo minimiza
let puxando = null;
painel.addEventListener('pointerdown', e => { if (lig && !lig.toca && !painel.classList.contains('mini') && !e.target.closest('button') && !puxando) { puxando = { id: e.pointerId, y: e.clientY, d: 0 }; painel.classList.remove('volta'); try { painel.setPointerCapture(e.pointerId); } catch { /* o dedo já saiu */ } } });
painel.addEventListener('pointermove', e => { if (puxando?.id !== e.pointerId) return; const d = puxando.d = e.clientY - puxando.y; painel.style.transform = `translateY(${d}px) scale(${1 - Math.min(.25, Math.abs(d) / 1200)})`; painel.style.opacity = 1 - Math.min(.4, Math.abs(d) / 700); });
const largar = e => { if (puxando?.id !== e.pointerId) return; const longe = Math.abs(puxando.d) > 90 && e.type === 'pointerup'; puxando = null; painel.style.cssText = ''; if (longe) minimizar(); else painel.classList.add('volta'); };
painel.addEventListener('pointerup', largar); painel.addEventListener('pointercancel', largar);
let voltasLig = 0;
setInterval(() => { if (!document.hidden && (naTela() || ++voltasLig % 5 === 0)) verLigacao(); }, 3000);
verLigacao();
