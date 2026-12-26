'use strict';
/* Aulas: horário de cada uma, presença e horários livres em comum. Usa as funções do app.js. */
Object.assign(DESENHOS, { aulas: '<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.500 2.200 5.500 2.200s4-.700 5.500-2.200v-4.500M21.500 9.500V15"/>' });
ABAS.aulas = 'Aulas';
const MINIMO = 75, DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], ABRE = 7 * 60, FECHA = 23 * 60;
Object.assign(v, { aulasDe: null, aulaVisao: ler('aulaVisao', 'semana'), diaAula: hoje(), diaJuntas: new Date().getDay() });
const deQuem = () => v.aulasDe || eu;
const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const relogio = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const duracao = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? p2(m % 60) : ''}`;
const aulasDe = (q, dia) => lista('aula').filter(i => i.dados.quem === q && (dia === undefined || i.dados.dia === dia)).sort((a, b) => a.dados.dia - b.dados.dia || a.dados.ini.localeCompare(b.dados.ini));
const semestre = q => { const i = itens['semestre-' + q]; return i && !i.apagado && i.dados.inicio ? i.dados : null; };
const materias = q => [...new Set(aulasDe(q).map(i => i.dados.nome))].sort((a, b) => a.localeCompare(b));
const cor = (q, nome) => 'cor' + materias(q).indexOf(nome) % 8;
const chavePresenca = (id, d) => `p-${id}-${d}`;

/* ---------- presença ---------- */
// Dia sem aula: os que foram colocados no semestre (feriado da cidade, evento) e o recesso
const folgaDe = (s, d) => s?.folgas?.find(x => x.d === d)?.n || (s?.recIni && d >= s.recIni && d <= s.recFim ? 'Recesso' : '');
// sim, nao, sem (não teve aula), esquecida (passou sem marcar: conta como falta) ou futura
function estadoAula(i, d, s) {
  const m = itens[chavePresenca(i.id, d)]; if (m && !m.apagado) return m.dados.s;
  if (folgaDe(s, d) || comemorativas(d, d).some(x => x.feriado)) return 'sem';
  const agora = new Date(); return d < hoje() || d === hoje() && agora.getHours() * 60 + agora.getMinutes() >= minutos(i.dados.fim) ? 'esquecida' : 'futura';
}
const temAula = (s, d) => !!s && d >= s.inicio && (!s.fim || d <= s.fim);
function diasDaAula(i, s, ate) { // todas as datas dessa aula no semestre
  const l = []; let d = somaDias(s.inicio, (i.dados.dia - data(s.inicio).getDay() + 7) % 7);
  for (; d <= ate; d = somaDias(d, 7)) l.push(d);
  return l;
}
function frequencia(q, nome) {
  const s = semestre(q), r = { dadas: 0, foi: 0, faltas: 0, total: 0 }; if (!s) return r;
  for (const i of aulasDe(q).filter(i => i.dados.nome === nome)) for (const d of diasDaAula(i, s, s.fim || hoje())) {
    const e = estadoAula(i, d, s), n = i.dados.n; if (e === 'sem') continue;
    r.total += n; if (e === 'futura') continue;
    r.dadas += n; if (e === 'sim') r.foi += n; else r.faltas += n;
  }
  r.pct = r.dadas ? Math.floor(r.foi / r.dadas * 1000) / 10 : null;
  if (s.fim) r.restam = Math.floor(r.total * (100 - MINIMO) / 100) - r.faltas;   // quantas faltas ainda cabem
  return r;
}
const aulas = n => `${n} aula${n === 1 ? '' : 's'}`;
function recadoFreq(r) {
  if (r.restam < 0) return ['ruim', `Passou do limite de faltas por ${aulas(-r.restam)}: não dá mais para chegar a ${MINIMO}%.`];
  if (r.pct === null) return ['', 'Nenhuma aula dada ainda.'];
  if (r.pct < MINIMO) return ['ruim', `Abaixo de ${MINIMO}% agora.${r.restam >= 0 ? ` Ainda dá para recuperar: pode faltar só mais ${aulas(r.restam)}.` : ''}`];
  if (r.restam === 0) return ['alerta', 'No limite: não pode mais faltar.'];
  return [r.restam <= 2 || r.pct < MINIMO + 5 ? 'alerta' : 'bom', r.restam > 0 ? `Pode faltar mais ${aulas(r.restam)}.` : 'Coloque o fim do semestre para saber quantas faltas ainda cabem.'];
}
const NOME_ESTADO = { sim: 'Presença', nao: 'Falta', sem: 'Não teve aula', esquecida: 'Sem marcar: conta como falta', futura: 'Ainda vai acontecer' };
const botoesPresenca = (i, d, e) => `<div class="presenca" role="group" aria-label="Presença em ${esc(i.dados.nome)}">${[['sim', 'Fui'], ['nao', 'Faltei'], ['sem', 'Não teve']].map(([k, n]) => `<button type="button" class="${k}" data-acao="aula-marca" data-id="${esc(i.id)}" data-dia="${d}" data-s="${k}" aria-pressed="${e === k || k === 'nao' && e === 'esquecida'}" ${e === 'futura' && k !== 'sem' && d > hoje() ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
const linhaAula = (i, d, s, q) => { const e = estadoAula(i, d, s); return `<div class="aula"><div class="aula-cab"><i class="ponto ${cor(q, i.dados.nome)}"></i><span class="corpo"><b>${esc(i.dados.nome)}</b><small class="${e === 'esquecida' ? 'atraso' : ''}">${i.dados.ini} às ${i.dados.fim} · ${aulas(i.dados.n)} · ${NOME_ESTADO[e]}</small></span></div>${botoesPresenca(i, d, e)}</div>`; };
function cartaoDia(q) {
  const s = semestre(q), d = v.diaAula, l = aulasDe(q, data(d).getDay()), titulo = d === hoje() ? 'Hoje' : d === somaDias(hoje(), -1) ? 'Ontem' : maiuscula(fmt(d, { weekday: 'long' }));
  const corpo = !s ? `<p class="vazio">Coloque o começo do semestre para contar as presenças. Aula que passar sem marcar vira falta.</p><button class="botao" data-acao="semestre">Definir o semestre</button>`
    : `<div class="nav"><button data-acao="aula-dia" data-n="-1" aria-label="Dia anterior">${ic('antes')}</button><b>${titulo}, ${fmt(d, { day: 'numeric', month: 'long' })}</b><button data-acao="aula-dia" data-n="1" aria-label="Próximo dia">${ic('depois')}</button></div>
      ${!temAula(s, d) ? '<p class="vazio">Fora do semestre.</p>' : l.length ? l.map(i => linhaAula(i, d, s, q)).join('') : '<p class="vazio">Nenhuma aula neste dia.</p>'}${d === hoje() ? '' : '<button class="link" data-acao="aula-hoje">Voltar para hoje</button>'}`;
  return `<section class="cartao">${cab('check', 'Presença')}${corpo}</section>`;
}
// Presença e falta em porcentagem das aulas que já aconteceram; as duas sempre somam 100%
const porcento = x => x === null ? '–' : `${String(x).replace('.', ',')}%`;
function resumoFreq(q, n, titulo) {
  const r = frequencia(q, n), [tipo, texto] = recadoFreq(r), falta = r.pct === null ? null : Math.round((100 - r.pct) * 10) / 10;
  return `<span class="resumo ${tipo}">${titulo ? `<span class="freq-topo"><i class="ponto ${cor(q, n)}"></i><b>${esc(n)}</b></span>` : ''}
    <span class="freq-pct"><span class="foi"><strong>${porcento(r.pct)}</strong> presença<small>${aulas(r.foi)}</small></span><span class="faltou"><strong>${porcento(falta)}</strong> falta<small>${aulas(r.faltas)}</small></span></span>
    <span class="barra-freq ${r.dadas ? 'tem' : ''}"><i style="width:${r.pct ?? 0}%"></i></span><small class="recado">${texto}</small></span>`;
}
function cartaoFreq(q) {
  const s = semestre(q), m = materias(q); if (!s || !m.length) return '';
  return `<section class="cartao">${cab('aulas', 'Por matéria')}<p class="dica">Mínimo de ${MINIMO}% em cada matéria. Toque para ver e corrigir os dias.</p>${m.map(n => `<button class="freq" data-acao="materia" data-nome="${esc(n)}" data-q="${q}">${resumoFreq(q, n, true)}</button>`).join('')}
    <button class="link" data-acao="semestre">Semestre: ${fmt(s.inicio, { day: '2-digit', month: '2-digit' })}${s.fim ? ' a ' + fmt(s.fim, { day: '2-digit', month: '2-digit', year: 'numeric' }) : ' (sem fim definido)'} · mudar</button></section>`;
}
function verMateria(nome, q = deQuem()) {
  const s = semestre(q), topo = folha.open ? $('.folha')?.parentElement.scrollTop : 0;
  const l = aulasDe(q).filter(i => i.dados.nome === nome).flatMap(i => diasDaAula(i, s, s.fim && s.fim < hoje() ? s.fim : hoje()).map(d => ({ i, d }))).sort((a, b) => b.d.localeCompare(a.d) || b.i.dados.ini.localeCompare(a.i.dados.ini));
  abrir(esc(nome), `<div id="materia" data-nome="${esc(nome)}" data-q="${q}">${resumoFreq(q, nome)}${l.map(({ i, d }) => { const e = estadoAula(i, d, s); return `<div class="aula"><div class="aula-cab"><span class="corpo"><b>${maiuscula(semana(d))}, ${fmt(d, { day: '2-digit', month: '2-digit' })}</b><small class="${e === 'esquecida' ? 'atraso' : ''}">${i.dados.ini} às ${i.dados.fim} · ${NOME_ESTADO[e]}</small></span></div>${botoesPresenca(i, d, e)}</div>`; }).join('') || '<p class="vazio">Nenhuma aula até hoje.</p>'}</div>`);
  folha.scrollTop = topo;
}

/* ---------- horário da semana ---------- */
function cartaoSemana(q) {
  const l = aulasDe(q); if (!l.length) return `<section class="cartao">${cab('agenda', 'Horário da semana', 'nova-aula', 'Nova aula')}<p class="vazio">Coloque aqui as aulas de ${NOMES[q]}.</p></section>`;
  const ini = Math.floor(Math.min(...l.map(i => minutos(i.dados.ini))) / 60) * 60, fim = Math.ceil(Math.max(...l.map(i => minutos(i.dados.fim))) / 60) * 60, dias = [1, 2, 3, 4, 5, 6, 0].filter(d => d && d < 6 || l.some(i => i.dados.dia === d)), pos = m => (m - ini) / (fim - ini) * 100;
  const horas = Array.from({ length: (fim - ini) / 60 + 1 }, (_, k) => ini + k * 60);
  return `<section class="cartao">${cab('agenda', 'Horário da semana', 'nova-aula', 'Nova aula')}<div class="semana" style="--dias:${dias.length}"><span></span>${dias.map(d => `<b>${DIAS[d].slice(0, 3)}</b>`).join('')}
    <div class="regua" style="height:${(fim - ini) * .62}px">${horas.map(h => `<small style="top:${pos(h)}%">${h / 60}h</small>`).join('')}</div>${dias.map(d => `<div class="coluna">${l.filter(i => i.dados.dia === d).map(i => `<button class="bloco ${cor(q, i.dados.nome)}" data-acao="aula" data-id="${esc(i.id)}" style="top:${pos(minutos(i.dados.ini))}%;height:${pos(minutos(i.dados.fim)) - pos(minutos(i.dados.ini))}%" aria-label="${esc(i.dados.nome)}, ${DIAS[d]}, ${i.dados.ini} às ${i.dados.fim}. Editar">${esc(i.dados.nome)}<small>${i.dados.ini}</small></button>`).join('')}</div>`).join('')}</div><p class="dica">Toque numa aula para mudar.</p></section>`;
}
function formAula(id, novo) {
  const a = itens[id]?.dados || { quem: DUAS.includes(deQuem()) ? deQuem() : eu, dia: 1, ini: '', fim: '', nome: '', ...novo };
  abrir(id ? 'Editar aula' : 'Nova aula', `<form data-form="aula" data-id="${esc(id || '')}">${campo('Matéria', `<input name="nome" required maxlength="40" list="lista-materias" autocomplete="off" placeholder="Cálculo 1" value="${esc(a.nome)}"><datalist id="lista-materias">${materias(a.quem).map(m => `<option value="${esc(m)}">`).join('')}</datalist>`)}
    <div class="campo" role="radiogroup" aria-label="De quem">De quem<div class="seg">${['kelly', 'isabella'].map(k => `<label><input type="radio" name="quem" value="${k}" ${k === a.quem ? 'checked' : ''}><span>${NOMES[k]}</span></label>`).join('')}</div></div>
    ${campo('Dia', `<select name="dia">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === a.dia ? 'selected' : ''}>${DIAS[d]}</option>`).join('')}</select>`)}
    <div class="dupla">${campo('Começa', `<input name="ini" type="time" required value="${esc(a.ini)}">`)}${campo('Termina', `<input name="fim" type="time" required value="${esc(a.fim)}">`)}</div>
    ${campo('Vale quantas aulas? (opcional)', `<input name="n" type="number" inputmode="numeric" min="1" max="10" placeholder="Calculo pela duração" value="${esc(a.n)}">`)}
    ${rodape(id, `<button type="button" class="botao perigo" data-acao="aula-apagar" data-id="${esc(id)}">Apagar esta aula</button>`)}</form>`);
}
const listaFolgas = l => l.map(x => `<div class="linha"><span class="corpo">${esc(x.n)}<small>${maiuscula(fmt(x.d, { weekday: 'long', day: 'numeric', month: 'long' }))}</small></span><button type="button" class="ico" data-acao="folga-tira" data-dia="${x.d}" aria-label="Tirar ${esc(x.n)}">✕</button></div>`).join('') || '<p class="dica">Coloque os feriados da cidade e os dias de evento.</p>';
const juntaFolga = (l, d, n) => d ? [...l.filter(x => x.d !== d), { d, n: n.trim() || 'Sem aula' }].sort((a, b) => a.d.localeCompare(b.d)) : l;
function trocaFolgas(muda) { const f = $('[data-form=semestre]', folha), l = muda(JSON.parse(f.folgas.value), f); f.folgas.value = JSON.stringify(l); $('#folgas', folha).innerHTML = listaFolgas(l); }
function formSemestre() {
  const q = DUAS.includes(deQuem()) ? deQuem() : eu, outra = q === 'kelly' ? 'isabella' : 'kelly', copia = !semestre(q) && semestre(outra), s = semestre(q) || copia || {};
  abrir(`Semestre de ${NOMES[q]}`, `<form data-form="semestre" data-id="${q}">${copia ? `<p class="dica">Já preenchi com as datas de ${NOMES[outra]}. Confira e salve.</p>` : ''}<div class="dupla">${campo('Começo das aulas', `<input name="inicio" type="date" required value="${esc(s.inicio)}">`)}${campo('Fim das aulas', `<input name="fim" type="date" value="${esc(s.fim)}">`)}</div>
    <div class="dupla">${campo('Recesso: de (opcional)', `<input name="recIni" type="date" value="${esc(s.recIni)}">`)}${campo('até', `<input name="recFim" type="date" value="${esc(s.recFim)}">`)}</div>
    <div class="campo">Dias sem aula<input type="hidden" name="folgas" value="${esc(JSON.stringify(s.folgas || []))}"><div id="folgas">${listaFolgas(s.folgas || [])}</div><div class="dupla"><input name="folgaD" type="date" aria-label="Dia sem aula"><input name="folgaN" maxlength="40" placeholder="Motivo" aria-label="Motivo" autocomplete="off"></div><button type="button" class="botao leve" data-acao="folga-mais">Adicionar dia</button></div><p class="dica">Feriados nacionais, o recesso e esses dias não contam como aula. Com o fim do semestre, o app mostra quantas faltas ainda cabem.</p>${rodape()}</form>`);
}

/* ---------- juntar os horários ---------- */
function livres(ocupado) { // o que sobra entre 7h e 23h
  const l = []; let m = ABRE;
  for (const [a, b] of [...ocupado].sort((x, y) => x[0] - y[0])) { if (a > m) l.push([m, Math.min(a, FECHA)]); m = Math.max(m, b); }
  if (m < FECHA) l.push([m, FECHA]);
  return l.filter(([a, b]) => b > a);
}
const ocupadas = (q, dia) => aulasDe(q, dia).map(i => [minutos(i.dados.ini), minutos(i.dados.fim)]);
const livresJuntas = dia => livres([...ocupadas('kelly', dia), ...ocupadas('isabella', dia)]);
const somaMin = l => l.reduce((s, [a, b]) => s + b - a, 0);
function telaJuntas() {
  const dia = v.diaJuntas, juntas = livresJuntas(dia), boas = juntas.filter(([a, b]) => b - a >= 30), pos = m => (m - ABRE) / (FECHA - ABRE) * 100, sem = ['kelly', 'isabella'].filter(q => !aulasDe(q).length);
  const maior = l => l.reduce((m, x) => x[1] - x[0] > m[1] - m[0] ? x : m, [0, 0]);
  return `<section class="cartao">${cab('agenda', 'Horários das duas')}${sem.length ? `<p class="dica">${sem.map(q => NOMES[q]).join(' e ')} ainda não ${sem.length > 1 ? 'colocaram' : 'colocou'} o horário, então aparece livre o dia todo.</p>` : ''}
    <div class="chips dias">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button data-acao="dia-juntas" data-n="${d}" aria-pressed="${d === dia}" aria-label="${DIAS[d]}">${DIAS[d].slice(0, 3)}</button>`).join('')}</div>
    <div class="juntas"><span></span><b class="kelly">Kelly</b><b class="isabella">Isabella</b><div class="regua">${Array.from({ length: 9 }, (_, k) => ABRE + k * 120).map(m => `<small style="top:${pos(m)}%">${m / 60}h</small>`).join('')}</div>
      <div class="faixas">${juntas.map(([a, b]) => `<i class="livre" style="top:${pos(a)}%;height:${pos(b) - pos(a)}%"></i>`).join('')}${['kelly', 'isabella'].map((q, k) => aulasDe(q, dia).map(i => `<span class="ocupada ${q}" style="left:${k * 50}%;top:${pos(minutos(i.dados.ini))}%;height:${pos(minutos(i.dados.fim)) - pos(minutos(i.dados.ini))}%">${esc(i.dados.nome)}<small>${i.dados.ini} às ${i.dados.fim}</small></span>`).join('')).join('')}</div></div>
    <p class="dica">Em verde, as duas estão livres (entre 7h e 23h).</p></section>
  <section class="cartao">${cab('check', `${DIAS[dia]}: ${duracao(somaMin(juntas))} livres juntas`)}${boas.map(([a, b]) => `<div class="linha"><span class="corpo">${relogio(a)} às ${relogio(b)}</span><b class="valor">${duracao(b - a)}</b></div>`).join('') || '<p class="vazio">Nenhum horário livre em comum de 30 minutos ou mais.</p>'}</section>
  <section class="cartao">${cab('aulas', 'Na semana')}${[1, 2, 3, 4, 5, 6, 0].map(d => { const l = livresJuntas(d), m = maior(l); return `<button class="linha" data-acao="dia-juntas" data-n="${d}"><span class="corpo">${DIAS[d]}<small>${m[1] ? `Maior tempo: ${relogio(m[0])} às ${relogio(m[1])}` : 'Sem horário em comum'}</small></span><b class="valor">${duracao(somaMin(l))}</b></button>`; }).join('')}</section>`;
}
const deQuemAula = () => `<div class="seg-abas" role="group" aria-label="Ver horário">${[['kelly', 'Kelly'], ['isabella', 'Isabella'], ['juntas', 'Juntas']].map(([k, n]) => `<button data-acao="aulas-ver" data-q="${k}" aria-pressed="${deQuem() === k}">${n}</button>`).join('')}</div>`;
TELAS.aulas = () => {
  if (v.aulaVisao !== 'lista') return telaAgenda();
  const q = deQuem(), abas = `${deQuemAula()}<div class="ag-topo"><b class="ag-mes-nome">${q === 'juntas' ? 'Tempo livre na semana' : 'Presença e faltas'}</b>${escolheVisao()}</div>`;
  if (q === 'juntas') return abas + telaJuntas();
  return abas + (aulasDe(q).length ? cartaoFreq(q) + cartaoDia(q) : '') + cartaoSemana(q);
};
Object.assign(ACOES, {
  'aulas-ver': b => { v.aulasDe = b.dataset.q; desenhar(); scrollTo(0, 0); }, 'nova-aula': () => formAula(), aula: b => formAula(b.dataset.id), semestre: () => formSemestre(), 'folga-ver': b => { v.aulasDe = b.dataset.id; formSemestre(); },
  'folga-mais': () => trocaFolgas((l, f) => { if (!f.folgaD.value) { f.folgaD.focus(); return l; } const r = juntaFolga(l, f.folgaD.value, f.folgaN.value); f.folgaD.value = f.folgaN.value = ''; return r; }), 'folga-tira': b => trocaFolgas(l => l.filter(x => x.d !== b.dataset.dia)), materia: b => verMateria(b.dataset.nome, b.dataset.q),
  'aula-dia': b => { v.diaAula = somaDias(v.diaAula, +b.dataset.n); desenhar(); }, 'aula-hoje': () => { v.diaAula = hoje(); desenhar(); },
  'dia-juntas': b => { v.diaJuntas = +b.dataset.n; desenhar(); if (b.classList.contains('linha')) scrollTo(0, 0); },
  'aula-marca': b => {
    const { id, dia, s } = b.dataset, k = chavePresenca(id, dia), m = itens[k];
    if (m && !m.apagado && m.dados.s === s) apagar(k); else salvar('presenca', { aula: id, data: dia, s }, k);   // tocar de novo desmarca
    const aberta = $('#materia', folha); if (aberta) verMateria(aberta.dataset.nome, aberta.dataset.q);
  },
  'aula-apagar': b => {
    if (!confirm('Apagar esta aula do horário? As presenças marcadas nela também somem.')) return;
    const id = b.dataset.id; for (const p of lista('presenca')) if (p.dados.aula === id) itens[p.id] = { ...p, dados: {}, apagado: true, versao: novoId(), sujo: true };
    apagar(id); folha.close();
  },
});
ENVIOS.aula = (f, id) => {
  const nome = f.nome.trim().replace(/\s+/g, ' '), dia = +f.dia, ini = minutos(f.ini), fim = minutos(f.fim); if (fim <= ini) throw 'A aula precisa terminar depois de começar.';
  const bate = aulasDe(f.quem, dia).find(i => i.id !== id && minutos(i.dados.ini) < fim && minutos(i.dados.fim) > ini); if (bate) throw `Já tem ${bate.dados.nome} nesse horário.`;
  const igual = materias(f.quem).find(m => m.toLowerCase() === nome.toLowerCase());
  const dados = { quem: f.quem, nome: igual || nome, dia, ini: f.ini, fim: f.fim, n: +f.n || Math.max(1, Math.round((fim - ini) / 55)) };
  if (id) mudar(id, dados); else salvar('aula', dados);
};
ENVIOS.semestre = (f, q) => {
  if (f.fim && f.fim <= f.inicio) throw 'O fim precisa ser depois do começo.';
  if (f.fim && difDias(f.inicio, f.fim) > 370) throw 'Confira as datas: passou de um ano.';
  if (!!f.recIni !== !!f.recFim || f.recIni > f.recFim) throw 'Preencha o começo e o fim do recesso.';
  salvar('semestre', { quem: q, inicio: f.inicio, fim: f.fim, recIni: f.recIni, recFim: f.recFim, folgas: juntaFolga(JSON.parse(f.folgas), f.folgaD, f.folgaN) }, 'semestre-' + q);
};
