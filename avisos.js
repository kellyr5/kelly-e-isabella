'use strict';
/* Mantém as notificações vivas neste celular, lembra de ligar e mostra em que ponto um aviso para. Usa o extras.js. */
let ultimoRegistro = 0, avisosConferidos = false, esperandoTeste = null;
async function registrarAqui(novo) { // garante o registro no celular e na nuvem; pode repetir à vontade
  const reg = await navigator.serviceWorker.ready, { chave } = await (await fetch(`${FUNCAO}/chave`)).json(), bytes = Uint8Array.from(atob(chave.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let s = await reg.pushManager.getSubscription(); const k = s?.options?.applicationServerKey, igual = !k || String(new Uint8Array(k)) === String(bytes);
  if (s && (novo || !igual)) { await s.unsubscribe(); s = null; }
  s = (s || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })).toJSON();
  await rpc('avisos_ligar', { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth }); ultimoRegistro = Date.now(); avisosAqui = true;
}
async function manterAvisos() { // o Android pode trocar o registro sozinho; ao abrir o app, ele volta para a nuvem
  if (!NUVEM || !sessao || !eu || document.hidden || !podeAvisar()) return;
  if (Notification.permission === 'granted' && !ler('avisos-off', false) && Date.now() - ultimoRegistro > 6 * 36e5) { ultimoRegistro = Date.now() - 6 * 36e5 + 6e4; try { await registrarAqui(); } catch (e) { console.warn('avisos', e); await verAvisos(); } }
  else if (!avisosConferidos) await verAvisos();
  if (!avisosConferidos) { avisosConferidos = true; if (v.aba === 'inicio' && !folha.open && !avisosAqui) desenhar(); }
}
setInterval(manterAvisos, 10000); addEventListener('load', () => setTimeout(manterAvisos, 1500)); document.addEventListener('visibilitychange', manterAvisos);

const comoLiberar = () => ehIphone ? 'Abra os Ajustes do iPhone, entre em Notificações, toque em Kelly e Isabella e permita.' : 'Segure o ícone do app, toque em Informações do app, depois em Notificações, e permita. Se não houver essa opção, faça o mesmo no Chrome.';
const lembrarCopia = () => { // uma vez por mês, e só quando já há o que guardar
  const u = ultimaCopia(), usados = Object.values(itens).filter(i => !i.apagado).length; if (!NUVEM || usados < 10 || ler('copia-depois', '') > hoje() || (u && somaDias(u, 30) > hoje())) return '';
  return `<section class="cartao lembrete" id="lembra-copia"><h2>Guardem uma cópia de tudo</h2><p class="dica">${u ? `A última foi em ${fmt(u, { day: 'numeric', month: 'long' })}.` : 'Nenhuma foi feita ainda.'} Se algo acontecer com a nuvem, nada se perde.</p><div class="dupla"><button class="botao" data-acao="ir-copia">Fazer agora</button><button class="botao leve" data-acao="copia-depois">Agora não</button></div></section>`;
};
const inicioSemAviso = TELAS.inicio;
TELAS.inicio = () => (avisosConferidos && podeAvisar() && !avisosAqui && ler('avisos-depois', '') <= hoje() ? `<section class="cartao lembrete" id="sem-avisos"><h2>Este celular não recebe avisos</h2><p class="dica">${Notification.permission === 'denied' ? `As notificações estão bloqueadas. ${comoLiberar()}` : 'Ligue para saber quando chegar mensagem, chamada ou compromisso.'}</p><div class="dupla">${Notification.permission === 'denied' ? '' : '<button class="botao" data-acao="avisos-on">Ligar</button>'}<button class="botao leve" data-acao="avisos-depois">Agora não</button></div></section>` : lembrarCopia()) + inicioSemAviso();

/* ---------- teste que mostra onde para ---------- */
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.chegou === 'teste') esperandoTeste?.(true); });
async function testarAvisos() {
  const passos = ['Permissão do celular', 'Registro na nuvem', 'Envio', 'Chegada neste celular'];
  abrir('Teste das notificações', `<ol class="passos">${passos.map(p => `<li><i></i><span>${p}</span></li>`).join('')}</ol><p class="dica" id="fim-teste" role="status">Testando…</p>`);
  const l = [...folha.querySelectorAll('.passos li')], fim = $('#fim-teste'), marca = (k, bom) => { l[k].className = bom ? 'bom' : 'ruim'; l[k].firstChild.innerHTML = ic(bom ? 'check' : 'fechar'); l[k].firstChild.setAttribute('aria-label', bom ? 'certo' : 'falhou'); if (l[k + 1] && bom) l[k + 1].className = 'agora'; };
  l[0].className = 'agora'; const parou = (k, t) => { marca(k, false); fim.innerHTML = `${esc(t)}<button class="botao" data-acao="avisos-teste">Testar de novo</button>`; };
  if (!podeAvisar()) return parou(0, ehIphone ? 'No iPhone, instale o app na Tela de Início e abra pelo ícone.' : 'Este navegador não aceita notificações. Abra o app pelo Chrome.');
  if (Notification.permission === 'default') await Notification.requestPermission(); if (Notification.permission !== 'granted') return parou(0, `As notificações estão bloqueadas. ${comoLiberar()}`); marca(0, true);
  try { await registrarAqui(); gravar('avisos-off', false); } catch (e) { console.warn('registro', e); return parou(1, e.status ? 'A nuvem não aceitou o registro. Saia da conta, entre de novo e repita.' : 'O celular não conseguiu se registrar. Verifique a internet e tente de novo.'); } marca(1, true);
  const chegada = new Promise(ok => { esperandoTeste = ok; }); let id = null, erro = '';
  try { id = await rpc('avisos_conferir'); } catch (e) { if (e.status !== 404) return parou(2, 'Não consegui pedir o teste. Verifique a internet.'); await rpc('avisos_teste').catch(() => { erro = 'Não consegui pedir o teste.'; }); }   // sem o nuvem/15, só dá para ver se chegou
  if (erro) return parou(2, erro);
  if (id !== null) {
    let r = null; for (let k = 0; k < 20 && !r && l[2].isConnected; k++) { await new Promise(ok => setTimeout(ok, 1000)); r = await rpc('avisos_resposta', { id }).catch(() => null); if (await Promise.race([chegada, null])) r = { enviados: ['ok'] }; }
    if (!r) return parou(2, 'O banco não mandou o aviso. Me conte que parou em "Envio, sem resposta".');
    if (!r.enviados?.includes('ok')) { if (r.enviados?.some(x => x === 401 || x === 403)) await registrarAqui(true).catch(() => {}); return parou(2, `O aviso não saiu da nuvem (${r.enviados ? r.enviados.join(', ') || 'sem celular' : r.status || r.erro || 'sem resposta'}). Toque em testar de novo; se repetir, mande um print desta tela.`); }
  }
  marca(2, true); if (!await Promise.race([chegada, new Promise(ok => setTimeout(ok, 25000, false))])) return parou(3, ehIphone ? 'O aviso saiu, mas o iPhone não entregou. Confira se o modo Foco está desligado.' : 'O aviso saiu, mas o celular não entregou. Segure o ícone do app, abra Informações do app, Bateria, e escolha Sem restrições. Faça o mesmo no Chrome. Confira também se o Não perturbe e a economia de bateria estão desligados.');
  marca(3, true); fim.innerHTML = `Tudo certo: o aviso chegou. Se ele não apareceu no alto da tela, o celular está escondendo. ${esc(comoLiberar())}`;
}
const desligarSemMarca = desligarAvisos;
Object.assign(ACOES, {
  'avisos-on': async b => {
    b.disabled = true;
    try {
      if (await Notification.requestPermission() !== 'granted') { avisar(`As notificações estão bloqueadas. ${comoLiberar()}`); return; }
      await registrarAqui(true); gravar('avisos-off', false); avisar('Notificações ligadas.', { rotulo: 'Testar', fazer: testarAvisos }); if (folha.open) ajustes(); else desenhar();
    } catch (e) { console.warn(e); avisar('Não consegui ligar as notificações. Verifique a internet e tente de novo.'); } finally { b.disabled = false; }
  },
  'avisos-off': async () => { gravar('avisos-off', true); gravar('avisos-depois', '9999'); await desligarSemMarca(); if (folha.open) ajustes(); },
  'avisos-teste': () => { testarAvisos(); }, 'ir-copia': () => ajustes('copia'), 'copia-depois': () => { gravar('copia-depois', somaDias(hoje(), 7)); desenhar(); },
  'avisos-depois': () => { gravar('avisos-depois', somaDias(hoje(), 14)); desenhar(); },
});
