'use strict';
/* Início: o dia das duas lado a lado, o que falta fazer hoje e atalhos. Carrega antes do álbum, que troca a capa. */
const TUDO = { kelly: true, isabella: true, casal: true, aulas: true, tarefas: true };
const DIA_INI = 7 * 60, DIA_FIM = 23 * 60;
const ocupa = x => !x.nula && x.ini !== undefined && (x.tipo === 'aula' || x.tipo === 'evento');
const ocupadasEm = (l, q) => l.filter(x => ocupa(x) && (x.quem === q || x.quem === 'casal'));
const livresNoDia = l => livres([...ocupadasEm(l, 'kelly'), ...ocupadasEm(l, 'isabella')].map(x => [x.ini, x.fim])).filter(([a, b]) => b - a >= 30);
function fraseLivre(l) {
  const m = agoraMin(), r = livresNoDia(l).map(([a, b]) => [Math.max(a, m), b]).find(([a, b]) => b - a >= 30);
  if (!l.some(ocupa)) return 'Nada marcado hoje para as duas';
  if (!r) return m >= DIA_FIM - 30 ? 'O dia já acabou' : 'Sem horário livre em comum até o fim do dia';
  if (r[0] === m) return r[1] === DIA_FIM ? 'Livres juntas pelo resto do dia' : `Livres juntas agora, até ${relogio(r[1])}`;
  return r[1] === DIA_FIM ? `Livres juntas a partir de ${relogio(r[0])}` : `Livres juntas das ${relogio(r[0])} às ${relogio(r[1])}`;
}
const tempo = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)}h${n % 60 ? String(n % 60).padStart(2, '0') : ''}`;
const proximoVao = l => { const m = agoraMin(); return livresNoDia(l).map(([a, b]) => [Math.max(a, m), b]).find(([a, b]) => b - a >= 30); };
// O que vai escrito no meio do arco: a hora em destaque e, embaixo, o que ela é
function textoLivre(l) {
  const m = agoraMin(), r = proximoVao(l); if (!l.some(ocupa)) return ['Dia livre', 'nada marcado para as duas'];
  if (!r) return m >= DIA_FIM - 30 ? ['O dia já acabou', ''] : ['Sem horário livre', 'em comum até o fim do dia'];
  if (r[0] === m) return r[1] === DIA_FIM ? ['Livres juntas', 'pelo resto do dia'] : [`Até ${relogio(r[1])}`, `livres juntas agora, por ${tempo(r[1] - m)}`];
  return [r[1] === DIA_FIM ? `A partir das ${relogio(r[0])}` : `${relogio(r[0])} às ${relogio(r[1])}`, `livres juntas, daqui a ${tempo(r[0] - m)}`];
}
// O dia é um arco, das 7h às 23h, e a bolinha anda por ele como o sol. Azul e vermelho: quem está ocupada; a luz do dia, do amanhecer ao entardecer: as duas livres, mais larga no próximo horário
function faixaDoDia(l) {
  const m = agoraMin(), tem = l.some(ocupa), vao = tem ? proximoVao(l) : m < DIA_FIM ? [Math.max(m, DIA_INI), DIA_FIM] : null, agora = m > DIA_INI && m < DIA_FIM, [grande, pequeno] = textoLivre(l);
  const pt = (x, d) => { const a = Math.PI * (1 - (x - DIA_INI) / (DIA_FIM - DIA_INI)); return `${(160 + (134 + d) * Math.cos(a)).toFixed(1)} ${(122 - (108 + d) * Math.sin(a)).toFixed(1)}`; };
  // a ponta arredondada passa do fim do traço: "folga" recua os minutos dela para o desenho acabar na hora certa
  const arco = (c, a, b, d, folga) => { a = Math.max(a, DIA_INI); b = Math.min(b, DIA_FIM); if (b <= a) return ''; const f = Math.min(folga, (b - a) / 2 - .5), i = a + (a > DIA_INI ? f : 0), z = b - (b < DIA_FIM ? f : 0), r = `${134 + d} ${108 + d}`; return `<path class="${c}" d="M${pt(i, d)}A${r} 0 0 1 ${pt(z, d)}"/>`; };
  const ocupado = (q, d) => ocupadasEm(l, q).map(x => [x.ini, x.fim]).sort((a, b) => a[0] - b[0]).reduce((r, [a, b]) => { const u = r.at(-1); if (u && a <= u[1] + 5) u[1] = Math.max(u[1], b); else r.push([a, b]); return r; }, []).map(([a, b]) => arco(`${q} foi`, a, Math.min(b, m), d, 5) + arco(q, Math.max(a, m), b, d, 5)).join('');
  const outros = tem ? livresNoDia(l).filter(([a, b]) => b > m && !(vao && b === vao[1])).map(([a, b]) => arco('livre-depois', Math.max(a, m), b, 0, 7)).join('') : '';
  return `<button class="faixa" data-acao="ir-juntas" aria-label="${fraseLivre(l)}. Ver os horários das duas"><svg class="arco" viewBox="0 0 320 146" aria-hidden="true"><defs><linearGradient id="sol" gradientUnits="userSpaceOnUse" x1="26" y1="0" x2="294" y2="0"><stop offset="0" stop-color="#ffedc7"/><stop offset=".5" stop-color="#ffd595"/><stop offset="1" stop-color="#f6ae7c"/></linearGradient></defs>${arco('chao', DIA_INI, DIA_FIM, 0, 0)}${outros}${vao ? arco('vao', vao[0], vao[1], 0, 14) : ''}${ocupado('kelly', 3.5)}${ocupado('isabella', -3.5)}${agora ? `<circle class="ja" cx="${pt(m, 0).split(' ')[0]}" cy="${pt(m, 0).split(' ')[1]}" r="9"/>` : ''}</svg>
    <span class="arco-texto"><b>${grande}</b>${pequeno ? `<span>${pequeno}</span>` : ''}</span><span class="arco-pe"><small>7h</small>${tem ? '<small><i class="kelly"></i>Kelly</small><small><i class="isabella"></i>Isabella</small>' : ''}<small>23h</small></span></button>`;
}
const cabIr = (titulo, aba, acao, rotulo, ir = `data-aba="${aba}"`) => `<div class="cab"><h2><button ${ir}>${titulo}${ic('depois')}</button></h2>${acao ? `<button class="mais claro" data-acao="${acao}" aria-label="${rotulo}">${ic('mais')}</button>` : ''}</div>`;
// Cada parte abre e fecha com um toque; fechada, mostra o resumo numa linha. O celular lembra o que ficou aberto
const ICONE_PARTE = { hoje: 'check', contas: 'financas' };
const abertos = () => ler('inicio-abertos', ['hoje']);
function dobra(id, titulo, { resumo, forte, corpo, ir = `data-aba="${id}"`, abrir = titulo }) {
  const on = abertos().includes(id), casa = id === 'hoje' ? 'hoje' : `casa-${id}`;
  return `<section class="cartao dobra" id="${casa}"><h2><button id="dobra-${id}" data-acao="dobrar" data-id="${id}" aria-expanded="${on}" aria-controls="corpo-${id}"><i class="ico-parte">${ic(ICONE_PARTE[id] || id)}</i><span>${titulo}<small class="${forte ? 'atraso' : ''}">${esc(resumo)}</small></span>${ic('depois')}</button></h2><div id="corpo-${id}" class="dobra-corpo" ${on ? '' : 'hidden'}>${corpo}<button class="link" ${ir}>Abrir ${abrir}</button></div></section>`;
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
    ...[...dosesDaNoite(eu), ...dosesDo(eu, hoje())].filter(x => !x.antes && !x.feito && x.falta >= 0).map(x => ({ em: x.falta >= 30 ? -3 : -2.9, html: linhaDoseHoje(x) })),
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
  // a foto fica limpa: a saudação e a data vão numa linha só, logo abaixo dela
  return `${foto ? `<button class="capa so-uma" data-acao="ver-foto" data-n="0" aria-label="Ver a foto inteira"><img class="fundo" src="${esc(foto)}" alt=""><img src="${esc(foto)}" alt="Foto de vocês"></button>` : '<button class="capa" data-acao="foto" aria-label="Colocar uma foto de vocês"><span class="mono">K &amp; I<small>Toque para colocar uma foto de vocês</small></span></button>'}
    <p class="oi"><b>${hr < 5 || hr >= 18 ? 'Boa noite' : hr < 12 ? 'Bom dia' : 'Boa tarde'}, ${NOMES[eu]}</b><span>${fmt(h, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')}</span></p>${faixaJuntas()}${faixaDoDia(l)}
    <div class="atalhos" role="group" aria-label="Atalhos">${[['novo-evento', 'agenda', 'Compro&shy;misso'], ['nova-tarefa', 'check', 'Tarefa'], ['novo-gasto', 'financas', 'Gasto'], ['ir-mercado', 'mercado', 'Mercado']].map(([a, i, n]) => `<button data-acao="${a}">${ic(i)}<span>${n}</span></button>`).join('')}</div>
    ${cartaoHoje(meu, contas.map(x => `<button class="linha" data-acao="conta-ver" data-id="${esc(x.id)}" data-dia="${x.vence}"><i class="risco conta"></i><span class="corpo">${esc(x.b.nome)}<small class="${x.vence < h ? 'atraso' : ''}">${x.vence < h ? 'Venceu' : x.vence === h ? 'Vence hoje' : 'Vence'}${x.vence === h ? '' : ` em ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}`}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join(''), am1.filter(x => x.tipo !== 'evento'))}
    <div class="partes">${dobra('agenda', 'Próximos dias', { resumo: prox.length ? `${prox[0].e.titulo}, ${difDias(h, prox[0].d) === 1 ? 'amanhã' : fmt(prox[0].d, { day: 'numeric', month: 'short' }).replace('.', '')}` : 'Nenhum compromisso marcado', abrir: 'a agenda', corpo: `${prox.map(linhaEvento).join('') || '<p class="vazio">Nenhum compromisso marcado.</p>'}${convite()}<p class="amanha">Próxima data: ${festa.nome}, ${emDias === 0 ? 'hoje' : emDias === 1 ? 'amanhã' : `em ${emDias} dias`}</p>` })}
    ${dobra('aulas', 'Aulas', parteAulas(l, dois.get(am)))}
    ${dobra('remedios', 'Remédios', parteRemedios(caixaHoje().depois))}
    ${dobra('mercado', 'Mercado', { resumo: falta.length ? `${falta.length} para comprar` : 'Nada para comprar', corpo: !falta.length ? '<p class="vazio">Nada para comprar.</p>' : categorias().length ? `<div class="desliza" id="desliza" tabindex="0" role="group" aria-label="Categorias do mercado">${grupos.map(([n, l]) => `<div><h3 class="grupo">${esc(n)}<small>${l.length}</small></h3>${l.slice(0, 3).map(linhaCompra).join('')}${l.length > 3 ? `<p class="dica">e mais ${l.length - 3}</p>` : ''}</div>`).join('')}</div>` : falta.slice(0, 4).map(linhaCompra).join('') })}
    ${dobra('contas', `Contas de ${fmt(h, { month: 'long' })}`, { resumo: soma(doMes, false) ? `${reais(soma(doMes, false))} em aberto` : doMes.length ? 'Tudo pago' : temConta ? 'Há acerto entre vocês' : 'Nenhuma conta neste mês', ir: 'data-acao="ir-financas"', abrir: 'Finanças', corpo: temConta ? `${totais(doMes)}${dev ? `<p class="amanha">${dev > 0 ? 'Isabella' : 'Kelly'} passa ${reais(Math.abs(dev))} para ${dev > 0 ? 'Kelly' : 'Isabella'} no acerto.</p>` : ''}${devAntes.length ? `<p class="amanha">Há acerto pendente de ${devAntes.map(x => fmt(x.m + '-01', { month: 'long' })).join(', ')}.</p>` : ''}` : '<p class="vazio">Nenhuma conta neste mês.</p>' })}
    ${dobra('documentos', 'Documentos', parteDocs())}</div>
    <nav class="atalhos portas-fim" id="casa-mais" aria-label="Mais">${[['chat', 'Chat'], ['mapa', 'Mapa'], ['cantinho', 'Cantinho']].map(([a, n]) => `<button data-aba="${a}">${ic(a)}<span>${n}</span></button>`).join('')}</nav>`;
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
