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
// Cada parte abre e fecha com um toque; fechada, mostra o resumo numa linha. O celular lembra o que ficou aberto
const abertos = () => ler('inicio-abertos', ['hoje']);
function dobra(id, titulo, { resumo, forte, corpo, ir = `data-aba="${id}"`, abrir = titulo }) {
  const on = abertos().includes(id), casa = id === 'hoje' ? 'hoje' : `casa-${id}`;
  return `<section class="cartao dobra" id="${casa}"><h2><button id="dobra-${id}" data-acao="dobrar" data-id="${id}" aria-expanded="${on}" aria-controls="corpo-${id}"><span>${titulo}<small class="${forte ? 'atraso' : ''}">${esc(resumo)}</small></span>${ic('depois')}</button></h2><div id="corpo-${id}" class="dobra-corpo" ${on ? '' : 'hidden'}>${corpo}<button class="link" ${ir}>Abrir ${abrir}</button></div></section>`;
}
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
  const urgem = dosesAtrasadas(eu).length + dela.length, quantos = meu.filter((x, k) => !(x.tipo === 'tarefa' ? x.feito : x.tipo === 'aula' ? x.fim <= m && x.estado !== 'esquecida' : x.feito || x.fim <= m)).length;
  const resumo = urgem ? `${urgem === 1 ? 'Um remédio passou' : `${urgem} remédios passaram`} da hora` : quantos ? `${quantos} ${quantos === 1 ? 'coisa' : 'coisas'} para hoje` : extra || falta.length ? 'Veja o que falta' : foi.length ? 'Tudo feito por hoje' : 'Nada marcado';
  return dobra('hoje', 'Hoje', { resumo, forte: !!urgem, ir: 'data-acao="ir-hoje"', abrir: 'a agenda de hoje', corpo: `${falta.map(x => x.html).join('')}${extra}${falta.length || extra ? '' : `<p class="vazio">${foi.length ? 'Tudo feito por hoje.' : 'Nada marcado para hoje.'}</p>`}
      ${foi.length ? `<button class="ja-foi" data-acao="ja-foi" aria-expanded="${!!v.jaFoi}">Já foi hoje (${foi.length})${ic('depois')}</button>${v.jaFoi ? foi.map(x => x.html).join('') : ''}` : ''}
      ${am1.length ? `<p class="amanha">Amanhã: ${esc(am1[0].titulo)}${am1[0].ini === undefined ? '' : ` às ${relogio(am1[0].ini)}`}${am1.length > 1 ? ` e mais ${am1.length - 1}` : ''}</p>` : ''}` });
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
function parteAulas(hj, am) {
  const so = l => l.filter(x => x.tipo === 'aula' && !x.nula), minhas = so(hj).filter(x => x.quem === eu), vem = minhas.find(x => x.fim > agoraMin()), linha = x => `<div class="linha ${x.quem}"><i class="risco ${x.quem}"></i><span class="corpo">${esc(x.titulo)}<small>${relogio(x.ini)} às ${relogio(x.fim)}</small></span>${tag(x.quem)}</div>`;
  const corpo = [['Hoje', so(hj)], ['Amanhã', so(am)]].filter(([, l]) => l.length).map(([n, l]) => `<p class="sub">${n}</p>${l.map(linha).join('')}`).join('');
  return { resumo: vem ? `Próxima: ${vem.titulo}, ${relogio(vem.ini)}` : minhas.length ? 'As suas de hoje já acabaram' : so(am).some(x => x.quem === eu) ? 'Você tem aula amanhã' : 'Você não tem aula hoje', corpo: corpo || '<p class="vazio">Nenhuma aula hoje nem amanhã.</p>' };
}
function parteDocs() {
  const n = lista('documento').length, perto = docsVencendo(30, eu).filter(i => i.dados.vence >= somaDias(hoje(), -30));
  return { resumo: perto.length ? `${perto[0].dados.nome}: ${textoVence(perto[0].dados.vence).toLowerCase()}` : n ? `${n} ${n === 1 ? 'guardado' : 'guardados'}` : 'Nenhum guardado', forte: !!perto.length, corpo: docsNoInicio() || '<p class="vazio">Nada vencendo nos próximos 30 dias.</p>' };
}
TELAS.inicio = () => {
  const h = hoje(), am = somaDias(h, 1), dois = agendaDe(h, am, TUDO), l = dois.get(h), meu = l.filter(x => x.quem === eu || x.quem === 'casal'), am1 = dois.get(am).filter(x => x.quem === eu || x.quem === 'casal'), hr = new Date().getHours();
  const contas = [...atrasadas(), ...[mesAgora(), mesMais(mesAgora(), 1)].flatMap(boletosDoMes)].filter(x => !x.pago && x.vence <= somaDias(h, 5) && (x.b.quem === eu || x.b.quem === 'casal'));
  const foto = itens.capa?.dados?.foto, prox = proximos(am, somaDias(h, 180)).slice(0, 3), festa = comemorativas(h, somaDias(h, 120))[0], emDias = difDias(h, festa.d);
  const falta = compras().filter(i => !i.dados.comprado).sort((a, b) => a.dados.criado - b.dados.criado), grupos = porCategoria(falta).sort((a, b) => b[1].length - a[1].length), doMes = boletosDoMes(mesAgora()), dev = acertoDoMes(mesAgora()), devAntes = acertosAbertos(mesAgora()), temConta = doMes.length || dev || devAntes.length;
  // a foto fica limpa: o texto e os botões vão na faixa logo abaixo dela
  return `${foto ? `<button class="capa so-uma" data-acao="ver-foto" data-n="0" aria-label="Ver a foto inteira"><img class="fundo" src="${esc(foto)}" alt=""><img src="${esc(foto)}" alt="Foto de vocês"></button>` : '<button class="capa" data-acao="foto" aria-label="Colocar uma foto de vocês"><span class="mono">K &amp; I<small>Toque para colocar uma foto de vocês</small></span></button>'}
    <div class="oi"><p><b>${hr < 5 || hr >= 18 ? 'Boa noite' : hr < 12 ? 'Bom dia' : 'Boa tarde'}, ${NOMES[eu]}</b><span>${maiuscula(fmt(h, { weekday: 'long', day: 'numeric', month: 'long' }))}</span></p><button class="ico" data-acao="foto" aria-label="Escolher as fotos do início">${ic('galeria')}</button></div>${faixaJuntas()}${faixaDoDia(l)}
    <div class="atalhos">${[['novo-evento', 'agenda', 'Compro&shy;misso'], ['nova-tarefa', 'check', 'Tarefa'], ['novo-gasto', 'financas', 'Gasto'], ['ir-mercado', 'mercado', 'Mercado']].map(([a, i, n]) => `<button data-acao="${a}"><span>${ic(i)}</span>${n}</button>`).join('')}</div>
    ${cartaoHoje(meu, contas.map(x => `<button class="linha" data-acao="conta-ver" data-id="${esc(x.id)}" data-dia="${x.vence}"><i class="risco conta"></i><span class="corpo">${esc(x.b.nome)}<small class="${x.vence < h ? 'atraso' : ''}">${x.vence < h ? 'Venceu' : x.vence === h ? 'Vence hoje' : 'Vence'}${x.vence === h ? '' : ` em ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}`}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join(''), am1.filter(x => x.tipo !== 'evento'))}
    ${dobra('agenda', 'Próximos dias', { resumo: prox.length ? `${prox[0].e.titulo}, ${difDias(h, prox[0].d) === 1 ? 'amanhã' : fmt(prox[0].d, { day: 'numeric', month: 'short' }).replace('.', '')}` : 'Nenhum compromisso marcado', abrir: 'a agenda', corpo: `${prox.map(linhaEvento).join('') || '<p class="vazio">Nenhum compromisso marcado.</p>'}${convite()}<p class="amanha">Próxima data: ${festa.nome}, ${emDias === 0 ? 'hoje' : emDias === 1 ? 'amanhã' : `em ${emDias} dias`}</p>` })}
    ${dobra('aulas', 'Aulas', parteAulas(l, dois.get(am)))}
    ${dobra('remedios', 'Remédios', parteRemedios(caixaHoje().depois))}
    ${dobra('mercado', 'Mercado', { resumo: falta.length ? `${falta.length} para comprar` : 'Nada para comprar', corpo: !falta.length ? '<p class="vazio">Nada para comprar.</p>' : categorias().length ? `<div class="desliza" id="desliza" tabindex="0" role="group" aria-label="Categorias do mercado">${grupos.map(([n, l]) => `<div><h3 class="grupo">${esc(n)}<small>${l.length}</small></h3>${l.slice(0, 3).map(linhaCompra).join('')}${l.length > 3 ? `<p class="dica">e mais ${l.length - 3}</p>` : ''}</div>`).join('')}</div>` : falta.slice(0, 4).map(linhaCompra).join('') })}
    ${dobra('contas', `Contas de ${fmt(h, { month: 'long' })}`, { resumo: soma(doMes, false) ? `${reais(soma(doMes, false))} em aberto` : doMes.length ? 'Tudo pago' : temConta ? 'Há acerto entre vocês' : 'Nenhuma conta neste mês', ir: 'data-acao="ir-financas"', abrir: 'Finanças', corpo: temConta ? `${totais(doMes)}${dev ? `<p class="amanha">${dev > 0 ? 'Isabella' : 'Kelly'} passa ${reais(Math.abs(dev))} para ${dev > 0 ? 'Kelly' : 'Isabella'} no acerto.</p>` : ''}${devAntes.length ? `<p class="amanha">Há acerto pendente de ${devAntes.map(x => fmt(x.m + '-01', { month: 'long' })).join(', ')}.</p>` : ''}` : '<p class="vazio">Nenhuma conta neste mês.</p>' })}
    ${dobra('documentos', 'Documentos', parteDocs())}
    <section class="cartao portas" id="casa-mais">${[['chat', 'Chat', 'Conversas e ligações'], ['mapa', 'Mapa', 'Onde cada uma está'], ['cantinho', 'Cantinho', 'Desejos, ideias e datas de vocês']].map(([a, n, t]) => `<button class="linha porta" data-aba="${a}"><span class="corpo">${n}<small>${t}</small></span>${ic('depois')}</button>`).join('')}</section>`;
};
Object.assign(ACOES, {
  dobrar: b => {
    const id = b.dataset.id, l = abertos(), abriu = !l.includes(id); gravar('inicio-abertos', abriu ? [...l, id] : l.filter(x => x !== id)); desenhar();
    if (abriu && !matchMedia('(prefers-reduced-motion:reduce)').matches) $(`#corpo-${id}`).animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' });
  },
  'ja-foi': () => { v.jaFoi = !v.jaFoi; desenhar(); },
  'ir-hoje': () => { v.dia = hoje(); v.visao = 'dia'; irPara('agenda'); },
  'ir-juntas': () => { v.aulasDe = 'juntas'; v.aulaVisao = 'dia'; v.dia = hoje(); irPara('aulas'); },
});
