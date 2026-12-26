'use strict';
/* Finanças: do casal e de cada uma. Resumo com gráficos, lançamentos, planejamento e investimentos. */
// grupo: e = essencial, d = dia a dia e lazer, f = futuro (para a comparação 50/30/20)
const CATS = { moradia: ['Moradia', 'e'], contas: ['Luz, água e internet', 'e'], mercado: ['Mercado', 'e'], transporte: ['Transporte', 'e'], saude: ['Saúde', 'e'], estudos: ['Estudos', 'e'], pets: ['Pets', 'e'],
  comer: ['Comer fora', 'd'], lazer: ['Lazer', 'd'], compras: ['Roupas e compras', 'd'], assinaturas: ['Assinaturas', 'd'], presentes: ['Presentes', 'd'], viagem: ['Viagem', 'd'], outros: ['Outros', 'd'], dividas: ['Dívidas e empréstimos', 'f'] };
const CLASSES = { conta: ['Conta ou caixinha que rende'], poupanca: ['Poupança', 1], tesouro: ['Tesouro Direto'], cdb: ['CDB ou RDB', 1], lci: ['LCI ou LCA', 1], fundo: ['Fundos'], fii: ['Fundos imobiliários'], acoes: ['Ações e ETFs'], previdencia: ['Previdência'], cripto: ['Cripto'], outro: ['Outro'] };
const FGC = 25000000, DUAS = ['kelly', 'isabella'];
Object.assign(v, { fin: 'resumo', finDe: 'casal' });
const catDe = c => c in CATS ? c : 'outros';
const campoCat = c => campo('Categoria', `<select name="cat">${Object.entries(CATS).map(([k, [n]]) => `<option value="${k}" ${k === catDe(c) ? 'selected' : ''}>${n}</option>`).join('')}</select>`);
const somaV = (l, f = x => x.valor) => l.reduce((s, x) => s + f(x), 0);
const mesMais = (m, n) => somaMeses(m + '-01', n).slice(0, 7);
const pctTxt = n => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const lerValor = (t, zero) => { const n = centavos(String(t || '')); if (!(n > 0 || zero && n === 0)) throw 'Digite um valor válido, por exemplo 129,90.'; return n; };
const emReais = c => c ? (c / 100).toFixed(2).replace('.', ',') : '';

/* ---------- contas ---------- */
const entradasDoMes = m => lista('entrada').filter(({ dados: e }) => e.mensal ? e.data.slice(0, 7) <= m && (!e.ate || m <= e.ate.slice(0, 7)) : e.data.slice(0, 7) === m).map(i => ({ id: i.id, ...i.dados, valor: i.dados.mensal ? valorMes(i.dados, m) : i.dados.valor }));
// tudo o que sai no mês: contas (pagas ou não) e gastos já feitos
// A fatura entra compra por compra, para cada uma ficar com a dona e a categoria certas
const saidasDoMes = m => [...boletosDoMes(m).filter(x => !x.b.cartao).map(x => ({ id: x.id, conta: x, nome: x.b.nome, valor: x.valor, quem: x.b.quem, cat: catDe(x.b.cat), pago: x.pago, pagou: x.pagou, data: x.vence })),
  ...cartoes().flatMap(c => comprasDaFatura(c.id, m).map(x => ({ ...x, pago: !!c.dados.pagos?.[m], pagou: c.dados.pagos?.[m] }))),
  ...lista('gasto').filter(i => !i.dados.cartao && i.dados.data.slice(0, 7) === m).map(i => ({ id: i.id, nome: i.dados.nome, valor: i.dados.valor, quem: i.dados.quem, cat: catDe(i.dados.cat), pago: true, pagou: i.dados.pagador, data: i.dados.data }))];
/* ---------- cartões ---------- */
const cartoes = () => lista('boleto').filter(i => i.dados.cartao).sort((a, b) => a.dados.nome.localeCompare(b.dados.nome, 'pt-BR'));
const diaNoMes = (m, d) => `${m}-${p2(Math.min(d, +somaDias(mesMais(m, 1) + '-01', -1).slice(8)))}`;
const fechamento = (c, m) => diaNoMes(c.vence > c.fecha ? m : mesMais(m, -1), c.fecha);   // m = mês em que a fatura vence
function faturaDe(c, d) { // comprou no dia do fechamento ou depois: vai para a fatura seguinte
  const m = d.slice(0, 7), fecha = d < diaNoMes(m, c.fecha) ? m : mesMais(m, 1); return c.vence > c.fecha ? fecha : mesMais(fecha, 1);
}
// Cada compra guarda o mês da primeira fatura; mudar o dia do cartão não mexe nas compras antigas
const comprasDaFatura = (id, m) => lista('gasto').filter(i => i.dados.cartao === id).flatMap(i => {
  const g = i.dados, k = mesesEntre(g.fatura, m), n = g.vezes || 1; if (k < 0 || (g.mensal ? g.ate && m > g.ate : k >= n)) return [];
  return [{ id: i.id, nome: g.nome, quem: g.quem, cat: catDe(g.cat), data: g.data, valor: g.mensal ? valorMes(g, m) : valorParcela(g.valor, n, k + 1), parcela: g.mensal ? 'todo mês' : n > 1 ? `${k + 1} de ${n}` : '' }];
}).sort((a, b) => b.data.localeCompare(a.data));
function usado(id) { // o que ainda prende o limite: parcelas de faturas não pagas
  const p = itens[id].dados.pagos || {}, atual = faturaDe(itens[id].dados.cartao, hoje());
  return lista('gasto').filter(i => i.dados.cartao === id).reduce((s, { dados: g }) => {
    const n = g.mensal ? mesesEntre(g.fatura, g.ate && g.ate < atual ? g.ate : atual) + 1 : g.vezes || 1;
    for (let k = 0; k < n; k++) { const m = mesMais(g.fatura, k); if (!p[m]) s += g.mensal ? valorMes(g, m) : valorParcela(g.valor, n, k + 1); } return s;
  }, 0);
}
const temDe = (q, x) => x.b.quem === q || !!x.b.cartao && comprasDaFatura(x.id, x.vence.slice(0, 7)).some(c => c.quem === q);
const renda = (q, m) => somaV(entradasDoMes(m).filter(e => q === 'tudo' || e.quem === q));
function regraDe(m) { // mudar a divisão não refaz os meses que já passaram: "antes" guarda as regras antigas
  const d = itens.divisao && !itens.divisao.apagado ? itens.divisao.dados : { modo: 'meio' };
  return (d.antes || []).filter(x => m <= x.ate).sort((a, b) => a.ate.localeCompare(b.ate))[0] || d;
}
function parteKelly(m) { // quanto (de 0 a 1) das contas do casal fica com Kelly
  const d = regraDe(m);
  if (d.modo === 'livre') return d.kelly / 100;
  const k = renda('kelly', m), i = renda('isabella', m); return d.modo === 'renda' && k + i > 0 ? k / (k + i) : .5;
}
function parte(q, x, pk) { // quanto desse gasto é de q
  if (q === 'tudo') return x.valor; if (q === 'casal') return x.quem === 'casal' ? x.valor : 0;
  if (x.quem !== 'casal') return x.quem === q ? x.valor : 0;
  const k = Math.round(x.valor * pk); return q === 'kelly' ? k : x.valor - k;
}
const gastosDe = (q, m) => { const pk = parteKelly(m); return saidasDoMes(m).map(x => ({ ...x, valor: parte(q, x, pk) })).filter(x => x.valor > 0); };
function acertoDoMes(m) { // positivo: Isabella deve para Kelly; negativo: o contrário
  const pk = parteKelly(m); let s = 0;
  for (const x of saidasDoMes(m)) {
    if (!x.pago || !['kelly', 'isabella', 'casal'].includes(x.pagou)) continue;
    const dela = parte('kelly', x, pk); s += (x.pagou === 'kelly' ? x.valor : x.pagou === 'isabella' ? 0 : x.quem === 'casal' ? dela : Math.ceil(x.valor / 2)) - dela;
  }
  for (const { dados: a } of lista('acerto')) if (a.mes === m) s += a.de === 'kelly' ? a.valor : -a.valor;
  return s;
}
const acertosAbertos = m => Array.from({ length: 12 }, (_, k) => mesMais(m, -1 - k)).map(x => ({ m: x, s: acertoDoMes(x) })).filter(x => x.s);
const atrasadas = () => [-3, -2, -1].flatMap(n => boletosDoMes(mesMais(mesAgora(), n))).filter(x => !x.pago);   // o que ficou para trás
const porCat = l => Object.entries(l.reduce((o, x) => { o[x.cat] = (o[x.cat] || 0) + x.valor; return o; }, {})).sort((a, b) => b[1] - a[1]);
const aportes = id => lista('aporte').filter(i => i.dados.alvo === id);
const guardado = (q, m) => somaV(lista('aporte').filter(({ dados: a }) => !a.inicial && a.data.slice(0, 7) === m && itens[a.alvo] && !itens[a.alvo].apagado && (q === 'tudo' || (q === 'casal' ? itens[a.alvo].dados.quem === 'casal' : a.por === q))).map(i => i.dados));
const essencialMedio = q => { // média dos últimos 3 meses que têm gastos
  const l = [-1, -2, -3].map(n => somaV(gastosDe(q, mesMais(hoje().slice(0, 7), n)).filter(x => CATS[x.cat][1] === 'e'))).filter(Boolean); const agora = somaV(gastosDe(q, hoje().slice(0, 7)).filter(x => CATS[x.cat][1] === 'e'));
  return l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : agora;
};
function valorInvest(i, m) { // valor no fim do mês m: última atualização + o que entrou depois dela
  const h = Object.keys(i.dados.hist || {}).filter(x => x <= m).sort().at(-1), base = h ? i.dados.hist[h] : { v: 0, em: 0 };
  return base.v + somaV(aportes(i.id).map(a => a.dados).filter(a => a.criado > base.em && a.data.slice(0, 7) <= m));
}
const mesAgora = () => hoje().slice(0, 7);
const valorAgora = i => valorInvest(i, mesAgora());
const investDe = q => lista('investimento').filter(i => q === 'tudo' || i.dados.quem === q);
const guardadoMeta = i => { const inv = itens[i.dados.invest]; return inv && !inv.apagado ? valorAgora(inv) : somaV(aportes(i.id).map(a => a.dados)); };

/* ---------- gráficos ---------- */
const barras = (l, total) => { const max = Math.max(...l.map(x => x[1]), 1); return `<ul class="barras">${l.map(([n, x]) => `<li><span>${esc(n)}</span><b>${reais(x)}</b><small>${pctTxt(x / (total || 1) * 100)}</small><i><u style="width:${Math.max(1, x / max * 100)}%"></u></i></li>`).join('')}</ul>`; };
function colunasMes(q) { // entradas e saídas de 6 meses; tocar num mês muda o mês da tela
  const l = Array.from({ length: 6 }, (_, k) => mesMais(v.mes, k - 5)).map(m => ({ m, e: renda(q === 'casal' ? 'tudo' : q, m), s: somaV(gastosDe(q === 'casal' ? 'tudo' : q, m)) })), max = Math.max(...l.flatMap(x => [x.e, x.s]), 1);
  if (max === 1) return '<p class="vazio">O gráfico aparece quando houver entradas ou gastos.</p>';
  const x = l[5];
  return `<div class="legenda"><span><i class="e"></i>Entrou <b>${reais(x.e)}</b></span><span><i class="s"></i>Saiu <b>${reais(x.s)}</b></span></div><div class="colunas">${l.map(x => `<button data-acao="fin-mes" data-m="${x.m}" ${x.m === v.mes ? 'aria-current="true"' : ''} aria-label="${mesAno(x.m + '-01')}: entrou ${reais(x.e)}, saiu ${reais(x.s)}" title="Entrou ${reais(x.e)} · Saiu ${reais(x.s)}"><span><i class="e" style="height:${x.e / max * 100}%"></i><i class="s" style="height:${x.s / max * 100}%"></i></span><small>${mesCurto(x.m + '-01')}</small></button>`).join('')}</div>`;
}
function linhaInvest(q) {
  const l = investDe(q), pts = Array.from({ length: 12 }, (_, k) => mesMais(mesAgora(), k - 11)).map(m => ({ m, t: l.reduce((s, i) => s + valorInvest(i, m), 0) })), p = pts.slice(Math.max(0, pts.findIndex(x => x.t > 0)));
  if (p.length < 2) return '<p class="dica">A linha da evolução aparece a partir do segundo mês com valores.</p>';
  const max = Math.max(...p.map(x => x.t)), X = k => 6 + k / (p.length - 1) * 308, Y = t => 104 - t / max * 92;
  return `<svg class="evolucao" viewBox="0 0 320 124" role="img" aria-label="Evolução: de ${reais(p[0].t)} para ${reais(p.at(-1).t)}"><path class="base" d="M6 104H314"/><polyline points="${p.map((x, k) => `${X(k)},${Y(x.t)}`).join(' ')}" fill="none" stroke-width="2" stroke-linejoin="round"/>${p.map((x, k) => `<circle cx="${X(k)}" cy="${Y(x.t)}" r="4" stroke-width="2"/><rect x="${X(k) - 14}" y="0" width="28" height="112" fill="transparent"><title>${mesAno(x.m + '-01')}: ${reais(x.t)}</title></rect>`).join('')}<text x="6" y="120">${mesCurto(p[0].m + '-01')}</text><text x="314" y="120" text-anchor="end">${mesCurto(p.at(-1).m + '-01')}</text></svg>`;
}

/* ---------- telas ---------- */
const navMes = () => `<div class="nav"><button data-acao="mes" data-n="-1" aria-label="Mês anterior">${ic('antes')}</button><b>${mesAno(v.mes + '-01')}</b><button data-acao="mes" data-n="1" aria-label="Próximo mês">${ic('depois')}</button></div>`;
const quadros = l => `<div class="totais quadros">${l.map(([n, x]) => `<div>${n}<b>${reais(x)}</b></div>`).join('')}</div>`;
const barraMeta = (n, max, ruim) => `<span class="barra-meta ${ruim ? 'ruim' : ''}"><i style="width:${Math.min(100, Math.max(0, n / (max || 1) * 100))}%"></i></span>`;
function cartaoAcerto() {
  const s = acertoDoMes(v.mes), pk = Math.round(parteKelly(v.mes) * 1000) / 10, modo = regraDe(v.mes).modo, abertos = acertosAbertos(v.mes), so = modo === 'renda' && !renda('kelly', v.mes) !== !renda('isabella', v.mes), de = s > 0 ? 'isabella' : 'kelly', para = s > 0 ? 'kelly' : 'isabella', feitos = lista('acerto').filter(i => i.dados.mes === v.mes), pagas = p => pagoPor(saidasDoMes(v.mes).filter(x => x.quem === 'casal' && x.pago), p);
  return `<section class="cartao">${cab('financas', 'Acerto entre vocês')}<p class="acerto">${s ? `${NOMES[de]} passa <b>${reais(Math.abs(s))}</b> para ${NOMES[para]}` : 'Tudo certo neste mês'}</p>
    ${so ? `<p class="erro">Só ${renda('kelly', v.mes) ? 'Kelly' : 'Isabella'} tem entrada neste mês, por isso fica com 100%. Coloque a entrada da outra.</p>` : ''}${s ? `<button class="botao" data-acao="acertar-mes">Já acertamos</button>` : ''}
    ${abertos.length ? `<p class="sub">Ficou de meses anteriores</p>${abertos.map(x => `<button class="linha" data-acao="fin-mes" data-m="${x.m}"><span class="corpo">${mesAno(x.m + '-01')}<small>${x.s > 0 ? 'Isabella passa para Kelly' : 'Kelly passa para Isabella'}</small></span><span class="valor">${reais(Math.abs(x.s))}</span></button>`).join('')}` : ''}
    <details><summary>Como é a conta</summary><p class="dica">${modo === 'renda' ? 'Divisão proporcional ao que cada uma ganha' : modo === 'livre' ? 'Divisão escolhida por vocês' : 'Divisão meio a meio'}: Kelly ${pctTxt(pk)}, Isabella ${pctTxt(100 - pk)}. Conta o que já foi pago no mês.</p>
    ${quadros([['Kelly pagou', pagas('kelly')], ['Isabella pagou', pagas('isabella')]])}${feitos.map(i => `<div class="linha"><span class="corpo">${NOMES[i.dados.de]} passou para ${NOMES[i.dados.de === 'kelly' ? 'isabella' : 'kelly']}<small>${fmt(i.dados.data, { day: '2-digit', month: '2-digit' })}</small></span><b class="valor">${reais(i.dados.valor)}</b><button class="ico" data-acao="apagar" data-id="${esc(i.id)}" aria-label="Apagar este acerto">${ic('fechar')}</button></div>`).join('')}
    <button class="botao leve" data-acao="divisao">Mudar a divisão</button></details></section>`;
}
/* O mês numa faixa, como o dia no Início: cada ponto é uma conta no dia do vencimento */
function faixaDoMes(q, contas) {
  const l = gastosDe(q, v.mes), total = somaV(l), aberto = somaV(l.filter(x => !x.pago)), e = renda(q, v.mes), g = guardado(q, v.mes), resta = e - total - g, casal = q === 'casal';
  const [rotulo, valor, frase] = casal ? [aberto ? 'Falta pagar' : total ? 'Tudo pago' : 'Contas do casal', aberto || total, total ? `${reais(total - aberto)} já pagos, de ${reais(total)} no mês` : 'Nenhuma conta ou gasto neste mês']
    : e ? [resta < 0 ? 'Vai faltar' : 'Sobra no mês', Math.abs(resta), `Entram ${reais(e)}, saem ${reais(total)}${g ? ` e ${reais(Math.abs(g))} ${g > 0 ? 'vão para guardar' : 'saem do guardado'}` : ''}`] : ['Sai no mês', total, 'Coloque o que entra para ver quanto sobra'];
  const dias = +somaDias(mesMais(v.mes, 1) + '-01', -1).slice(8), no = {}, dia = v.mes === mesAgora() ? +hoje().slice(8) : 0, X = d => (d - .5) / dias * 100;
  const pontos = contas.map(x => { const d = +x.vence.slice(8), k = no[d] = (no[d] ?? -1) + 1; return k > 2 ? '' : `<i class="${x.pago ? 'pago' : x.vence < hoje() ? 'tarde' : x.b.quem}" style="left:${X(d)}%;bottom:${7 + k * 13}px"></i>`; }).join('');
  return `<section class="faixa-mes">${navMes()}<p class="rotulo">${rotulo}</p><p class="quanto ${!casal && e && resta < 0 ? 'falta' : ''}">${reais(valor)}</p><p>${frase}</p>
    ${contas.length ? `<div class="trilho" role="img" aria-label="${contas.length} contas no mês, ${contas.filter(x => !x.pago).length} em aberto">${dia ? `<i class="ate" style="width:${X(dia)}%"></i>` : ''}${pontos}</div><div class="horas" aria-hidden="true">${dia ? `<b style="left:${Math.min(92, Math.max(8, X(dia)))}%">hoje</b>` : ''}<span>${dia && dia < 5 ? '' : 1}</span><span>${dia > dias - 5 ? '' : dias}</span></div>` : ''}</section>`;
}
function aVencer(q, contas) { // o que precisa de atenção, com o "pago" ali mesmo
  const l = [...(v.mes === mesAgora() ? atrasadas().filter(x => temDe(q, x) || q !== 'casal' && x.b.quem === 'casal') : []), ...contas.filter(x => !x.pago)];
  return l.length ? `<section class="cartao">${cab('financas', 'Para pagar')}${l.slice(0, 4).map(x => `<div class="linha"><button class="ico" role="checkbox" aria-checked="false" aria-label="${esc(x.b.nome)} pago" data-acao="pagar" data-id="${esc(x.id)}" data-mes="${x.vence.slice(0, 7)}"><span class="check"></span></button><button class="marca" data-acao="conta-ver" data-id="${esc(x.id)}" data-dia="${x.vence}"><span class="corpo">${esc(x.b.nome)}<small class="${x.vence < hoje() ? 'atraso' : ''}">${x.vence < hoje() ? 'Venceu' : x.vence === hoje() ? 'Vence hoje,' : 'Vence'} ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}${x.b.cartao ? ' · fatura' : ''}${q !== 'casal' && x.b.quem === 'casal' ? ' · do casal' : q !== x.b.quem ? ` · cartão de ${NOMES[x.b.quem]}` : ''}</small></span><span class="valor">${reais(x.valor)}</span></button></div>`).join('')}${l.length > 4 ? `<button class="link" data-acao="fin-ver" data-k="contas">Ver mais ${l.length - 4}</button>` : ''}</section>` : '';
}
function portas(q) { // as outras partes, já dizendo como estão
  const n = boletosDoMes(v.mes).filter(x => x.b.quem === q && !x.pago).length, lim = itens['orcamento-' + q]?.dados.limites || {}, g = Object.fromEntries(porCat(gastosDe(q, v.mes))), passou = Object.keys(lim).filter(c => (g[c] || 0) > lim[c]).length, metas = lista('meta').filter(i => i.dados.quem === q).length, inv = investDe(q).reduce((s, i) => s + valorAgora(i), 0);
  const s = (k, um, mais) => k ? `${k} ${k > 1 ? mais : um}` : '';
  return `<nav class="cartao portas" aria-label="Partes de Finanças">${[['contas', n ? `${n} em aberto` : q === 'casal' ? 'Contas, parcelas e dia a dia' : 'Contas, gastos e entradas'], ['planejar', [s(passou, 'limite passou', 'limites passaram'), s(metas, 'meta', 'metas')].filter(Boolean).join(', ') || 'Limites do mês e metas'], ['investir', inv ? reais(inv) : 'Onde o dinheiro está guardado']].map(([k, t]) => `<button class="linha porta" data-acao="fin-ver" data-k="${k}"><span class="corpo">${PARTES[k]}<small class="${k === 'planejar' && passou ? 'atraso' : ''}">${t}</small></span>${ic('depois')}</button>`).join('')}</nav>`;
}
const PARTES = { contas: 'Contas e gastos', planejar: 'Limites e metas', investir: 'Investimentos' };
function verFin(k) { v.fin = k; acertar(); desenhar(); scrollTo(0, 0); }
const FIN = {
  resumo(q) {
    const l = gastosDe(q, v.mes), total = somaV(l), cats = porCat(l), casal = q === 'casal', contas = boletosDoMes(v.mes).filter(x => temDe(q, x) || x.b.quem === 'casal');
    const tudo = somaV(saidasDoMes(v.mes)), rt = renda('tudo', v.mes), gt = guardado('tudo', v.mes);
    return `${faixaDoMes(q, contas)}${aVencer(q, contas)}${casal ? cartaoAcerto() : ''}${portas(q)}
    <section class="cartao">${cab('mercado', 'Para onde foi')}${!casal && cats.length ? `<p class="dica">Inclui a parte de ${NOMES[q]} nas contas do casal.</p>` : ''}${cats.length ? barras(cats.map(([c, x]) => [CATS[c][0], x]), total) : '<p class="vazio">Nenhum gasto neste mês.</p>'}</section>
    <section class="cartao">${cab('agenda', casal ? 'As duas somadas' : 'Últimos 6 meses')}${colunasMes(q)}${casal && (rt || tudo) ? `<p class="dica">${!rt ? 'Coloque o que entra no mês para ver se sobra ou falta.' : `Somando o que é de cada uma e o do casal: ${rt - tudo - gt < 0 ? 'faltaram' : 'sobraram'} ${reais(Math.abs(rt - tudo - gt))} em ${maiuscula(fmt(v.mes + '-01', { month: 'long' })).toLowerCase()}.`}</p>` : ''}</section>`;
  },
  contas(q) {
    const l = boletosDoMes(v.mes).filter(x => x.b.quem === q && !x.b.cartao), g = lista('gasto').filter(i => !i.dados.cartao && i.dados.quem === q && i.dados.data.slice(0, 7) === v.mes).sort((a, b) => b.dados.data.localeCompare(a.dados.data)), e = entradasDoMes(v.mes).filter(x => x.quem === q), velhas = atrasadas().filter(x => temDe(q, x) && x.vence.slice(0, 7) !== v.mes);
    return `${velhas.length ? `<section class="cartao">${cab('financas', 'Atrasadas de outros meses')}${velhas.map(x => `<button class="linha" data-acao="conta-ver" data-id="${esc(x.id)}" data-dia="${x.vence}"><span class="corpo">${esc(x.b.nome)}<small class="atraso">Venceu ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join('')}<p class="dica">Toque para ir ao mês dela e marcar como paga.</p></section>` : ''}<section class="cartao">${cab('financas', 'Contas e parcelas', 'novo-boleto', 'Nova conta ou compra')}${navMes()}${totais(l)}
      ${l.some(x => x.pago) ? `<p class="sub">Quem pagou neste mês</p><div class="totais"><div>${tag('kelly')}<b>${reais(pagoPor(l, 'kelly'))}</b></div><div>${tag('isabella')}<b>${reais(pagoPor(l, 'isabella'))}</b></div></div>` : ''}
      ${l.map(x => `<div class="linha ${x.pago ? 'feito' : ''}"><button class="ico" role="checkbox" aria-checked="${x.pago}" aria-label="${esc(x.b.nome)} pago" data-acao="pagar" data-id="${esc(x.id)}"><span class="check">${x.pago ? ic('check') : ''}</span></button>
        <button class="marca" data-acao="boleto" data-id="${esc(x.id)}"><span class="corpo">${esc(x.b.nome)}<small class="${!x.pago && x.vence < hoje() ? 'atraso' : ''}">${x.parcela ? `Parcela ${x.parcela} · ` : ''}${x.pago ? (x.pagou === 'casal' ? 'Pago pelas duas' : nomePagador(x.pagou) ? `Pago por ${nomePagador(x.pagou)}` : 'Pago') : x.vence < hoje() ? 'Venceu' : 'Vence'}${x.pago ? ' · venc.' : ''} ${fmt(x.vence, { day: '2-digit', month: '2-digit' })}${x.b.mensal ? ' · todo mês' : x.b.fixa ? ' · encerrada' : ''} · ${CATS[catDe(x.b.cat)][0]}</small></span><span class="valor">${reais(x.valor)}</span></button></div>`).join('') || '<p class="vazio">Nenhuma conta neste mês.</p>'}</section>
    ${secaoCartoes(q)}<section class="cartao">${cab('mercado', 'Gastos do dia a dia', 'novo-gasto', 'Novo gasto')}${g.map(({ id, dados: x }) => `<button class="linha" data-acao="gasto" data-id="${esc(id)}"><span class="dia">${data(x.data).getDate()}<small>${mesCurto(x.data)}</small></span><span class="corpo">${esc(x.nome)}<small>${CATS[catDe(x.cat)][0]} · ${x.pagador === 'casal' ? 'pago pelas duas' : 'pago por ' + NOMES[x.pagador]}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join('') || '<p class="vazio">Nenhum gasto anotado neste mês.</p>'}</section>
    ${q === 'casal' ? '' : `<section class="cartao">${cab('depois', 'Entradas', 'nova-entrada', 'Nova entrada')}${e.map(x => `<button class="linha" data-acao="entrada" data-id="${esc(x.id)}"><span class="corpo">${esc(x.nome)}<small>${x.mensal ? `Todo mês, dia ${data(x.data).getDate()}` : fmt(x.data, { day: '2-digit', month: '2-digit' })}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join('') || '<p class="vazio">Salário, bolsa, estágio, freela… coloque o que entra.</p>'}</section>`}`;
  },
  planejar(q) {
    const lim = itens['orcamento-' + q]?.dados.limites || {}, g = Object.fromEntries(porCat(gastosDe(q, v.mes))), comLimite = Object.keys(CATS).filter(c => lim[c]);
    const base = q === 'casal' ? 'tudo' : q, r = renda(base, v.mes), grupos = gastosDe(base, v.mes).reduce((o, x) => { o[CATS[x.cat][1]] += x.valor; return o; }, { e: 0, d: 0, f: guardado(base, v.mes) });
    const metas = lista('meta').filter(i => i.dados.quem === q).sort((a, b) => !!b.dados.reserva - !!a.dados.reserva || (a.dados.prazo || '9').localeCompare(b.dados.prazo || '9')), ess = essencialMedio(base);
    return `<section class="cartao">${cab('check', 'Limite por categoria')}${navMes()}${comLimite.map(c => { const n = g[c] || 0, p = n > lim[c]; return `<div class="limite"><span><b>${CATS[c][0]}</b><small>${reais(n)} de ${reais(lim[c])}</small></span>${barraMeta(n, lim[c], p)}<small class="${p ? 'atraso' : ''}">${p ? `Passou ${reais(n - lim[c])}` : `${n >= lim[c] * .8 ? 'Perto do limite. ' : ''}Restam ${reais(lim[c] - n)}`}</small></div>`; }).join('') || '<p class="vazio">Escolham quanto querem gastar em cada coisa e o app avisa aqui quando chegar perto.</p>'}<button class="botao leve" data-acao="limites">${comLimite.length ? 'Mudar os limites' : 'Definir limites'}</button></section>
    <section class="cartao">${cab('financas', 'Como o dinheiro se divide')}${r ? [['Essencial', 'moradia, mercado, contas, saúde', 'e', 50], ['Dia a dia e lazer', 'comer fora, compras, passeios', 'd', 30], ['Futuro', 'guardado, investido e dívidas', 'f', 20]].map(([n, ex, k, ref]) => `<div class="limite"><span><b>${n}</b><small>${pctTxt(grupos[k] / r * 100)} · referência ${ref}%</small></span><span class="barra-meta ref" style="--ref:${ref}%"><i style="width:${Math.min(100, grupos[k] / r * 100)}%"></i></span><small>${reais(grupos[k])} · ${ex}</small></div>`).join('') + '<p class="dica">A regra 50/30/20 é só um ponto de partida. Com aluguel alto ou renda menor, é normal ajustar.</p>' : '<p class="vazio">Coloque as entradas do mês para ver a divisão.</p>'}</section>
    <section class="cartao">${cab('festa', q === 'casal' ? 'Metas do casal' : `Metas de ${NOMES[q]}`, 'nova-meta', 'Nova meta')}
      ${metas.some(i => i.dados.reserva) ? '' : `<p class="dica">Comece pela reserva de emergência: o mais citado é de 3 a 6 meses do custo de vida; o guia da CVM sugere 12.${ess ? ` O essencial aqui custa cerca de ${reais(ess)} por mês, então 6 meses são ${reais(ess * 6)}.` : ''}</p><button class="botao leve" data-acao="nova-meta" data-reserva="${ess * 6}">Criar a reserva de emergência</button>`}
      ${metas.map(i => { const d = i.dados, n = guardadoMeta(i), falta = d.alvo - n, meses = d.prazo ? Math.max(1, (d.prazo.slice(0, 4) - hoje().slice(0, 4)) * 12 + +d.prazo.slice(5, 7) - +hoje().slice(5, 7)) : 0;
        return `<div class="limite"><button class="marca" data-acao="meta" data-id="${esc(i.id)}"><span class="corpo"><b>${esc(d.nome)}</b><small>${reais(n)} de ${reais(d.alvo)} · ${pctTxt(Math.min(100, Math.floor(n / d.alvo * 100)))}</small></span>${ic('menu')}</button>${barraMeta(n, d.alvo)}<small>${falta <= 0 ? 'Meta alcançada!' : d.prazo && d.prazo < hoje() ? `O prazo passou. Faltam ${reais(falta)}.` : d.prazo ? `Guardando ${reais(Math.ceil(falta / meses))} por mês, chega em ${fmt(d.prazo, { month: 'long', year: 'numeric' })}.` : `Faltam ${reais(falta)}.`}${d.reserva && ess ? ` Hoje cobre ${pctTxt(n / ess).replace('%', '')} meses do essencial.` : ''}</small>${d.invest && itens[d.invest] && !itens[d.invest].apagado ? `<small>Acompanha: ${esc(itens[d.invest].dados.nome)}</small>` : `<button class="botao leve" data-acao="aporte" data-id="${esc(i.id)}">Guardar ou retirar</button>`}</div>`; }).join('')}</section>`;
  },
  investir(q) {
    const l = investDe(q).map(i => ({ i, d: i.dados, agora: valorAgora(i), posto: somaV(aportes(i.id).map(a => a.dados)) })).sort((a, b) => b.agora - a.agora), total = l.reduce((s, x) => s + x.agora, 0), posto = l.reduce((s, x) => s + x.posto, 0), rende = total - posto;
    const junta = f => Object.entries(l.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + x.agora; return o; }, {})).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const emMetas = lista('meta').filter(i => i.dados.quem === q && !(itens[i.dados.invest] && !itens[i.dados.invest].apagado)).reduce((s, i) => s + guardadoMeta(i), 0), acima = junta(x => CLASSES[x.d.classe]?.[1] ? x.d.onde : '').filter(([n, x]) => n && x > FGC * (q === 'casal' ? 2 : 1));
    if (!l.length) return `<section class="cartao">${cab('financas', 'Investimentos', 'novo-invest', 'Novo investimento')}<p class="vazio">Anote onde o dinheiro está guardado: banco ou corretora, tipo e valor. O app mostra o total, quanto rendeu e como está distribuído.</p><button class="botao" data-acao="novo-invest">Adicionar investimento</button></section>`;
    return `<section class="cartao">${cab('financas', 'Patrimônio guardado', 'novo-invest', 'Novo investimento')}<p class="grande">${reais(total + emMetas)}</p>${quadros([['Aplicado', posto], [rende < 0 ? 'Perdeu' : 'Rendeu', Math.abs(rende)]])}${posto > 0 ? `<p class="dica">${rende < 0 ? 'Queda' : 'Rendimento'} de ${pctTxt(Math.abs(rende / posto * 100))} sobre o aplicado.${emMetas ? ` O total inclui ${reais(emMetas)} guardados nas metas.` : ''}</p>` : ''}${linhaInvest(q)}</section>
    <section class="cartao">${cab('mapa', 'Onde está')}${barras(junta(x => x.d.onde), total)}${acima.map(([n]) => `<p class="erro">${esc(n)}: passa de ${reais(FGC)} por pessoa, o limite que o FGC garante em cada instituição.</p>`).join('')}</section>
    <section class="cartao">${cab('documentos', 'Por tipo')}${barras(junta(x => CLASSES[x.d.classe]?.[0] || 'Outro'), total)}</section>
    <section class="cartao">${cab('check', 'Todos')}${l.map(({ i, d, agora, posto }) => `<button class="linha" data-acao="ver-invest" data-id="${esc(i.id)}"><span class="corpo">${esc(d.nome)}<small>${esc(d.onde)} · ${CLASSES[d.classe]?.[0] || 'Outro'}${d.vence ? ` · vence ${fmt(d.vence, { day: '2-digit', month: '2-digit', year: 'numeric' })}` : ''}</small></span><span class="valor">${reais(agora)}<small>${agora < posto ? '−' : '+'}${reais(Math.abs(agora - posto))}</small></span></button>`).join('')}<p class="dica">O valor não se atualiza sozinho: toque no investimento e anote o saldo do aplicativo do banco de vez em quando.</p></section>`;
  },
};
TELAS.financas = () => `<div class="seg-abas" role="group" aria-label="De quem">${[['casal', 'Casal'], ['kelly', 'Kelly'], ['isabella', 'Isabella']].map(([k, n]) => `<button data-acao="fin-de" data-q="${k}" aria-pressed="${v.finDe === k}">${n}</button>`).join('')}</div>
  ${v.fin === 'resumo' ? '' : `<div class="fin-volta"><button class="ico" data-acao="fin-ver" data-k="resumo" aria-label="Voltar para o mês">${ic('antes')}</button><h2>${PARTES[v.fin]}</h2></div>`}
  ${FIN[v.fin](v.finDe)}<button class="mais flutua" data-acao="lancar" aria-label="Adicionar">${ic('mais')}</button>`;

/* ---------- cartão: telas ---------- */
const diaMes = d => fmt(d, { day: '2-digit', month: '2-digit' });
function situacao(i, m) {
  const c = i.dados.cartao, p = i.dados.pagos?.[m], f = fechamento(c, m), vence = diaNoMes(m, c.vence);
  return p ? `Paga${nomePagador(p) ? (p === 'casal' ? ' pelas duas' : ` por ${nomePagador(p)}`) : ''}` : hoje() < f ? `Aberta, fecha em ${diaMes(f)}` : vence < hoje() && somaV(comprasDaFatura(i.id, m)) ? `Venceu em ${diaMes(vence)}` : `Fechada, vence em ${diaMes(vence)}`;
}
function secaoCartoes(q) {
  const l = cartoes().filter(i => { const c = comprasDaFatura(i.id, v.mes); return i.dados.quem === q ? !i.dados.parado || c.length : c.some(x => x.quem === q); });
  return `<section class="cartao">${cab('financas', 'Cartões', 'novo-cartao', 'Novo cartão')}${l.map(i => { const c = comprasDaFatura(i.id, v.mes), dela = somaV(c.filter(x => x.quem === q)), t = somaV(c), s = situacao(i, v.mes);
    return `<button class="linha" data-acao="fatura" data-id="${esc(i.id)}" data-m="${v.mes}"><span class="corpo">${esc(i.dados.nome)}<small class="${s.startsWith('Venceu') ? 'atraso' : ''}">${s}</small>${i.dados.quem !== q ? `<small>Cartão de ${NOMES[i.dados.quem]}</small>` : ''}</span><span class="valor">${reais(t)}${dela !== t ? `<small>${reais(dela)} ${q === 'casal' ? 'do casal' : 'de ' + NOMES[q]}</small>` : ''}</span></button>`; }).join('') || '<p class="vazio">Cadastre um cartão para as compras se juntarem na fatura do mês certo.</p>'}</section>`;
}
function verFatura(id, m) {
  const i = itens[id], l = comprasDaFatura(id, m), t = somaV(l), pago = !!i.dados.pagos?.[m], c = i.dados.cartao, donas = ['casal', 'kelly', 'isabella'].map(q => [q, somaV(l.filter(x => x.quem === q))]).filter(x => x[1]);
  if (v.mes !== m) { v.mes = m; desenhar(); }
  const seg = (n, r, d) => `<button data-acao="fatura" data-id="${esc(id)}" data-m="${mesMais(m, n)}" aria-label="${r}">${ic(d)}</button>`, frente = [1, 2, 3].map(n => mesMais(m, n)).map(x => [x, somaV(comprasDaFatura(id, x))]).filter(x => x[1]);
  abrir(esc(i.dados.nome), `<div class="nav">${seg(-1, 'Fatura anterior', 'antes')}<b>Fatura de ${mesAno(m + '-01').toLowerCase()}</b>${seg(1, 'Próxima fatura', 'depois')}</div>
    <p class="grande">${reais(t)}</p><p class="dica">${situacao(i, m)}.${c.limite ? ` ${c.limite >= usado(id) ? `Restam ${reais(c.limite - usado(id))} do limite` : `Passou ${reais(usado(id) - c.limite)} do limite`}.` : ''}</p>
    ${donas.length > 1 ? `<p class="dica">${donas.map(([q, x]) => `${NOMES[q]}: ${reais(x)}`).join(', ')}.</p>` : ''}
    ${t ? `<button class="botao ${pago ? 'leve' : ''}" data-acao="fatura-paga" data-id="${esc(id)}" data-mes="${m}">${pago ? 'Desmarcar como paga' : 'Marcar fatura como paga'}</button>` : ''}
    <button class="botao leve" data-acao="compra-cartao" data-id="${esc(id)}">Nova compra neste cartão</button>
    ${l.length ? '<p class="sub">Compras</p>' : '<p class="vazio">Nenhuma compra nesta fatura.</p>'}${l.map(x => `<button class="linha" data-acao="gasto" data-id="${esc(x.id)}"><span class="corpo">${esc(x.nome)}<small>${diaMes(x.data)}${x.parcela ? ` · ${x.parcela}` : ''} · ${NOMES[x.quem]} · ${CATS[x.cat][0]}</small></span><span class="valor">${reais(x.valor)}</span></button>`).join('')}
    ${frente.length ? `<p class="sub">Já comprometido</p>${frente.map(([x, n]) => `<div class="linha"><span class="corpo">${mesAno(x + '-01')}</span><span class="valor">${reais(n)}</span></div>`).join('')}` : ''}
    <button class="link" data-acao="editar-cartao" data-id="${esc(id)}">Editar cartão</button>`);
}
function formCartao(id) {
  const b = itens[id]?.dados || { quem: deQuemE(), cartao: {} }, c = b.cartao, tem = id && lista('gasto').some(i => i.dados.cartao === id), num = (r, n, x) => campo(r, `<input name="${n}" type="number" inputmode="numeric" min="1" max="31" required value="${x || ''}">`);
  abrir(id ? 'Editar cartão' : 'Novo cartão', `<form data-form="cartao" data-id="${esc(id || '')}">${campo('Nome do cartão', `<input name="nome" required maxlength="40" autocomplete="off" placeholder="Nubank, Inter…" value="${esc(b.nome)}">`)}<p class="dica">Só um apelido. Não coloque o número do cartão.</p>
    <div class="dupla">${num('Fecha no dia', 'fecha', c.fecha)}${num('Vence no dia', 'vence', c.vence)}</div>${campoValor('Limite (opcional)', c.limite, 'limite', '')}${campoQuem(b.quem)}
    ${id ? '<p class="dica">Se mudar os dias, as compras já anotadas continuam na mesma fatura.</p>' : ''}${rodape(id, tem ? `<button type="button" class="botao leve" data-acao="parar-cartao" data-id="${esc(id)}">${b.parado ? 'Voltar a usar' : 'Parar de usar'}</button><p class="dica">${b.parado ? 'O cartão não aparece em compras novas.' : 'As faturas e parcelas continuam aparecendo.'}</p>` : '')}</form>`);
}
function ajustarGasto(de) { // mostra só o que faz sentido para o jeito de pagar
  const f = $('form[data-form=gasto]', folha), c = f && itens[f.cartao?.value]; if (!f) return;
  $('#no-cartao').hidden = !c; $('#quem-pagou').hidden = !!c; if (!c) return;
  if (de !== 'valor' && f.data.value) {
    const auto = faturaDe(c.dados.cartao, f.data.value), quer = de === 'abrir' && itens[f.dataset.id]?.dados.fatura || auto;
    f.fatura.innerHTML = [...new Set([mesMais(auto, -1), auto, mesMais(auto, 1), quer])].sort().map(m => `<option value="${m}" ${m === quer ? 'selected' : ''}>${mesAno(m + '-01')}</option>`).join('');
  }
  const n = +f.vezes.value, t = centavos(f.valor.value); if ($('#campo-vale')) $('#campo-vale').hidden = f.vezes.value !== 'mensal';
  $('#parcela-cartao').textContent = n > 1 && t >= n ? `${n}x de ${reais(valorParcela(t, n, 2))}${t % n ? ` (a primeira, ${reais(valorParcela(t, n, 1))})` : ''}. Coloque o valor total.` : f.vezes.value === 'mensal' ? 'Entra em todas as faturas até você encerrar.' : '';
}
document.addEventListener('input', e => { if (e.target.form?.dataset.form === 'gasto' && e.target.name !== 'fatura') ajustarGasto(['data', 'cartao'].includes(e.target.name) ? 'mudou' : 'valor'); });

/* ---------- formulários ---------- */
const campoValor = (r, c, nome = 'valor', extra = 'required') => campo(r, `<input name="${nome}" ${extra} inputmode="decimal" placeholder="0,00" value="${emReais(c)}">`);
const campoDuas = (r, nome, q) => `<div class="campo" role="radiogroup" aria-label="${r}">${r}<div class="seg">${DUAS.map(k => `<label><input type="radio" name="${nome}" value="${k}" ${k === q ? 'checked' : ''}><span>${NOMES[k]}</span></label>`).join('')}</div></div>`;
const deQuemE = () => v.finDe === 'casal' ? eu : v.finDe;
const diaDoMes = () => v.mes === mesAgora() ? hoje() : v.mes + '-01';
function formGasto(id, cartao) {
  const g = itens[id]?.dados || { quem: v.finDe, data: cartao ? hoje() : diaDoMes(), pagador: deQuemE(), cartao }, cs = cartoes().filter(c => !c.dados.parado || c.id === g.cartao), assina = id && g.cartao && g.mensal;
  abrir(id ? 'Editar gasto' : 'Novo gasto', `<form data-form="gasto" data-id="${esc(id || '')}">${campo('Com o quê', `<input name="nome" required maxlength="100" placeholder="Padaria, Uber, cinema…" value="${esc(g.nome)}">`)}<div class="dupla">${campoValor('Valor (R$)', assina ? valorMes(g, v.mes) : g.valor)}${campo('Dia', `<input name="data" type="date" required value="${esc(g.data)}">`)}</div>
    ${cs.length ? campo('Como pagou', `<select name="cartao"><option value="">Pix, débito ou dinheiro</option>${cs.map(c => `<option value="${esc(c.id)}" ${c.id === g.cartao ? 'selected' : ''}>Cartão ${esc(c.dados.nome)}</option>`).join('')}</select>`) : ''}
    <div id="no-cartao" hidden><div class="dupla">${campo('Parcelas', `<select name="vezes"><option value="1">À vista</option>${Array.from({ length: 35 }, (_, k) => `<option value="${k + 2}" ${!g.mensal && g.vezes === k + 2 ? 'selected' : ''}>${k + 2}x</option>`).join('')}<option value="mensal" ${g.mensal ? 'selected' : ''}>Todo mês</option></select>`)}${campo('Primeira fatura', '<select name="fatura"></select>')}</div><p class="dica" id="parcela-cartao"></p>${assina ? `<div id="campo-vale">${campoVale(v.mes)}</div>` : ''}</div>
    ${campoCat(g.cat || 'mercado')}${campoQuem(g.quem)}
    <div class="campo" id="quem-pagou" role="radiogroup" aria-label="Quem pagou">Quem pagou<div class="seg">${PAGADORES.map(([k, n]) => `<label><input type="radio" name="pagador" value="${k}" ${k === (g.pagador || deQuemE()) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>${rodape(id, assina ? `<button type="button" class="botao leve" data-acao="encerrar-assinatura" data-id="${esc(id)}">${g.ate ? 'Voltar a cobrar todo mês' : `Encerrar: ${mesAno(v.mes + '-01')} é a última`}</button><button type="button" class="botao perigo" data-acao="apagar" data-id="${esc(id)}">Apagar de todas as faturas</button>` : '')}</form>`);
  ajustarGasto('abrir');
}
function formEntrada(id) {
  const e = itens[id]?.dados || { quem: deQuemE(), data: diaDoMes(), mensal: true }, repete = id && e.mensal;
  abrir(id ? 'Editar entrada' : 'Nova entrada', `<form data-form="entrada" data-id="${esc(id || '')}">${campo('O quê', `<input name="nome" required maxlength="100" placeholder="Salário, bolsa, estágio…" value="${esc(e.nome)}">`)}<div class="dupla">${campoValor('Valor que cai na conta', repete ? valorMes(e, v.mes) : e.valor)}${campo('Dia', `<input name="data" type="date" required value="${esc(e.data)}">`)}</div>${repete ? campoVale(v.mes) : ''}${campoDuas('De quem', 'quem', e.quem)}
    <label class="opcao"><input type="checkbox" name="mensal" ${e.mensal ? 'checked' : ''}><span>Entra todo mês</span></label>${campo('Até quando (opcional)', `<input name="ate" type="date" value="${esc(e.ate)}">`)}${rodape(id)}</form>`);
}
function formMeta(id, reserva) {
  const m = itens[id]?.dados || { quem: v.finDe, reserva: reserva !== undefined, nome: reserva !== undefined ? 'Reserva de emergência' : '', alvo: +reserva || 0 }, inv = lista('investimento');
  abrir(id ? 'Editar meta' : 'Nova meta', `<form data-form="meta" data-id="${esc(id || '')}"><input type="hidden" name="reserva" value="${m.reserva ? 1 : ''}">${campo('Meta', `<input name="nome" required maxlength="60" placeholder="Viagem, notebook, casa…" value="${esc(m.nome)}">`)}<div class="dupla">${campoValor('Quanto querem juntar', m.alvo, 'alvo')}${campo('Até quando (opcional)', `<input name="prazo" type="date" value="${esc(m.prazo)}">`)}</div>${campoQuem(m.quem)}
    ${inv.length ? campo('Acompanhar por', `<select name="invest"><option value="">O que eu for anotando aqui</option>${inv.map(i => `<option value="${esc(i.id)}" ${i.id === m.invest ? 'selected' : ''}>O valor de ${esc(i.dados.nome)}</option>`).join('')}</select>`) : ''}${rodape(id, `<button type="button" class="botao perigo" data-acao="apagar-guardado" data-id="${esc(id)}">Apagar meta</button>`)}</form>`);
}
function formAporte(id) {
  const inv = itens[id].tipo === 'investimento', l = aportes(id).sort((a, b) => b.dados.criado - a.dados.criado);
  abrir(esc(itens[id].dados.nome), `<form data-form="aporte" data-id="${esc(id)}"><div class="campo" role="radiogroup" aria-label="O que fazer"><div class="seg">${[['mais', inv ? 'Aplicar' : 'Guardar'], ['menos', inv ? 'Resgatar' : 'Retirar']].map(([k, n], j) => `<label><input type="radio" name="sinal" value="${k}" ${j ? '' : 'checked'}><span>${n}</span></label>`).join('')}</div></div><div class="dupla">${campoValor('Valor (R$)', 0)}${campo('Dia', `<input name="data" type="date" required max="${hoje()}" value="${hoje()}">`)}</div>${campoDuas('Quem', 'por', deQuemE())}${rodape()}</form>
    ${l.length ? `<p class="sub">Histórico</p>${l.map(a => `<div class="linha"><span class="corpo">${a.dados.valor < 0 ? 'Saiu' : 'Entrou'}<small>${fmt(a.dados.data, { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${NOMES[a.dados.por]}</small></span><b class="valor">${reais(Math.abs(a.dados.valor))}</b><button class="ico" data-acao="apagar" data-id="${esc(a.id)}" aria-label="Apagar">${ic('fechar')}</button></div>`).join('')}` : ''}`);
}
function formInvest(id) {
  const i = itens[id]?.dados || { quem: v.finDe, classe: 'cdb' }, onde = [...new Set(lista('investimento').map(x => x.dados.onde))];
  abrir(id ? 'Editar investimento' : 'Novo investimento', `<form data-form="investimento" data-id="${esc(id || '')}">${campo('Nome', `<input name="nome" required maxlength="80" placeholder="Tesouro Selic 2031" value="${esc(i.nome)}">`)}${campo('Onde está (banco ou corretora)', `<input name="onde" required maxlength="50" list="lista-onde" autocomplete="off" value="${esc(i.onde)}"><datalist id="lista-onde">${onde.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`)}
    ${campo('Tipo', `<select name="classe">${Object.entries(CLASSES).map(([k, [n]]) => `<option value="${k}" ${k === i.classe ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}${id ? '' : `<div class="dupla">${campoValor('Quanto aplicou', 0, 'posto')}${campoValor('Quanto vale hoje', 0, 'agora', '')}</div>`}${campo('Vencimento (opcional)', `<input name="vence" type="date" value="${esc(i.vence)}">`)}${campoQuem(i.quem)}${rodape(id, `<button type="button" class="botao perigo" data-acao="apagar-guardado" data-id="${esc(id)}">Apagar investimento</button>`)}</form>`);
}
function verInvest(id) {
  const i = itens[id];
  abrir(esc(i.dados.nome), `<form data-form="saldo" data-id="${esc(id)}">${campoValor('Quanto vale hoje (R$)', valorAgora(i))}<p class="dica">Veja o saldo no aplicativo do banco ou da corretora.</p><p class="erro" role="alert"></p><button class="botao">Atualizar valor</button></form><button class="botao leve" data-acao="aporte" data-id="${esc(id)}">Aplicar ou resgatar</button><button class="botao leve" data-acao="invest" data-id="${esc(id)}">Editar dados</button>`);
}
Object.assign(ACOES, {
  'fin-de': b => { v.finDe = b.dataset.q; desenhar(); }, 'fin-ver': b => verFin(b.dataset.k), 'fin-mes': b => { v.mes = b.dataset.m; desenhar(); scrollTo({ top: 0, behavior: 'smooth' }); },
  lancar: () => abrir('Adicionar', [['novo-gasto', 'Gasto já pago'], ['novo-boleto', 'Conta, boleto ou compra parcelada'], ['nova-entrada', 'Dinheiro que entrou'], ['novo-cartao', 'Cartão de crédito'], ['nova-meta', 'Meta'], ['novo-invest', 'Investimento']].map(([a, n]) => `<button class="botao leve" data-acao="${a}">${n}</button>`).join('')),
  boleto: b => itens[b.dataset.id].dados.cartao ? verFatura(b.dataset.id, v.mes) : formBoleto(b.dataset.id),
  'novo-cartao': () => formCartao(), 'editar-cartao': b => formCartao(b.dataset.id), fatura: b => verFatura(b.dataset.id, b.dataset.m), 'compra-cartao': b => formGasto(undefined, b.dataset.id),
  'fatura-paga': b => { const { id, mes } = b.dataset, tinha = itens[id].dados.pagos?.[mes]; ACOES.pagar(b); if (tinha || itens[id].dados.pagador) verFatura(id, mes); },
  'parar-cartao': b => { // sem compras novas, os lembretes param depois da última parcela
    const { id } = b.dataset, d = itens[id].dados, ult = lista('gasto').filter(i => i.dados.cartao === id).map(({ dados: g }) => g.mensal ? g.ate || '9999-12' : mesMais(g.fatura, (g.vezes || 1) - 1)).sort().at(-1);
    if (!d.parado && ult === '9999-12') return avisar('Encerre antes as cobranças de todo mês deste cartão.');
    mudar(id, d.parado ? { parado: false, mensal: true, parcelas: 1 } : { parado: true, mensal: false, parcelas: Math.max(1, mesesEntre(d.vence, ult) + 1) }); folha.close();
  },
  'encerrar-assinatura': b => { const g = itens[b.dataset.id].dados; mudar(b.dataset.id, { ate: g.ate ? '' : v.mes }); folha.close(); avisar(g.ate ? 'Volta a entrar todo mês.' : 'Encerrada. As faturas passadas continuam.'); },
  'novo-gasto': () => formGasto(), gasto: b => formGasto(b.dataset.id), 'nova-entrada': () => formEntrada(), entrada: b => formEntrada(b.dataset.id),
  'nova-meta': b => formMeta(undefined, b.dataset.reserva), meta: b => formMeta(b.dataset.id), aporte: b => formAporte(b.dataset.id), 'novo-invest': () => formInvest(), invest: b => formInvest(b.dataset.id), 'ver-invest': b => verInvest(b.dataset.id),
  'apagar-guardado': b => { const id = b.dataset.id; if (!confirm('Apagar com todo o histórico? Também some do celular da outra pessoa.')) return; for (const a of aportes(id)) itens[a.id] = { ...a, dados: {}, apagado: true, versao: novoId(), sujo: true }; apagar(id); folha.close(); },
  'acertar-mes': () => { const s = acertoDoMes(v.mes), de = s > 0 ? 'isabella' : 'kelly'; if (s && confirm(`Marcar que ${NOMES[de]} já passou ${reais(Math.abs(s))}?`)) salvar('acerto', { de, valor: Math.abs(s), mes: v.mes, data: hoje() }); },
  divisao: () => { const d = itens.divisao?.dados || {}, m = d.modo || 'meio'; abrir('Dividir as contas do casal', `<form data-form="divisao">${[['meio', 'Meio a meio', 'Cada uma paga metade.'], ['renda', 'Pelo que cada uma ganha', 'Quem ganha mais paga uma parte maior. Usa as entradas do mês.'], ['livre', 'Escolher a porcentagem', 'Vocês combinam.']].map(([k, n, x]) => `<label class="opcao"><input type="radio" name="modo" value="${k}" ${k === m ? 'checked' : ''}><span>${n}<small>${x}</small></span></label>`).join('')}${campo('Parte de Kelly (%), se for escolher', `<input name="kelly" type="number" inputmode="numeric" min="0" max="100" value="${d.kelly ?? 50}">`)}<p class="dica">Vale de ${mesAno(mesAgora() + '-01').toLowerCase()} em diante. Os meses anteriores não mudam.</p>${rodape()}</form>`); },
  limites: () => { const l = itens['orcamento-' + v.finDe]?.dados.limites || {}; abrir('Limites por mês', `<form data-form="limites" data-id="${v.finDe}"><p class="dica">Deixe em branco o que não quiser acompanhar.</p>${Object.entries(CATS).map(([k, [n]]) => campoValor(n, l[k], k, '')).join('')}${rodape()}</form>`); },
});
Object.assign(ENVIOS, {
  cartao(f, id) {
    const fecha = +f.fecha, vence = +f.vence, limite = f.limite.trim() ? lerValor(f.limite) : 0, d = itens[id]?.dados; if (![fecha, vence].every(x => Number.isInteger(x) && x >= 1 && x <= 31)) throw 'Os dias vão de 1 a 31.';
    if (fecha === vence) throw 'O fechamento e o vencimento são em dias diferentes.';
    let m = d ? d.vence.slice(0, 7) : mesAgora(); while (+diaNoMes(m, vence).slice(8) !== vence) m = mesMais(m, -1);   // começa num mês que tenha esse dia
    salvar('boleto', { valor: 0, cat: 'outros', codigo: '', mensal: true, parcelas: 1, pagos: {}, ...d, nome: f.nome.trim(), quem: f.quem, pagador: f.quem === 'casal' ? '' : f.quem, vence: diaNoMes(m, vence), cartao: { fecha, vence, limite } }, id);
  },
  gasto(f, id) {
    if (f.cartao) {
      const valor = lerValor(f.valor), mensal = f.vezes === 'mensal', vezes = mensal ? 1 : +f.vezes, d = itens[id]?.dados; if (valor < vezes) throw 'O valor é pequeno demais para esse número de parcelas.';
      salvar('gasto', { nome: f.nome.trim(), valor, data: f.data, cat: f.cat, quem: f.quem, pagador: '', cartao: f.cartao, fatura: f.fatura, vezes, mensal, ...(mensal && d?.mensal ? { ...comValor(d, valor, f.vale, v.mes), ate: d.ate || '' } : {}) }, id);
      return avisar(`${itens[f.cartao].dados.nome}: entrou na fatura de ${fmt(f.fatura + '-01', { month: 'long' })}.`);
    }
    salvar('gasto', { nome: f.nome.trim(), valor: lerValor(f.valor), data: f.data, cat: f.cat, quem: f.quem, pagador: f.pagador }, id);
  },
  entrada(f, id) { if (f.mensal && f.ate && f.ate < f.data) throw 'O fim é antes do começo.'; salvar('entrada', { nome: f.nome.trim(), valor: lerValor(f.valor), data: f.data, quem: f.quem, mensal: !!f.mensal, ate: f.mensal ? f.ate : '', ...(f.mensal && itens[id]?.dados.mensal ? comValor(itens[id].dados, lerValor(f.valor), f.vale, v.mes) : {}) }, id); },
  meta(f, id) { salvar('meta', { nome: f.nome.trim(), alvo: lerValor(f.alvo), prazo: f.prazo, quem: f.quem, reserva: !!f.reserva, invest: f.invest || '' }, id); },
  aporte(f, id) {
    const n = lerValor(f.valor), tem = itens[id].tipo === 'investimento' ? valorAgora(itens[id]) : guardadoMeta(itens[id]); if (f.sinal === 'menos' && n > tem) throw `Só tem ${reais(tem)} aqui.`;
    if (f.data > hoje()) throw 'Escolha hoje ou um dia que já passou.';
    salvar('aporte', { alvo: id, valor: f.sinal === 'menos' ? -n : n, data: f.data, por: f.por, criado: Date.now() });
  },
  investimento(f, id) {
    const d = { nome: f.nome.trim(), onde: f.onde.trim(), classe: f.classe, vence: f.vence, quem: f.quem }; if (!d.onde) throw 'Diga onde está.';
    if (id) return mudar(id, d);
    const posto = lerValor(f.posto), agora = f.agora ? lerValor(f.agora, true) : posto, novo = novoId(), t = Date.now();
    salvar('investimento', { ...d, hist: { [mesAgora()]: { v: agora, em: t } } }, novo); salvar('aporte', { alvo: novo, valor: posto, data: hoje(), por: d.quem === 'casal' ? eu : d.quem, criado: t, inicial: true });
  },
  saldo(f, id) { mudar(id, { hist: { ...itens[id].dados.hist, [mesAgora()]: { v: lerValor(f.valor, true), em: Date.now() } } }); },
  divisao(f) { const k = +f.kelly; if (f.modo === 'livre' && !(k >= 0 && k <= 100)) throw 'A parte vai de 0 a 100%.';
    const d = itens.divisao?.dados?.modo ? itens.divisao.dados : null, ate = mesMais(mesAgora(), -1), antes = [...(d?.antes || [])];
    if ((d || lista('acerto').length) && !antes.some(x => x.ate === ate)) antes.push({ ate, modo: d?.modo || 'meio', kelly: d?.kelly ?? 50 });
    salvar('divisao', { modo: f.modo, kelly: k, antes }, 'divisao'); },
  limites(f, q) { const limites = {}; for (const c in CATS) if (f[c]?.trim()) limites[c] = lerValor(f[c]); salvar('orcamento', { quem: q, limites }, 'orcamento-' + q); },
});
