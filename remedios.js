'use strict';
/* Remédios: cada uma marca os seus e a outra acompanha. Os avisos saem do banco (nuvem/16).
   'remedio' é o cadastro; 'doses' é um item por remédio e mês, com feitos['dia|hora'] = quando marcou. */
Object.assign(DESENHOS, { remedios: '<rect x="2.500" y="8" width="19" height="8" rx="4" transform="rotate(-45 12 12)"/><path d="M9.200 9.200l5.600 5.600"/>' });
ABAS.remedios = 'Remédios'; ORDEM.splice(ORDEM.indexOf('aulas') + 1, 0, 'remedios');
const LETRAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], outraDe = q => q === 'kelly' ? 'isabella' : 'kelly', deQuemRem = () => v.remDe || eu;
const idDoses = (id, d) => `rm-${id}-${d.slice(0, 7)}`;
const feitosDe = (id, d) => { const i = itens[idDoses(id, d)]; return i && !i.apagado && i.dados.feitos || {}; };
const remediosDe = q => lista('remedio').filter(i => i.dados.quem === q && (q === eu || !i.dados.privado));
const tomaEm = (r, d) => d >= r.inicio && (!r.fim || d <= r.fim) && (!r.dias?.length || r.dias.includes(data(d).getDay()));
const minDe = h => +h.slice(0, 2) * 60 + +h.slice(3, 5);
function dosesDo(q, d) { // antes da última mudança de horário, só vale o que foi marcado
  const l = [];
  for (const i of remediosDe(q)) {
    const r = i.dados, f = feitosDe(i.id, d), horas = new Set(tomaEm(r, d) && !(d < hoje() && d < (r.mudou || '')) ? r.horas : []);
    for (const k of Object.keys(f)) if (k.startsWith(d + '|')) horas.add(k.slice(11));
    for (const hora of horas) { // horário que já tinha passado quando o remédio foi cadastrado não conta como esquecido
      const feito = f[`${d}|${hora}`] || '', antes = !feito && `${d}|${hora}` < (r.criado || ''); if (antes && q !== eu) continue;
      l.push({ i, r, d, hora, feito, antes, falta: antes ? -1 : d < hoje() ? 9999 : d > hoje() ? -9999 : agoraMin() - minDe(hora) });
    }
  }
  return l.sort((a, b) => a.hora.localeCompare(b.hora) || a.r.nome.localeCompare(b.r.nome));
}
// Meia-noite não apaga o remédio da noite: até as 6 da manhã, o de ontem (das 18:00 em diante) que ninguém marcou continua pedindo
const dosesDaNoite = q => agoraMin() >= 360 ? [] : dosesDo(q, somaDias(hoje(), -1)).filter(x => !x.feito && !x.antes && x.hora >= '18:00').map(x => ({ ...x, ontem: true, falta: agoraMin() + 1440 - minDe(x.hora) }));
const quandoTomou = x => x.feito.slice(0, 10) === x.d ? `Tomado às ${x.feito.slice(11, 16)}` : `Tomado, marcado em ${fmt(x.feito.slice(0, 10), { day: '2-digit', month: '2-digit' })} às ${x.feito.slice(11, 16)}`;
function linhaDose(x) {
  const meu = x.r.quem === eu, atrasou = !x.feito && x.falta >= 30, passado = x.d < hoje() && !x.ontem;
  const sub = x.feito ? quandoTomou(x) : passado ? 'Não foi marcado' : atrasou ? (meu ? 'Passou da hora' : 'Ainda não marcou') : x.falta >= 0 ? 'Está na hora' : '';
  const miolo = `<span class="hora-dose">${esc(x.hora)}</span><span class="corpo">${esc(x.r.nome)}<small>${[x.ontem && 'De ontem', esc(x.r.dose), sub && `<span class="${atrasou ? 'atraso' : ''}">${x.r.dose || x.ontem ? sub[0].toLowerCase() + sub.slice(1) : sub}</span>`].filter(Boolean).join(', ')}</small></span>`;
  return meu && x.d <= hoje() ? `<div class="linha dose ${x.feito ? 'feito' : ''}"><button class="marca" role="checkbox" aria-checked="${!!x.feito}" data-acao="tomei" data-id="${esc(x.i.id)}" data-dia="${x.d}" data-hora="${esc(x.hora)}"><span class="check">${x.feito ? ic('check') : ''}</span>${miolo}</button></div>`
    : `<div class="linha dose ${x.feito ? 'feito' : ''}">${miolo}${!meu && x.feito ? `<span class="tomou" role="img" aria-label="tomado">${ic('check')}</span>` : ''}</div>`;   // o da outra não tem círculo: é só para ver
}
const diasDoRem = r => !r.dias?.length || r.dias.length === 7 ? 'todo dia' : r.dias.map(n => LETRAS[n]).join(', ');
const prazoDoRem = r => !r.fim ? '' : r.fim < hoje() ? `terminou em ${fmt(r.fim, { day: '2-digit', month: '2-digit' })}` : `até ${fmt(r.fim, { day: '2-digit', month: '2-digit' })}`;
function linhaRemedio(i) {
  const r = i.dados, sub = [r.horas.join(', '), diasDoRem(r), prazoDoRem(r), r.privado && 'só você vê'].filter(Boolean).join(' · '), corpo = `<span class="corpo">${esc(r.nome)}<small>${esc(sub)}</small>${textoCaixa(i)}</span>`;
  return r.quem === eu ? `<button class="linha porta" data-acao="remedio" data-id="${esc(i.id)}">${corpo}${ic('depois')}</button>` : `<div class="linha">${corpo}</div>`;
}
TELAS.remedios = () => {
  const q = deQuemRem(), meu = q === eu, h = hoje(), d = v.remDia || h, l = dosesDo(q, d), noite = d === h ? dosesDaNoite(q) : [], cobra = d === h ? [...noite, ...l] : d === somaDias(h, -1) ? dosesDaNoite(q) : [], ok = l.filter(x => x.feito).length, valem = l.filter(x => !x.antes).length, rs = remediosDe(q).sort((a, b) => a.dados.nome.localeCompare(b.dados.nome)), vale = rs.filter(i => !i.dados.fim || i.dados.fim >= h), fim = rs.filter(i => i.dados.fim && i.dados.fim < h);
  const nomeDia = d === h ? 'Hoje' : d === somaDias(h, -1) ? 'Ontem' : d === somaDias(h, 1) ? 'Amanhã' : maiuscula(fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, ''));
  return `<div class="seg-abas" role="group" aria-label="De quem">${[eu, outraDe(eu)].map(k => `<button data-acao="rem-de" data-q="${k}" aria-pressed="${k === q}">${k === eu ? 'Meus' : NOMES[k]}</button>`).join('')}</div>
    ${cartaoCaixa(q)}<section class="cartao" id="doses"><div class="nav"><button data-acao="rem-dia" data-n="-1" aria-label="Dia anterior">${ic('antes')}</button><b>${nomeDia}</b><button data-acao="rem-dia" data-n="1" aria-label="Próximo dia">${ic('depois')}</button></div>
      ${valem && d <= h ? `<p class="sub">${ok === valem ? 'Tudo tomado' : `${ok} de ${valem} ${valem === 1 ? 'tomado' : 'tomados'}`}</p>` : ''}${[...noite, ...l].map(linhaDose).join('') || `<p class="vazio">${vale.length ? 'Nenhum remédio neste dia.' : meu ? 'Coloque um remédio e o app avisa na hora de tomar.' : `${NOMES[q]} ainda não colocou nenhum remédio.`}</p>`}
      ${!meu && (l.length || noite.length) ? cobra.length ? pedirLembrete(q, cobra) : `<p class="dica">Só ${NOMES[q]} marca aqui.</p>` : ''}${meu && !rs.length ? '<button class="botao" data-acao="novo-remedio">Colocar um remédio</button>' : ''}</section>
    ${rs.length ? `<section class="cartao">${cab('remedios', meu ? 'Meus remédios' : `Remédios de ${NOMES[q]}`, meu ? 'novo-remedio' : '', 'Novo remédio')}${vale.map(linhaRemedio).join('')}${fim.length ? `<p class="sub">Terminados</p>${fim.map(linhaRemedio).join('')}` : ''}${meu ? '<p class="dica fim">O aviso pode atrasar alguns minutos. Para remédio de horário rígido, use também o despertador do celular.</p>' : ''}</section>` : ''}`;
};
// Passou da hora e a outra não marcou: o botão. Antes disso, a tela diz quando ele aparece
function pedirLembrete(q, l) {
  const n = NOMES[q], prox = l.find(x => !x.feito && x.falta < 0);
  if (l.some(x => !x.feito && x.falta >= 0)) return `<button class="botao" data-acao="lembrar-remedio">Lembrar ${n}</button>`;
  return `<p class="dica">${prox ? `Se ${n} não marcar o das ${esc(prox.hora)}, o botão para lembrar aparece aqui.` : `${n} já tomou todos de hoje.`}</p>`;
}
// No início, os remédios do mesmo horário ficam numa linha só, e o toque marca todos eles
const porHora = l => [...l.reduce((m, x) => m.set(x.d + x.hora, [...m.get(x.d + x.hora) || [], x]), new Map()).values()];
function linhaHora(g, meu, lembrar) {
  const [x] = g, passou = x.falta >= 30, estado = passou ? (meu ? 'passou da hora' : 'sem marcar') : x.falta >= 0 ? 'está na hora' : '';
  const miolo = `<span class="hora-dose">${esc(x.hora)}</span><span class="corpo"><span class="nomes">${g.map(y => esc(y.r.nome)).join(', ')}</span><small>${[x.ontem && 'de ontem', g.length > 1 ? `${g.length} remédios` : esc(x.r.dose), estado && `<span class="${passou ? 'atraso' : ''}">${estado}</span>`].filter(Boolean).join(', ')}</small></span>`;
  return `<div class="linha dose">${meu ? `<button class="marca" role="checkbox" aria-checked="false" data-acao="${g.length > 1 ? 'tomei-hora' : 'tomei'}" data-id="${esc(x.i.id)}" data-dia="${x.d}" data-hora="${esc(x.hora)}"><span class="check"></span>${miolo}</button>` : miolo}${lembrar ? '<button class="botao leve lembra" data-acao="lembrar-remedio">Lembrar</button>' : ''}</div>`;
}
// Cada lado tem a sua altura: sem isto, o menor ficaria com um vazio embaixo
function alturaLados() { const p = $('#rem-lados'), l = p?.children[v.remLado || 0]; if (l?.offsetHeight) p.style.height = `${l.offsetHeight}px`; }
addEventListener('resize', alturaLados);
// Na tela inicial, antes do Mercado: os meus e os da outra lado a lado, trocando com o dedo ou pelos nomes
function parteRemedios(depois) {
  const lados = [eu, outraDe(eu)], h = hoje(), vale = q => remediosDe(q).some(i => !i.dados.fim || i.dados.fim >= h);
  const lado = q => {
    const meu = q === eu, l = [...dosesDaNoite(q), ...dosesDo(q, h).filter(x => !x.antes)], falta = porHora(l.filter(x => !x.feito)), foi = l.filter(x => x.feito);
    const agora = falta.filter(g => g[0].falta >= 0), mostra = agora.length ? agora.slice(0, 3) : falta.slice(0, 1), horas = l => l.map(g => esc(g[0].hora)).join(', ').replace(/, (?=[^,]*$)/, ' e '), mais = horas(agora.slice(3)), seguem = horas(falta.slice(agora.length || 1));
    const vezes = Object.entries(foi.reduce((o, x) => ((o[x.feito.slice(11, 16)] ||= []).push(esc(x.r.nome)), o), {})).map(([k, n]) => `${n.join(', ')} às ${k}`).join(' · ');
    return `<div role="group" aria-label="${meu ? 'Meus remédios' : `Remédios de ${NOMES[q]}`}">${mostra.map((g, k) => linhaHora(g, meu, !meu && !k && g[0].falta >= 0)).join('')}
      ${mais || seguem ? `<p class="dica">${[mais && `Também passou: ${mais}`, seguem && `Depois: ${seguem}`].filter(Boolean).join('. ')}</p>` : ''}
      ${foi.length ? `<div class="linha ja-tomou"><span class="tomou" aria-hidden="true">${ic('check')}</span><span class="corpo"><small><b>${falta.length ? `${foi.length} de ${l.length}` : 'Tudo tomado'}</b> ${vezes}</small></span></div>` : ''}
      ${l.length ? '' : `<p class="vazio">${vale(q) ? 'Nenhum remédio para hoje.' : meu ? 'Você ainda não colocou remédios.' : `${NOMES[q]} ainda não colocou remédios.`}</p>`}${meu ? depois : ''}</div>`;
  };
  const conta = q => { const l = dosesDo(q, h).filter(x => !x.antes); return l.length ? `${l.filter(x => x.feito).length} de ${l.length}` : ''; }, a = conta(eu), b = conta(lados[1]), [na, nb] = lados.map(q => dosesDaNoite(q).length), atraso = lados.some(q => dosesAtrasadas(q).length);
  return { forte: atraso, resumo: na || nb ? `Falta o de ontem: ${[na && 'você', nb && NOMES[lados[1]]].filter(Boolean).join(' e ')}` : a || b ? [a && `Você tomou ${a}`, b && `${NOMES[lados[1]]}, ${b}`].filter(Boolean).join('. ') : lados.some(vale) ? 'Nenhum para hoje' : 'Nenhum cadastrado',
    corpo: `<div class="seg-abas" role="group" aria-label="De quem">${lados.map((q, k) => `<button data-acao="rem-lado" data-n="${k}" aria-pressed="${k === (v.remLado || 0)}">${k ? NOMES[q] : 'Meus'}</button>`).join('')}</div><div class="paginas" id="rem-lados">${lados.map(lado).join('')}</div>` };
}
document.addEventListener('scroll', e => { // o nome aceso acompanha o dedo
  if (e.target.id !== 'rem-lados' || !e.target.clientWidth) return; const k = Math.round(e.target.scrollLeft / e.target.clientWidth); if (k === (v.remLado || 0)) return;
  v.remLado = k; e.target.parentElement.querySelectorAll('[data-acao=rem-lado]').forEach((b, n) => b.setAttribute('aria-pressed', n === k)); alturaLados();
}, true);
// Na tela inicial, dentro de "Hoje": só o que está na hora, o meu e, se passou meia hora, o que a outra não marcou
const dosesAtrasadas = q => [...dosesDaNoite(q), ...dosesDo(q, hoje())].filter(x => !x.feito && x.falta >= 30);
function linhaDoseHoje(x) {
  const passou = !x.feito && x.falta >= 30, sub = x.feito ? quandoTomou(x) : `${esc(x.hora)}${x.ontem ? ' de ontem' : ''}${passou ? ', passou da hora' : x.falta >= 0 ? ', está na hora' : ''}`;
  return `<div class="linha dose ${x.feito ? 'feito' : ''}"><button class="marca" role="checkbox" aria-checked="${!!x.feito}" data-acao="tomei" data-id="${esc(x.i.id)}" data-dia="${x.d}" data-hora="${esc(x.hora)}"><span class="check">${x.feito ? ic('check') : ''}</span><span class="corpo">${esc(x.r.nome)}${x.r.dose ? `, ${esc(x.r.dose)}` : ''}<small class="${passou ? 'atraso' : ''}">${sub}</small></span></button><button class="ico" data-acao="rem-meus" aria-label="Ver meus remédios">${ic('remedios')}</button></div>`;
}
const avisoDela = l => `<div class="linha dela"><i class="risco ${outraDe(eu)}"></i><button class="corpo" data-acao="rem-outra">${NOMES[outraDe(eu)]} ainda não marcou o remédio<small>${l.map(x => `${esc(x.r.nome)}, ${esc(x.hora)}${x.ontem ? ' de ontem' : ''}`).join(' · ')}</small></button><button class="botao leve" data-acao="lembrar-remedio">Lembrar</button></div>`;
const campoHora = h => `<div class="hora-rem"><input name="hora" type="time" required aria-label="Horário" value="${esc(h)}"><button type="button" class="ico" data-acao="tira-hora" aria-label="Tirar este horário">${ic('fechar')}</button></div>`;
function formRemedio(id) {
  const r = itens[id]?.dados || { horas: ['08:00'], dias: [], inicio: hoje() }, todo = !r.dias?.length;
  abrir(id ? 'Remédio' : 'Novo remédio', `<form data-form="remedio" data-id="${esc(id || '')}">${campo('Nome', `<input name="nome" required maxlength="60" autocomplete="off" value="${esc(r.nome)}">`)}${campo('Quanto tomar (opcional)', `<input name="dose" maxlength="40" autocomplete="off" placeholder="1 comprimido, 10 gotas…" value="${esc(r.dose)}">`)}
    <div class="campo" role="group" aria-label="Horários">Horários<div id="horas-rem">${r.horas.map(campoHora).join('')}</div><button type="button" class="botao leve" data-acao="mais-hora">Outro horário</button></div>
    <div class="campo" role="group" aria-label="Dias da semana">Dias<div class="marcas dias-rem">${LETRAS.map((n, k) => `<label><input type="checkbox" name="dia" value="${k}" ${todo || r.dias.includes(k) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    <div class="dupla">${campo('Começa em', `<input name="inicio" type="date" required value="${esc(r.inicio)}">`)}${campo('Último dia (opcional)', `<input name="fim" type="date" value="${esc(r.fim)}">`)}</div>
    ${camposCaixa(id, r)}
    <label class="opcao"><input type="checkbox" name="mostrar" ${r.mostrar ? 'checked' : ''}><span>Mostrar o nome no aviso<small>Desligado, a tela bloqueada diz só “Hora do seu remédio”.</small></span></label>
    <label class="opcao"><input type="checkbox" name="privado" ${r.privado ? 'checked' : ''}><span>Só eu vejo este remédio<small>${NOMES[outraDe(eu)]} não vê o nome, nem se você tomou.</small></span></label>
    ${rodape(id, `${!r.fim || r.fim >= hoje() ? `<button type="button" class="botao leve" data-acao="parar-remedio" data-id="${esc(id)}">Parei de tomar</button>` : ''}<button type="button" class="botao perigo" data-acao="apagar-remedio" data-id="${esc(id)}">Apagar com o histórico</button>`)}</form>`);
}
const mesesDe = id => lista('doses').filter(i => i.dados.rem === id);
ENVIOS.remedio = (f, id) => {
  const form = $('form[data-form=remedio]', folha), horas = [...new Set([...form.querySelectorAll('[name=hora]')].map(x => x.value).filter(Boolean))].sort(), dias = [...form.querySelectorAll('[name=dia]:checked')].map(x => +x.value), a = itens[id]?.dados;
  if (!horas.length) throw 'Coloque pelo menos um horário.'; if (!dias.length) throw 'Escolha pelo menos um dia da semana.'; if (f.fim && f.fim < f.inicio) throw 'O último dia precisa ser depois do começo.';
  const r = { nome: f.nome.trim(), dose: f.dose.trim(), horas, dias: dias.length === 7 ? [] : dias, inicio: f.inicio, fim: f.fim || '', mostrar: !!f.mostrar, privado: !!f.privado, quem: eu, mudou: a ? a.mudou || '' : hoje(), criado: a ? a.criado || '' : `${hoje()}|${relogio(agoraMin())}` };
  lerCaixa(f, id, r);
  if (a && ['horas', 'dias', 'inicio', 'fim'].some(k => String(a[k] || '') !== String(r[k]))) r.mudou = hoje();
  if (a && !!a.privado !== r.privado) { // nasce de novo com outro número: assim o antigo some do outro celular, em vez de ficar parado lá
    const novo = novoId(), meses = mesesDe(id); for (const m of meses) { salvar('doses', { ...m.dados, rem: novo, privado: r.privado }, `rm-${novo}-${m.id.slice(-7)}`); apagar(m.id); }
    apagar(id); id = novo;
  }
  id = salvar('remedio', r, id); acertarCaixas(); if (!a) avisar(avisosAqui || !NUVEM ? 'Remédio guardado.' : 'Guardado. Ligue as notificações em Ajustes para receber o aviso.');
};
Object.assign(ACOES, {
  'rem-lado': b => { const p = $('#rem-lados'); p.scrollTo({ left: b.dataset.n * p.clientWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); },
  'rem-de': b => { v.remDe = b.dataset.q; v.remDia = ''; desenhar(); }, 'rem-meus': () => { v.remDe = eu; v.remDia = ''; irPara('remedios'); }, 'rem-outra': () => { v.remDe = outraDe(eu); v.remDia = ''; irPara('remedios'); },
  'rem-dia': b => { const d = somaDias(v.remDia || hoje(), +b.dataset.n); v.remDia = d === hoje() ? '' : d; desenhar(); },
  'novo-remedio': () => formRemedio(), remedio: b => formRemedio(b.dataset.id),
  'mais-hora': () => { $('#horas-rem', folha).insertAdjacentHTML('beforeend', campoHora('')); [...folha.querySelectorAll('[name=hora]')].at(-1).focus(); },
  'tira-hora': b => { if (folha.querySelectorAll('.hora-rem').length > 1) b.closest('.hora-rem').remove(); else avisar('O remédio precisa de pelo menos um horário.'); },
  tomei: b => {
    const { id, dia, hora } = b.dataset, r = itens[id]?.dados; if (!r || r.quem !== eu) return; const f = { ...feitosDe(id, dia) }, k = `${dia}|${hora}`;
    if (f[k]) delete f[k]; else f[k] = momento();
    salvar('doses', { quem: eu, rem: id, privado: !!r.privado, feitos: f }, idDoses(id, dia)); if (!dosesDo(eu, dia).some(x => x.hora === hora && !x.feito)) fecharAvisos(`remedio-${hora}`); if (f[k]) avisar(`Marcado às ${f[k].slice(11, 16)}.`, { rotulo: 'Desfazer', fazer: () => { if (feitosDe(id, dia)[k]) ACOES.tomei(b); } });
  },
  'tomei-hora': b => {
    const { dia, hora } = b.dataset, l = dosesDo(eu, dia).filter(x => x.hora === hora && !x.feito && !x.antes), k = `${dia}|${hora}`, em = momento(); if (!l.length) return;
    const por = (x, sim) => { const f = { ...feitosDe(x.i.id, dia) }; if (sim) f[k] = em; else if (f[k] === em) delete f[k]; salvar('doses', { quem: eu, rem: x.i.id, privado: !!x.r.privado, feitos: f }, idDoses(x.i.id, dia)); };
    l.forEach(x => por(x, true)); fecharAvisos(`remedio-${hora}`); avisar(`${l.length} remédios marcados às ${em.slice(11, 16)}.`, { rotulo: 'Desfazer', fazer: () => l.forEach(x => por(x, false)) });
  },
  'parar-remedio': b => { const i = itens[b.dataset.id], h = hoje(); salvar('remedio', { ...i.dados, fim: somaDias(h, -1), inicio: i.dados.inicio < h ? i.dados.inicio : somaDias(h, -1), mudou: h }, i.id); folha.close(); avisar('Pronto. O histórico continua guardado.'); },
  'apagar-remedio': b => { const id = b.dataset.id; if (!confirm('Apagar este remédio e tudo o que foi marcado nele? Não dá para desfazer.')) return; for (const m of mesesDe(id)) apagar(m.id); apagar(id); folha.close(); avisar('Apagado.'); },
  'lembrar-remedio': async b => {
    const n = NOMES[outraDe(eu)]; if (!NUVEM) return avisar('Precisa da nuvem ligada.'); b.disabled = true;
    try { const r = await rpc('remedio_lembrar'); avisar(r?.sem ? `${n} não tem as notificações ligadas em nenhum celular.` : r?.espere ? `Você já lembrou. Dá para lembrar de novo em ${Math.ceil(r.espere / 60)} min.` : `Lembrete enviado para ${n}.`); }
    catch (e) { console.warn(e); avisar(e.status === 404 ? 'Falta rodar o arquivo 16 no Supabase.' : 'Não consegui enviar. Verifique a internet.'); } finally { b.disabled = false; }
  },
});
// O botão "Tomei" do aviso deixa um recado neste celular: vale mesmo se a nuvem não respondeu na hora
let lendoRecados = false;
async function lerRecados() {
  if (lendoRecados || !window.caches || !eu || (NUVEM && !sessao)) return; lendoRecados = true;
  try {
    if (!await caches.has('recados-tomei')) return; const c = await caches.open('recados-tomei'), ks = await c.keys(); if (!ks.length) return;
    await Promise.race([sincronizar(), new Promise(ok => setTimeout(ok, 4000))]);   // o mais comum é a nuvem já ter a marca
    for (const k of ks) {
      const { dia, hora, em } = await (await c.match(k)).json();
      if (dia >= somaDias(hoje(), -2)) for (const x of dosesDo(eu, dia)) if (x.hora === hora && !x.feito && !x.antes) salvar('doses', { quem: eu, rem: x.i.id, privado: !!x.r.privado, feitos: { ...feitosDe(x.i.id, dia), [`${dia}|${hora}`]: em } }, idDoses(x.i.id, dia));
      await c.delete(k);
    }
  } catch (e) { console.warn('recados', e); } finally { lendoRecados = false; }
}
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.tomei) lerRecados(); });
addEventListener('load', () => setTimeout(lerRecados, 300)); document.addEventListener('visibilitychange', () => { if (!document.hidden) lerRecados(); });
// Quem usa o celular é a dona da conta: assim ninguém marca pela outra (o banco também não deixa, nuvem/19)
async function conferirDona(trocou) {
  if (!NUVEM || !sessao || !eu) return; const q = await rpc('meu_quem').catch(() => null); if (!(q in NOMES) || q === eu) return;
  eu = q; gravar('eu', eu); desenhar(); if (!trocou) return;
  if (folha.open) ajustes('aparelho'); avisar(`Este celular está na conta de ${NOMES[q]}.`);
}
addEventListener('load', () => setTimeout(conferirDona, 1200)); document.addEventListener('change', e => { if (e.target.name === 'eu') conferirDona(true); });
const souDaqui = ACOES.sou; ACOES.sou = b => { souDaqui(b); conferirDona(true); };
setInterval(() => { if (!document.hidden && !folha.open && (v.aba === 'remedios' || (v.aba === 'inicio' && lista('remedio').length))) desenhar(); }, 60000);   // "está na hora" aparece sozinho
