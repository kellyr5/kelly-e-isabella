'use strict';
/* Início: o dia das duas lado a lado, o que falta fazer hoje e atalhos. Carrega antes do álbum, que troca a capa. */
const TUDO = { kelly: true, isabella: true, casal: true, aulas: true, tarefas: true };
const DIA_INI = 7 * 60, DIA_FIM = 23 * 60;
const ocupa = x => !x.nula && x.ini !== undefined && (x.tipo === 'aula' || x.tipo === 'evento');
const ocupadasEm = (l, q) => l.filter(x => ocupa(x) && (x.quem === q || x.quem === 'casal'));
const livresNoDia = l => livres([...ocupadasEm(l, 'kelly'), ...ocupadasEm(l, 'isabella')].map(x => [x.ini, x.fim])).filter(([a, b]) => b - a >= 30);
function fraseLivre(l) {
  const m = agoraMin(), r = livresNoDia(l).map(([a, b]) => [Math.max(a, m), b]).find(([a, b]) => b - a >= 30);
  if (!l.some(ocupa)) return 'Dia sem horários marcados para as duas';
  if (!r) return m >= DIA_FIM - 30 ? 'O dia já acabou' : 'Sem horário livre em comum até o fim do dia';
  if (r[0] === m) return r[1] === DIA_FIM ? 'Livres juntas pelo resto do dia' : `Livres juntas agora, até ${relogio(r[1])}`;
  return r[1] === DIA_FIM ? `Livres juntas a partir de ${relogio(r[0])}` : `Livres juntas das ${relogio(r[0])} às ${relogio(r[1])}`;
}
function faixaDoDia(l) {
  const pos = m => (Math.min(DIA_FIM, Math.max(DIA_INI, m)) - DIA_INI) / (DIA_FIM - DIA_INI) * 100, m = agoraMin(), vao = livresNoDia(l);
  return `<button class="faixa" data-acao="ir-juntas" aria-label="${fraseLivre(l)}. Ver os horários das duas"><b>${fraseLivre(l)}</b><span class="pistas"><span class="nomes"><i>Kelly</i><i>Isabella</i></span><span class="trilho">${vao.map(([a, b]) => `<i class="vao" style="left:${pos(a)}%;width:${pos(b) - pos(a)}%"></i>`).join('')}${['kelly', 'isabella'].map((q, k) => ocupadasEm(l, q).map(x => `<i class="${x.quem}" style="top:${k ? 54 : 6}%;left:${pos(x.ini)}%;width:${Math.max(1.5, pos(x.fim) - pos(x.ini))}%"></i>`).join('')).join('')}${m > DIA_INI && m < DIA_FIM ? `<i class="ja" style="left:${pos(m)}%"></i>` : ''}</span></span><span class="horas">${[7, 11, 15, 19, 23].map(h => `<small>${h}h</small>`).join('')}</span></button>`;
}
const cabIr = (titulo, aba, acao, rotulo, ir = `data-aba="${aba}"`) => `<div class="cab"><h2><button ${ir}>${titulo}${ic('depois')}</button></h2>${acao ? `<button class="mais claro" data-acao="${acao}" aria-label="${rotulo}">${ic('mais')}</button>` : ''}</div>`;
function linhaHoje(x) {
  const h = hoje(), hora = x.ini === undefined ? '' : relogio(x.ini);
  if (x.tipo === 'aula') { const i = itens[x.id], s = semestre(x.quem); if (temAula(s, h) && agoraMin() >= x.ini) return linhaAula(i, h, s, x.quem).replace(NOME_ESTADO.esquecida, 'Marque se você foi'); }
  if (x.tipo === 'tarefa') return `<div class="linha ${x.feito ? 'feito' : ''}"><button class="marca" role="checkbox" aria-checked="${x.feito}" data-acao="tarefa-feita" data-id="${esc(x.id)}" data-dia="${x.dia}"><span class="check">${x.feito ? ic('check') : ''}</span><span class="corpo">${esc(x.titulo)}<small class="${x.atrasada ? 'atraso' : ''}">${x.atrasada ? x.sub : hora || 'Tarefa'}</small></span></button></div>`;
  return `<button class="linha ${x.fim !== undefined && x.fim <= agoraMin() ? 'passou' : ''}" data-acao="${x.acao}" data-id="${esc(x.id)}" data-dia="${x.dia}"><i class="risco ${x.quem in NOMES ? x.quem : 'casal'}"></i><span class="corpo">${esc(x.titulo)}<small>${hora ? `${hora} às ${relogio(x.fim)}` : esc(x.sub)}</small></span></button>`;
}
// Compromisso que se repete aparece uma vez só, para não encher a lista
const proximos = (ini, fim) => { const ja = new Set(); return ocorrencias(ini, fim).filter(o => !o.e.feito && !ja.has(o.id) && ja.add(o.id)); };
// O que ainda falta vem primeiro, na ordem do dia, e o remédio que está na hora abre a lista (depois o dela e a caixa que acabou); o que já foi fica recolhido no fim
function cartaoHoje(meu, contas, am1) {
  const dela = dosesAtrasadas(outraDe(eu)), caixa = caixaHoje(), m = agoraMin(), nota = x => x.atrasada ? -2 : x.ini ?? -1, l = [
    ...meu.map(x => ({ em: nota(x), foi: x.tipo === 'tarefa' ? x.feito : x.tipo === 'aula' ? x.fim <= m && x.estado !== 'esquecida' : x.feito || x.fim <= m, html: linhaHoje(x) })),
    ...dosesDo(eu, hoje()).filter(x => !x.antes && !x.feito && x.falta >= 0).map(x => ({ em: x.falta >= 30 ? -3 : -2.9, html: linhaDoseHoje(x) })),
    ...(dela.length ? [{ em: -2.8, html: avisoDela(dela) }] : []), ...(caixa.urgente ? [{ em: -2.5, html: caixa.urgente }] : []),
  ].sort((a, b) => a.em - b.em), falta = l.filter(x => !x.foi), foi = l.filter(x => x.foi);
  const extra = contas;
  return `<section class="cartao" id="hoje">${cabIr('Hoje', 'agenda', '', '', 'data-acao="ir-hoje"')}${falta.map(x => x.html).join('')}${extra}${falta.length || extra ? '' : `<p class="vazio">${foi.length ? 'Tudo feito por hoje.' : 'Nada marcado para hoje.'}</p>`}
      ${foi.length ? `<button class="ja-foi" data-acao="ja-foi" aria-expanded="${!!v.jaFoi}">Já foi hoje (${foi.length})${ic('depois')}</button>${v.jaFoi ? foi.map(x => x.html).join('') : ''}` : ''}
      ${am1.length ? `<p class="amanha">Amanhã: ${esc(am1[0].titulo)}${am1[0].ini === undefined ? '' : ` às ${relogio(am1[0].ini)}`}${am1.length > 1 ? ` e mais ${am1.length - 1}` : ''}</p>` : ''}</section>`;
}
function faixaJuntas() {
  const d = desde(); if (!d) return `<button class="ha" data-acao="namoro"><span>Desde quando vocês estão juntas?</span>${ic('depois')}</button>`;
  const t = tempoJuntas(d); return `<button class="ha" data-aba="cantinho"><span>${t.m && !t.dias ? 'Hoje faz' : 'Juntas há'} <b>${t.total ? fraseTempo(t).replace(/(\d) /g, '$1&nbsp;') : '1&nbsp;dia'}</b></span>${ic('depois')}</button>`;
}
// De quinta a domingo, se as duas não marcaram nada até domingo
function convite() {
  const h = hoje(), s = data(h).getDay(); if (s > 0 && s < 4) return '';
  return ocorrencias(h, somaDias(h, (7 - s) % 7)).some(o => o.e.quem === 'casal') ? '' : `<button class="linha porta" data-acao="ideia"><span class="corpo">Fim de semana sem planos?<small>Sortear uma ideia para vocês</small></span>${ic('depois')}</button>`;
}
TELAS.inicio = () => {
  const h = hoje(), am = somaDias(h, 1), dois = agendaDe(h, am, TUDO), l = dois.get(h), meu = l.filter(x => x.quem === eu || x.quem === 'casal'), am1 = dois.get(am).filter(x => x.quem === eu || x.quem === 'casal'), hr = new Date().getHours();
  const contas = [...atrasadas(), ...[mesAgora(), mesMais(mesAgora(), 1)].flatMap(boletosDoMes)].filter(x => !x.pago && x.vence <= somaDias(h, 5) && (x.b.quem === eu || x.b.quem === 'casal'));
  const foto = itens.capa?.dados?.foto, prox = proximos(am, somaDias(h, 180)).slice(0, 3), festa = comemorativas(h, somaDias(h, 120))[0], emDias = difDias(h, festa.d);
  const falta = compras().filter(i => !i.dados.comprado).sort((a, b) => a.dados.criado - b.dados.criado), grupos = porCategoria(falta).sort((a, b) => b[1].length - a[1].length), doMes = boletosDoMes(mesAgora()), dev = acertoDoMes(mesAgora()), devAntes = acertosAbertos(mesAgora()), temConta = doMes.length || dev || devAntes.length;
  return `<button class="capa" data-acao="foto" aria-label="Trocar a foto de vocês">${foto ? `<img src="${esc(foto)}" alt="">` : '<span class="mono">K &amp; I<small>Toque para colocar uma foto de vocês</small></span>'}
      <span class="leg"><span>${maiuscula(fmt(h, { weekday: 'long', day: 'numeric', month: 'long' }))}</span><b>${hr < 5 || hr >= 18 ? 'Boa noite' : hr < 12 ? 'Bom dia' : 'Boa tarde'}, ${NOMES[eu]}</b></span></button>${faixaJuntas()}${faixaDoDia(l)}
    <div class="atalhos">${[['novo-evento', 'agenda', 'Compro&shy;misso'], ['nova-tarefa', 'check', 'Tarefa'], ['novo-gasto', 'financas', 'Gasto'], ['ir-mercado', 'mercado', 'Mercado']].map(([a, i, n]) => `<button data-acao="${a}"><span>${ic(i)}</span>${n}</button>`).join('')}</div>
    ${cartaoHoje(meu, contas.map(x => `<button class="linha" data-acao="conta-ver" data-id="${esc(x.id)}" data-dia="${x.vence}"><i class="risco conta"></i><span class="corpo">${esc(x.b.nome)}<small class="${x.vence < h ? 'atraso' : ''}">${x.vence < h ? 'Venceu' : x.vence === h ? 'Vence hoje' : 'Vence'}${x.vence === h ? '' : ` em ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}`}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join(''), am1.filter(x => x.tipo !== 'evento'))}
    <section class="cartao">${cabIr('Próximos dias', 'agenda')}${prox.map(linhaEvento).join('') || '<p class="vazio">Nenhum compromisso marcado.</p>'}${docsNoInicio()}${convite()}<p class="amanha">Próxima data: ${festa.nome}, ${emDias === 0 ? 'hoje' : emDias === 1 ? 'amanhã' : `em ${emDias} dias`}</p></section>
    ${cartaoRemedios(caixaHoje().depois)}
    ${falta.length ? `<section class="cartao" id="casa-mercado">${cabIr('Mercado', 'mercado')}<p class="sub">${falta.length} para comprar</p>${categorias().length ? `<div class="desliza" id="desliza" tabindex="0" role="group" aria-label="Categorias do mercado">${grupos.map(([n, l]) => `<div><h3 class="grupo">${esc(n)}<small>${l.length}</small></h3>${l.slice(0, 3).map(linhaCompra).join('')}${l.length > 3 ? `<p class="dica">e mais ${l.length - 3}</p>` : ''}</div>`).join('')}</div>` : falta.slice(0, 4).map(linhaCompra).join('')}</section>` : ''}
    ${temConta ? `<section class="cartao" id="casa-contas">${cabIr(`Contas de ${fmt(h, { month: 'long' })}`, 'financas', '', '', 'data-acao="ir-financas"')}${totais(doMes)}${dev ? `<p class="amanha">${dev > 0 ? 'Isabella' : 'Kelly'} passa ${reais(Math.abs(dev))} para ${dev > 0 ? 'Kelly' : 'Isabella'} no acerto.</p>` : ''}${devAntes.length ? `<p class="amanha">Há acerto pendente de ${devAntes.map(x => fmt(x.m + '-01', { month: 'long' })).join(', ')}.</p>` : ''}</section>` : ''}
    ${falta.length && temConta ? '' : `<section class="cartao portas" id="em-dia">${falta.length ? '' : `<button class="linha porta" data-aba="mercado"><span class="corpo">Mercado<small>Nada para comprar</small></span>${ic('depois')}</button>`}${temConta ? '' : `<button class="linha porta" data-acao="ir-financas"><span class="corpo">Contas de ${fmt(h, { month: 'long' })}<small>Nenhuma conta neste mês</small></span>${ic('depois')}</button>`}</section>`}`;
};
Object.assign(ACOES, {
  'ja-foi': () => { v.jaFoi = !v.jaFoi; desenhar(); },
  'ir-hoje': () => { v.dia = hoje(); v.visao = 'dia'; irPara('agenda'); },
  'ir-juntas': () => { v.aulasDe = 'juntas'; v.aulaVisao = 'dia'; v.dia = hoje(); irPara('aulas'); },
});
