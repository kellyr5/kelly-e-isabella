'use strict';
/* Agenda por horário: compromissos, aulas, tarefas, contas e datas numa tela só. */
const VISOES = { lista: 'Programação', dia: 'Dia', tres: '3 dias', semana: 'Semana', mes: 'Mês' };
const CAMADAS = { kelly: 'Kelly', isabella: 'Isabella', casal: 'Casal', aulas: 'Aulas', tarefas: 'Tarefas', contas: 'Contas a pagar', datas: 'Datas e feriados', livre: 'Tempo livre das duas' };
Object.assign(v, { visao: ler('visao', 'dia'), camadas: { ...Object.fromEntries(Object.keys(CAMADAS).map(k => [k, true])), ...ler('camadas', {}) } });
if (!(v.visao in VISOES)) v.visao = 'dia';
// A tela de Aulas usa a mesma agenda, só com as aulas (e, em Juntas, também os compromissos)
const naAula = () => v.aba === 'aulas', juntas = () => naAula() && deQuem() === 'juntas', visaoAgora = () => naAula() ? visaoAula() : v.visao;
const camadasAgora = () => !naAula() ? v.camadas : juntas() ? { kelly: true, isabella: true, casal: true, aulas: true } : { [deQuem()]: true, aulas: true, datas: true, semEventos: true };
function mudarVisao(x) { if (naAula()) gravar('aulaVisao', v.aulaVisao = x); else gravar('visao', v.visao = x); v.mesAberto = false; rolagemDe = ''; }
const escolheVisao = () => `<select id="ag-visao" aria-label="Como ver">${Object.entries(VISOES).map(([k, n]) => `<option value="${k}" ${k === v.visao ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const HORA = 56;   // altura de uma hora, em pixels
const agoraMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

/* ---------- o que tem em cada dia ---------- */
function tarefaNoDia(t, d) {
  if (d < t.data) return false; if (d === t.data) return true;
  const s = data(d).getDay(); return t.repete === 'diaria' || t.repete === 'uteis' && s > 0 && s < 6 || t.repete === 'semanal' && s === data(t.data).getDay();
}
function agendaDe(ini, fim, c = camadasAgora()) { // dia -> itens; os sem horário têm ini indefinido
  const dias = new Map(); for (let d = ini; d <= fim; d = somaDias(d, 1)) dias.set(d, []);
  const por = (d, x) => dias.get(d)?.push(x);
  if (c.datas) for (const x of comemorativas(ini, fim)) if (x.feriado || !naAula()) por(x.d, { tipo: 'data', titulo: x.nome, sub: x.feriado ? 'Feriado nacional' : 'Data comemorativa', quem: 'casal' });
  for (const o of ocorrencias(ini, fim)) {
    if (c.semEventos && !o.e.prova) continue;   // em Aulas, dos compromissos só entram provas e trabalhos
    if (!c[o.e.quem in NOMES ? o.e.quem : 'casal']) continue;
    const x = { tipo: 'evento', id: o.id, dia: o.d, titulo: o.e.titulo, quem: o.e.quem, acao: 'evento', prova: o.e.prova, feito: !!o.e.feito };
    if (o.e.prova === 'trabalho') { por(o.d, { ...x, sub: o.e.feito ? 'Entregue' : `Entrega${o.e.hora ? ` até ${o.e.hora}` : ''}` }); continue; }
    if (o.f > o.d || !o.e.hora) for (let d = o.d < ini ? ini : o.d; d <= o.f && d <= fim; d = somaDias(d, 1)) por(d, { ...x, sub: o.f > o.d ? `${fmt(o.d, { day: '2-digit', month: '2-digit' })} a ${fmt(o.f, { day: '2-digit', month: '2-digit' })}${o.e.hora ? `, às ${o.e.hora}` : ''}` : 'Dia inteiro' });
    else { const m = minutos(o.e.hora); por(o.d, { ...x, ini: m, fim: o.e.fim ? minutos(o.e.fim) : Math.min(1440, m + 60) }); }
  }
  for (const [d, l] of dias) {
    if (c.aulas) { // dia sem aula: aparece uma vez só, mesmo que valha para as duas
      const fs = ['kelly', 'isabella'].filter(q => c[q] && temAula(semestre(q), d)).map(q => ({ q, n: folgaDe(semestre(q), d) })).filter(x => x.n);
      fs.filter((x, k) => fs.findIndex(y => y.n === x.n) === k).forEach(x => l.push({ tipo: 'data', id: x.q, dia: d, titulo: x.n, sub: 'Sem aula', quem: fs.length > 1 ? 'casal' : x.q, acao: 'folga-ver' }));
    }
    if (c.aulas) for (const q of ['kelly', 'isabella']) if (c[q]) { const s = semestre(q); if (!s || temAula(s, d)) for (const i of aulasNoDia(q, d)) { const estado = s ? estadoAula(i, d, s) : estadoAula(i, d, {}) === 'sem' ? 'sem' : ''; if (estado !== 'sem' || itens[chavePresenca(i.id, d)]?.dados.s === 'sem') l.push({ tipo: 'aula', estado, nula: estado === 'sem', id: i.id, dia: d, titulo: i.dados.nome, quem: q, acao: 'aula-dia-ver', ini: minutos(i.dados.ini), fim: minutos(i.dados.fim) }); } }
    if (c.tarefas) for (const i of lista('tarefa')) { const t = i.dados; if (!c[t.quem]) continue;
      const atrasada = d === hoje() && !t.repete && t.data < d && !t.feitos?.[t.data]; if (!atrasada && !tarefaNoDia(t, d)) continue;
      const dia = atrasada ? t.data : d; l.push({ tipo: 'tarefa', id: i.id, dia, titulo: t.titulo, quem: t.quem, acao: 'tarefa', feito: !!t.feitos?.[dia], sub: atrasada ? `Atrasada, era ${fmt(t.data, { day: '2-digit', month: '2-digit' })}` : 'Tarefa', atrasada, ...(t.hora && !atrasada && { ini: minutos(t.hora), fim: t.fim ? minutos(t.fim) : Math.min(1440, minutos(t.hora) + 30) }) }); }
  }
  if (c.datas && !naAula()) for (const i of lista('documento')) if (i.dados.vence && c[i.dados.quem]) por(i.dados.vence, { tipo: 'conta', id: i.id, titulo: i.dados.nome, sub: 'Documento vence', quem: i.dados.quem, acao: 'doc', dia: i.dados.vence });
  if (c.contas) for (let m = ini.slice(0, 7); m <= fim.slice(0, 7); m = mesMais(m, 1)) for (const x of boletosDoMes(m)) if (c[x.b.quem]) por(x.vence, { tipo: 'conta', id: x.id, titulo: x.b.nome, sub: `${x.pago ? 'Paga' : 'Vence'} · ${reais(x.valor)}`, quem: x.b.quem, acao: 'conta-ver', dia: x.vence, feito: x.pago });
  for (const l of dias.values()) l.sort((a, b) => (a.ini ?? -1) - (b.ini ?? -1) || (b.fim || 0) - (a.fim || 0));
  return dias;
}
// Itens ao mesmo tempo dividem a largura; quem tem espaço livre à direita ocupa
function lado(l) {
  const bate = (a, b) => a.ini < b.fim && b.ini < a.fim, saida = []; let grupo = [], ate = -1;
  const fechar = () => {
    const cols = []; for (const x of grupo) { let k = cols.findIndex(c => c.at(-1).fim <= x.ini); if (k < 0) k = cols.push([]) - 1; cols[k].push(x); x.col = k; }
    for (const x of grupo) { let n = 1; while (x.col + n < cols.length && !cols[x.col + n].some(y => bate(x, y))) n++; saida.push({ x, esq: x.col / cols.length * 100, larg: n / cols.length * 100 }); }
    grupo = [];
  };
  for (const x of l.map(x => ({ ...x, fim: Math.max(x.fim, x.ini + 25) })).sort((a, b) => a.ini - b.ini || b.fim - a.fim)) { if (grupo.length && x.ini >= ate) { fechar(); ate = -1; } grupo.push(x); ate = Math.max(ate, x.fim); }
  if (grupo.length) fechar();
  return saida;
}

function ladoDuas(l) { // em Juntas, Kelly fica sempre à esquerda e Isabella à direita
  const casal = l.filter(x => x.quem === 'casal'); if (casal.some(c => l.some(x => x !== c && x.ini < c.fim && c.ini < x.fim))) return lado(l);
  return [...lado(casal), ...['kelly', 'isabella'].flatMap((q, k) => lado(l.filter(x => x.quem === q)).map(o => ({ x: o.x, esq: k * 50 + o.esq / 2, larg: o.larg / 2 })))];
}

// Cada uma no seu lado quando as duas têm horário no dia. Na semana a coluna é estreita: só divide o que acontece ao mesmo tempo
const temDuas = (l, n) => juntas() || n < 7 && ['kelly', 'isabella'].every(q => l.some(x => x.ini !== undefined && x.quem === q));
/* ---------- telas ---------- */
const classeItem = x => `item ${x.tipo} ${x.quem in NOMES ? x.quem : 'casal'} ${x.feito ? 'feito' : ''} ${x.estado && (x.nula || naAula() && !juntas()) ? 'e-' + x.estado : ''}`;
const quemAgenda = () => { const l = [['kelly', 'Kelly'], ['isabella', 'Isabella'], ['casal', 'Casal'], ['livre', juntas() ? 'Livres juntas' : 'Livres']].filter(([k]) => k !== 'livre' || visaoAgora() !== 'mes' || !juntas()), d = ([k, n]) => `<i></i>${n}`; return juntas() ? `<div class="quem-ag">${l.map(x => `<span class="${x[0]}">${d(x)}</span>`).join('')}</div>`
  : `<div class="quem-ag" id="quem-ag" role="group" aria-label="Mostrar na agenda">${l.map(x => `<button class="${x[0]}" data-acao="camada" data-k="${x[0]}" aria-pressed="${!!v.camadas[x[0]]}">${d(x)}</button>`).join('')}<button data-acao="camadas" aria-label="Mais opções">${ic('menu')}</button></div>`; };
const sinal = x => x.tipo === 'tarefa' || x.prova === 'trabalho' ? (x.feito ? '✓ ' : '○ ') : { sim: '✓ ', nao: '✕ ', esquecida: '? ' }[x.estado] || '';
const LEGENDA = `<div class="legenda-aula" aria-label="Cores das aulas">${[['sim', '✓ Fui'], ['nao', '✕ Faltei'], ['esquecida', '? Sem marcar'], ['sem', 'Não teve']].map(([k, n]) => `<span class="e-${k}">${n}</span>`).join('')}</div>`;
function foraDoSemestre() { // olhando um dia fora das aulas: atalho para o começo delas
  const l = (juntas() ? ['kelly', 'isabella'] : [deQuem()]).map(semestre).filter(Boolean); if (!l.length || l.some(s => temAula(s, v.dia))) return '';
  const ini = l.map(s => s.inicio).sort()[0]; return `<button class="link ag-dica" data-acao="ir-semestre" data-dia="${ini}">${v.dia < ini ? 'As aulas começam' : 'As aulas já terminaram. Começaram'} em ${fmt(ini, { day: 'numeric', month: 'long' })}. Ir para lá</button>`;
}
const abreItem = x => x.acao ? `data-acao="${x.acao}" data-id="${esc(x.id)}" data-dia="${x.dia}"` : 'disabled';
const pilula = x => `<button class="${classeItem(x)}" ${abreItem(x)}>${sinal(x)}${esc(x.titulo)}</button>`;
const passoVisao = () => ({ lista: 7, dia: 1, tres: 3, semana: 7 })[visaoAgora()];
const primeiroDia = () => visaoAgora() === 'semana' ? somaDias(v.dia, -data(v.dia).getDay()) : v.dia;
const telaMedia = matchMedia('(min-width:760px)'); telaMedia.addEventListener('change', () => { if ($('.agenda')) desenhar(); });
const linhaLista = x => `<button class="${classeItem(x)}" ${abreItem(x)}><b>${sinal(x)}${esc(x.titulo)}</b><small>${x.ini === undefined ? esc(x.sub) : `${relogio(x.ini)} às ${relogio(x.fim)}`}${x.tipo === 'data' ? '' : ' · ' + (NOMES[x.quem] || 'Casal')}</small></button>`;
function gradeMes(d0, cheia) { // calendário do mês; cheio mostra os itens, pequeno só escolhe o dia
  const cabem = juntas() ? 3 : cheia && soUteis() ? 7 : 4, um = d0.slice(0, 8) + '01', ini = somaDias(um, -data(um).getDay()), fimMes = somaDias(somaMeses(um, 1), -1), n = Math.ceil((difDias(ini, fimMes) + 1) / 7) * 7, dias = agendaDe(ini, somaDias(ini, n - 1)), uteis = cheia && soUteis(), cab = (uteis ? ['seg', 'ter', 'qua', 'qui', 'sex'] : ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']).map(x => `<i>${x}</i>`).join('');
  if (uteis) for (const d of [...dias.keys()]) if (!util(d)) dias.delete(d);
  const cls = d => `${d === hoje() ? 'hoje' : ''} ${d.slice(0, 7) !== um.slice(0, 7) ? 'fora' : ''} ${d === v.dia ? 'sel' : ''}`, rot = (d, l) => `${fmt(d, { day: 'numeric', month: 'long' })}, ${l.length ? l.map(x => x.titulo).join(', ') : 'nada marcado'}`;
  if (cheia && !uteis && !telaMedia.matches) return `<div class="ag-mes-cel"><div class="ag-mes pontos">${cab}${[...dias].map(([d, l]) => `<button data-acao="dia" data-dia="${d}" class="${cls(d)} ${l.some(x => x.tipo === 'data') ? 'festa' : ''}" ${d === v.dia ? 'aria-current="date"' : ''} aria-label="${esc(rot(d, l))}"><b>${data(d).getDate()}</b><span>${l.filter(x => x.tipo !== 'data').slice(0, 4).map(x => `<i class="p-${x.tipo} ${x.quem in NOMES ? x.quem : 'casal'}"></i>`).join('')}</span></button>`).join('')}</div>
    <div class="ag-do-dia"><div class="cab"><h2>${maiuscula(fmt(v.dia, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2><button class="texto" data-acao="ag-dia" data-dia="${v.dia}">Ver horários</button></div>${(dias.get(v.dia) || []).map(linhaLista).join('') || '<p class="vazio">Nada marcado neste dia.</p>'}</div></div>`;
  return cheia ? `<div class="ag-mes ${uteis ? 'uteis' : ''}">${cab}${[...dias].map(([d, l]) => `<button data-acao="ag-dia" data-dia="${d}" class="${cls(d)}" aria-label="${esc(rot(d, l))}"><b>${data(d).getDate()}</b>${l.slice(0, cabem).map(x => `<span class="${classeItem(x)}">${x.tipo === 'aula' ? sinal(x) : ''}${esc(x.titulo)}</span>`).join('')}${l.length > cabem ? `<small>+${l.length - cabem}</small>` : ''}</button>`).join('')}</div>`
    : `<div class="grade ag-escolhe">${cab}${[...dias].map(([d, l]) => `<button data-acao="dia" data-dia="${d}" class="${cls(d)} ${l.some(x => x.tipo === 'data') ? 'festa' : ''} ${l.some(x => x.tipo !== 'data') ? 'tem' : ''}" aria-label="${esc(rot(d, l))}">${data(d).getDate()}</button>`).join('')}</div>`;
}
// Horário de aulas: só da primeira à última aula, e sem sábado e domingo quando não há aula neles
const soUteis = () => { const l = naAula() && !juntas() ? aulasDe(deQuem()) : []; return l.length > 0 && l.every(i => i.dados.cada === 0 ? i.dados.datas.every(util) : util2(i.dados.dia)) && !provasDe(deQuem()).some(i => !util(i.dados.data) && Math.abs(difDias(i.dados.data, v.dia)) <= 40); };   // prova no sábado traz o fim de semana de volta
const util2 = n => n > 0 && n < 6, util = d => data(d).getDay() % 6 > 0;
let regua = { h0: 0, h1: 24, px: HORA };
const alturaDe = min => (min / 60 - regua.h0) * regua.px;
function medirRegua(n, dias) { // o dia começa às 6h (7h em Aulas), a não ser que haja algo antes
  const l = [...dias.values()].flat().filter(x => x.ini !== undefined), fixas = naAula() && !juntas() ? aulasDe(deQuem()).map(i => ({ ini: minutos(i.dados.ini), fim: minutos(i.dados.fim) })) : [];
  const t = [...l, ...fixas], base = !naAula() ? [6, 24] : juntas() || !t.length ? [7, 23] : [24, 0];
  const h0 = Math.min(base[0], ...t.map(x => Math.floor(x.ini / 60))), h1 = Math.max(base[1], ...t.map(x => Math.min(24, Math.ceil(x.fim / 60))));
  return { h0, h1, px: !naAula() ? HORA : Math.max(n === 7 ? 36 : 48, Math.min(HORA, Math.floor((innerHeight - 330) / (h1 - h0)))) };
}
function gradeHoras() {
  const n = passoVisao(), ini = primeiroDia(), dias = agendaDe(ini, somaDias(ini, n - 1)), faixa = somaDias(v.dia, -data(v.dia).getDay());
  if (n === 7 && soUteis()) for (const d of [...dias.keys()]) if (!util(d)) dias.delete(d);
  const cols = dias.size, { h0, h1 } = regua = medirRegua(n, dias), verLivre = juntas() || !naAula() && v.camadas.livre, todos = !verLivre || juntas() ? dias : agendaDe(ini, somaDias(ini, n - 1), TUDO);
  const topo = n === 1 ? `<div class="ag-semana">${Array.from({ length: 7 }, (_, k) => somaDias(faixa, k)).map(d => `<button data-acao="dia" data-dia="${d}" class="${d === hoje() ? 'hoje' : ''}" ${d === v.dia ? 'aria-current="date"' : ''} aria-label="${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}"><small>${'DSTQQSS'[data(d).getDay()]}</small><b>${data(d).getDate()}</b></button>`).join('')}</div>`
    : `<div class="ag-cols ag-dias" style="--n:${cols}"><span></span>${[...dias.keys()].map(d => `<button data-acao="ag-dia" data-dia="${d}" class="${d === hoje() ? 'hoje' : ''}" aria-label="${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}"><small>${semana(d)}</small><b>${data(d).getDate()}</b></button>`).join('')}</div>`;
  const inteiros = [...dias.values()].map(l => l.filter(x => x.ini === undefined));
  return `${topo}${inteiros.some(l => l.length) ? `<div class="ag-cols ag-inteiro" style="--n:${cols}"><span></span>${inteiros.map(l => `<div>${l.map(pilula).join('')}</div>`).join('')}</div>` : ''}
    <div class="ag-rola" id="ag-rola" tabindex="0" aria-label="Horários"><div class="ag-cols ag-horas" style="--n:${cols};height:${(h1 - h0) * regua.px}px;--hora:${regua.px}px"><div class="ag-regua">${Array.from({ length: h1 - h0 - 1 }, (_, k) => h0 + k + 1).map(h => `<small style="top:${alturaDe(h * 60)}px">${p2(h)}:00</small>`).join('')}</div>${[...dias].map(([d, l]) => `<div class="ag-col ${n < 7 && temDuas(l, n) ? 'duas' : ''}" data-dia="${d}">${verLivre && (juntas() || d >= hoje()) ? livresNoDia(todos.get(d)).map(([a, b]) => `<i class="livre" style="top:${alturaDe(a)}px;height:${(b - a) / 60 * regua.px}px">${b - a >= 60 && n < 7 ? '<small>Livres</small>' : ''}</i>`).join('') : ''}${(temDuas(l, n) ? ladoDuas : lado)(l.filter(x => x.ini !== undefined)).map(({ x, esq, larg }) => `<button class="${classeItem(x)} ${n === 7 && larg < 60 && x.fim - x.ini >= 45 ? 'estreito' : ''}" ${abreItem(x)} style="top:${alturaDe(x.ini)}px;height:${(x.fim - x.ini) / 60 * regua.px - 2}px;left:${esq}%;width:calc(${larg}% - 2px)" aria-label="${esc(x.titulo)}, ${NOMES[x.quem] || 'Casal'}, ${relogio(x.ini)} às ${relogio(x.fim)}${x.estado ? ', ' + NOME_ESTADO[x.estado] : ''}">${n === 7 && larg < 60 ? sinal(x) + esc(x.titulo) : `${x.tipo === 'aula' && x.fim - x.ini >= 45 ? '' : sinal(x)}${esc(x.titulo)}${x.fim - x.ini >= 45 ? `<small>${x.tipo === 'aula' ? sinal(x) : ''}${relogio(x.ini)}${n < 3 || n < 7 && larg > 60 ? ' às ' + relogio(x.fim) : ''}</small>` : ''}`}</button>`).join('')}${d === hoje() && agoraMin() > h0 * 60 && agoraMin() < h1 * 60 ? `<i class="agora" style="top:${alturaDe(agoraMin())}px"></i>` : ''}</div>`).join('')}</div></div>`;
}
function programacao() {
  const dias = agendaDe(v.dia, somaDias(v.dia, 60)); let mes = '';
  const linhas = [...dias].filter(([d, l]) => l.length || d === hoje()).map(([d, l]) => { const m = mesAno(d), t = m === mes ? '' : `<h3>${m}</h3>`; mes = m;
    return `${t}<div class="ag-linha ${d === hoje() ? 'hoje' : ''}"><button class="ag-num" data-acao="ag-dia" data-dia="${d}" aria-label="Ver ${fmt(d, { day: 'numeric', month: 'long' })}"><small>${semana(d)}</small><b>${data(d).getDate()}</b></button><div>${l.map(linhaLista).join('') || '<p class="dica">Nada marcado para hoje.</p>'}</div></div>`; }).join('');
  return `<div class="ag-rola ag-lista" id="ag-rola">${linhas || '<p class="vazio">Nada marcado nos próximos 60 dias.</p>'}</div>`;
}
const telaAgenda = () => `<div class="agenda">${naAula() ? topoAulas() : ''}<div class="ag-topo"><button class="ag-mes-nome" data-acao="ver-mes" aria-expanded="${v.mesAberto}"><span>${maiuscula(fmt(v.dia, { month: 'long' }))}${v.dia.slice(0, 4) === hoje().slice(0, 4) ? '' : `<small>${v.dia.slice(0, 4)}</small>`}</span>${ic('depois')}</button><span class="ag-passo"><button class="ico" data-acao="ag-passo" data-n="-1" aria-label="Voltar">${ic('antes')}</button><button class="ag-hoje" data-acao="ag-hoje" aria-label="Ir para hoje">${data(hoje()).getDate()}</button><button class="ico" data-acao="ag-passo" data-n="1" aria-label="Avançar">${ic('depois')}</button></span>${naAula() ? '' : escolheVisao()}</div>${naAula() ? '' : quemAgenda()}${naAula() && foraDoSemestre() || (juntas() ? quemAgenda() : naAula() && !aulasDe(deQuem()).length ? `<p class="dica ag-dica">Toque num horário para colocar a primeira aula de ${NOMES[deQuem()]}.</p>` : naAula() && semestre(deQuem()) ? LEGENDA : '')}
  ${v.mesAberto && visaoAgora() !== 'mes' ? `<div class="ag-pequeno"><div class="nav"><button data-acao="ag-mes" data-n="-1" aria-label="Mês anterior">${ic('antes')}</button><b>${mesAno(v.dia)}</b><button data-acao="ag-mes" data-n="1" aria-label="Próximo mês">${ic('depois')}</button></div>${gradeMes(v.dia)}</div>` : ''}
  ${visaoAgora() === 'mes' ? gradeMes(v.dia, true) : visaoAgora() === 'lista' ? programacao() : gradeHoras()}<button class="mais flutua" data-acao="${naAula() && !juntas() ? 'aula-novo' : 'ag-novo'}" aria-label="Adicionar">${ic('mais')}</button></div>`;
TELAS.agenda = telaAgenda;

// Mantém a rolagem quando a sincronização redesenha; ao abrir, vai para a hora atual
let rolagemDe = '';
const desenharSemAgenda = desenhar;
desenhar = function () {
  const y = $('#ag-rola')?.scrollTop, antes = rolagemDe; desenharSemAgenda();
  const r = $('#ag-rola'); document.body.classList.toggle('na-agenda', !!$('.agenda')); if (!r) { rolagemDe = ''; return; }
  const lista = visaoAgora() === 'lista'; rolagemDe = v.aba + (lista ? 'lista' + v.dia : 'horas');
  if (y !== undefined && antes === rolagemDe) r.scrollTop = y; else if (!lista) r.scrollTop = naAula() && !juntas() ? 0 : Math.max(0, alturaDe(v.dia === hoje() ? agoraMin() - 90 : 420));
};
setInterval(() => { const a = $('.agora'); if (a) a.style.top = alturaDe(agoraMin()) + 'px'; }, 30000);
function andarAgenda(n) {
  v.dia = visaoAgora() === 'mes' ? somaMeses(v.dia, n) : somaDias(v.dia, n * passoVisao()); desenhar(); deslizar(n);
}

/* ---------- tarefas e formulários ---------- */
function formTarefa(id, dia, hora) {
  const t = itens[id]?.dados || { quem: eu, data: dia || v.dia, hora };
  const feito = !!t.feitos?.[dia];
  abrir(id ? 'Tarefa' : 'Nova tarefa', `${id ? `<button class="botao ${feito ? 'leve' : 'verde'}" data-acao="tarefa-feita" data-id="${esc(id)}" data-dia="${dia}">${feito ? 'Marcar como não feita' : 'Marcar como feita'}${t.repete ? ` em ${fmt(dia, { day: '2-digit', month: '2-digit' })}` : ''}</button>` : ''}<form data-form="tarefa" data-id="${esc(id || '')}">${campo('O que fazer', `<input name="titulo" required maxlength="120" placeholder="Academia, estudar, lavar roupa…" value="${esc(t.titulo)}">`)}
    <div class="dupla">${campo('Dia', `<input name="data" type="date" required value="${esc(t.data)}">`)}${campo('Repete', `<select name="repete">${[['', 'Não'], ['diaria', 'Todo dia'], ['uteis', 'Segunda a sexta'], ['semanal', 'Toda semana']].map(([k, n]) => `<option value="${k}" ${k === (t.repete || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}</div>
    <div class="dupla">${campo('Começa (opcional)', `<input name="hora" type="time" value="${esc(t.hora)}">`)}${campo('Termina (opcional)', `<input name="fim" type="time" value="${esc(t.fim)}">`)}</div>${campoQuem(t.quem)}${rodape(id)}</form>`);
}
Object.assign(ACOES, {
  'ag-novo': () => abrir('Adicionar na agenda', `<button class="botao leve" data-acao="ag-evento">Compromisso</button><button class="botao leve" data-acao="nova-tarefa">Tarefa ou rotina</button><button class="botao leve" data-acao="nova-prova">Prova ou trabalho</button><button class="botao leve" data-acao="nova-aula">Aula</button>`),
  'ag-evento': () => formEvento(undefined, v.dia), 'nova-tarefa': () => formTarefa(), tarefa: b => formTarefa(b.dataset.id, b.dataset.dia),
  'tarefa-feita': b => { const { id, dia } = b.dataset, f = { ...itens[id].dados.feitos }; if (f[dia]) delete f[dia]; else f[dia] = true; mudar(id, { feitos: f }); if (folha.open) folha.close(); navigator.vibrate?.(12); },
  'aula-dia-ver': b => { const i = itens[b.dataset.id], d = b.dataset.dia, s = semestre(i.dados.quem); abrir(esc(i.dados.nome), `<p class="dica">${NOMES[i.dados.quem]} · ${maiuscula(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</p>${s ? `<div id="aula-unica">${linhaAula(i, d, s, i.dados.quem)}</div><div class="materia-pct"><h3 class="grupo">Na matéria toda</h3>${resumoFreq(i.dados.quem, i.dados.nome)}</div><button class="botao leve" data-acao="materia" data-nome="${esc(i.dados.nome)}" data-q="${i.dados.quem}">Ver todos os dias</button>` : `<p>${i.dados.ini} às ${i.dados.fim}</p><p class="dica">Defina o semestre em Aulas para marcar a presença.</p>`}<button class="botao leve" data-acao="aula" data-id="${esc(i.id)}">Mudar o horário</button>`); },
  'conta-ver': b => { const i = itens[b.dataset.id]; v.mes = b.dataset.dia.slice(0, 7); v.finDe = i.dados.quem; v.fin = 'contas'; irPara('financas'); if (i.dados.cartao) verFatura(b.dataset.id, v.mes); },
  'ag-dia': b => { v.dia = b.dataset.dia; mudarVisao('dia'); desenhar(); }, 'ag-hoje': () => { const n = Math.sign(difDias(v.dia, hoje())); v.dia = hoje(); rolagemDe = ''; desenhar(); if (n) deslizar(n); },
  'ir-semestre': b => { v.dia = b.dataset.dia; rolagemDe = ''; desenhar(); deslizar(1); },
  'ag-passo': b => andarAgenda(+b.dataset.n),
  camada: b => { const k = b.dataset.k, x = $('#quem-ag').scrollLeft; v.camadas[k] = !v.camadas[k]; gravar('camadas', v.camadas); desenhar(); $('#quem-ag').scrollLeft = x; $(`#quem-ag [data-k=${k}]`).focus(); },
  'ag-mes': b => { v.dia = somaMeses(v.dia, +b.dataset.n); desenhar(); },
  camadas: () => abrir('O que aparece na agenda', Object.entries(CAMADAS).map(([k, n]) => `<label class="opcao"><input type="checkbox" name="camada" value="${k}" ${v.camadas[k] ? 'checked' : ''}><span>${n}</span></label>`).join('') + '<p class="dica">Vale só neste celular.</p>'),
});
const marcarAula = ACOES['aula-marca'];
ACOES['aula-marca'] = b => { const unica = $('#aula-unica', folha), { id, dia } = b.dataset; marcarAula(b); navigator.vibrate?.(12); if (unica && folha.open) ACOES['aula-dia-ver']({ dataset: { id, dia } }); };
ENVIOS.tarefa = (f, id) => { if (f.fim && (!f.hora || f.fim <= f.hora)) throw 'O término precisa ser depois do começo.'; salvar('tarefa', { titulo: f.titulo.trim(), data: f.data, hora: f.hora, fim: f.fim, repete: f.repete, quem: f.quem, feitos: itens[id]?.dados.feitos || {} }, id); };
document.addEventListener('change', e => {
  if (e.target.id === 'ag-visao') { mudarVisao(e.target.value); desenhar(); if (!$('.agenda')) scrollTo(0, 0); }
  if (e.target.name === 'camada') { v.camadas[e.target.value] = e.target.checked; gravar('camadas', v.camadas); desenhar(); }
});
// Tocar num horário vazio abre um compromisso naquele horário
document.addEventListener('click', e => { if (!e.target.classList?.contains('ag-col')) return; const m = Math.min(1410, Math.floor((e.clientY - e.target.getBoundingClientRect().top) / regua.px * 2) * 30 + regua.h0 * 60); const d = e.target.dataset.dia; if (naAula() && !juntas()) formAula(undefined, { dia: data(d).getDay(), desde: d, ini: relogio(m), fim: relogio(Math.min(1439, m + 110)) }); else formEvento(undefined, d, relogio(m)); });
