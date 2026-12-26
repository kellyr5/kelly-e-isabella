'use strict';
/* Aulas: o dia, a semana, as faltas e as provas de cada uma, e o horário das duas juntas. Usa as funções do app.js. */
Object.assign(DESENHOS, { aulas: '<path d="M12 5L2.500 9.500 12 14l9.500-4.500zM6.500 11.500V16c1.500 1.500 3.500 2.200 5.500 2.200s4-.700 5.500-2.200v-4.500M21.500 9.500V15"/>' });
ABAS.aulas = 'Aulas';
const MINIMO = 75, DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], ABRE = 7 * 60, FECHA = 23 * 60;
Object.assign(v, { aulasDe: null, aulaVisao: ler('aulaVisao', 'dia') });
const deQuem = () => v.aulasDe || eu;
const minutos = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const relogio = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const duracao = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? p2(m % 60) : ''}`;
const aulasDe = (q, dia) => lista('aula').filter(i => i.dados.quem === q && (dia === undefined || i.dados.dia === dia)).sort((a, b) => a.dados.dia - b.dados.dia || a.dados.ini.localeCompare(b.dados.ini));
// Repetição: cada = 1 (ou vazio) toda semana, 2 a 4 a cada N semanas contando de "desde", 0 só nas "datas" (dia fica -1)
const REPETE = { 1: 'Toda semana', 2: 'A cada 2 semanas', 3: 'A cada 3 semanas', 4: 'A cada 4 semanas', 0: 'Só em algumas datas' };
const temNoDia = (a, d) => a.cada === 0 ? a.datas.includes(d) : data(d).getDay() === a.dia && (!(a.cada > 1) || d >= a.desde && difDias(a.desde, d) % (7 * a.cada) === 0);
const aulasNoDia = (q, d) => aulasDe(q).filter(i => temNoDia(i.dados, d)).sort((a, b) => a.dados.ini.localeCompare(b.dados.ini));
const textoRepete = a => a.cada === 0 ? a.datas.map(d => fmt(d, { day: '2-digit', month: '2-digit' })).slice(0, 4).join(', ') + (a.datas.length > 4 ? ` e mais ${a.datas.length - 4}` : '') : a.cada > 1 ? REPETE[a.cada].toLowerCase() : '';
// Carga horária: é da matéria, guardada em todas as aulas dela. Cada aula de 50 minutos conta 1 hora dela: 64 h, 16 faltas
const cargaDe = (q, nome) => aulasDe(q).find(i => i.dados.nome === nome && i.dados.carga)?.dados.carga || 0;
const porCarga = (q, nome, c) => aulasDe(q).filter(i => i.dados.nome === nome && (i.dados.carga || 0) !== c).forEach(i => mudar(i.id, { carga: c }));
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
  if (i.dados.cada === 0) return i.dados.datas.filter(d => d >= s.inicio && d <= ate);
  const l = []; let d = somaDias(s.inicio, (i.dados.dia - data(s.inicio).getDay() + 7) % 7);
  for (; d <= ate; d = somaDias(d, 7)) if (temNoDia(i.dados, d)) l.push(d);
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
  const c = cargaDe(q, nome); if (c) { r.carga = c; r.total = c; r.limite = Math.floor(c * (100 - MINIMO) / 100); }
  if (s.fim || c) r.restam = (c ? r.limite : Math.floor(r.total * (100 - MINIMO) / 100)) - r.faltas;   // quantas faltas ainda cabem
  return r;
}
const aulas = n => `${n} aula${n === 1 ? '' : 's'}`;
function recadoFreq(r) {
  if (r.restam < 0) return ['ruim', `Passou do limite de faltas por ${aulas(-r.restam)}: não dá mais para chegar a ${MINIMO}%.`];
  if (r.pct === null) return ['', 'Nenhuma aula dada ainda.'];
  if (r.pct < MINIMO) return ['ruim', `Abaixo de ${MINIMO}% agora.${r.restam >= 0 ? ` Ainda dá para recuperar: pode faltar só mais ${aulas(r.restam)}.` : ''}`];
  if (r.restam === 0) return ['alerta', 'No limite: não pode mais faltar.'];
  return [r.restam <= 2 || r.pct < MINIMO + 5 ? 'alerta' : 'bom', r.restam > 0 ? `Pode faltar mais ${aulas(r.restam)}.` : 'Coloque a carga horária da matéria para saber quantas faltas ainda cabem.'];
}
const NOME_ESTADO = { sim: 'Presença', nao: 'Falta', sem: 'Não teve aula', esquecida: 'Sem marcar: conta como falta', futura: 'Ainda vai acontecer' };
const botoesPresenca = (i, d, e) => `<div class="presenca" role="group" aria-label="Presença em ${esc(i.dados.nome)}">${[['sim', 'Fui'], ['nao', 'Faltei'], ['sem', 'Não teve']].map(([k, n]) => `<button type="button" class="${k}" data-acao="aula-marca" data-id="${esc(i.id)}" data-dia="${d}" data-s="${k}" aria-pressed="${e === k}" ${e === 'futura' && k !== 'sem' && d > hoje() ? 'disabled' : ''}>${n}</button>`).join('')}</div>`;
const linhaAula = (i, d, s, q) => { const e = estadoAula(i, d, s); return `<div class="aula"><div class="aula-cab"><i class="ponto ${cor(q, i.dados.nome)}"></i><span class="corpo"><b>${esc(i.dados.nome)}</b><small class="${e === 'esquecida' ? 'atraso' : ''}">${i.dados.ini} às ${i.dados.fim} · ${aulas(i.dados.n)} · ${NOME_ESTADO[e]}</small></span></div>${botoesPresenca(i, d, e)}</div>`; };
// Presença e falta em porcentagem das aulas que já aconteceram; as duas sempre somam 100%
const porcento = x => x === null ? '–' : `${String(x).replace('.', ',')}%`;
function resumoFreq(q, n, titulo) {
  const r = frequencia(q, n), [tipo, texto] = recadoFreq(r), falta = r.pct === null ? null : Math.round((100 - r.pct) * 10) / 10;
  return `<span class="resumo ${tipo}">${titulo ? `<span class="freq-topo"><i class="ponto ${cor(q, n)}"></i><b>${esc(n)}</b></span>` : ''}
    <span class="freq-pct"><span class="foi"><strong>${porcento(r.pct)}</strong> presença<small>${aulas(r.foi)}</small></span><span class="faltou"><strong>${porcento(falta)}</strong> falta<small>${aulas(r.faltas)}</small></span></span>
    <span class="barra-freq ${r.dadas ? 'tem' : ''}"><i style="width:${r.pct ?? 0}%"></i></span><small class="recado">${texto}</small>${r.carga ? `<small class="recado carga">Carga de ${r.carga} h: o limite é ${r.limite} ${r.limite === 1 ? 'falta' : 'faltas'}.</small>` : ''}</span>`;
}
function cartaoFreq(q) {
  const s = semestre(q), risco = n => { const f = frequencia(q, n); return ({ ruim: 0, alerta: 1000 }[recadoFreq(f)[0]] ?? 2000) + (f.restam ?? 999); }, m = materias(q).map(n => ({ n, r: risco(n) })).sort((a, b) => a.r - b.r).map(x => x.n);
  if (!m.length) return `<section class="cartao"><p class="vazio">Coloque as aulas de ${NOMES[q]} para acompanhar as faltas.</p><button class="botao" data-acao="nova-aula">Colocar a primeira aula</button></section>`;
  if (!s) return '<section class="cartao"><p class="vazio">Coloque o começo e o fim do semestre para contar as faltas de cada matéria.</p><button class="botao" data-acao="semestre">Definir o semestre</button></section>';
  const mal = m.filter(n => ['ruim', 'alerta'].includes(recadoFreq(frequencia(q, n))[0])), frase = !mal.length ? 'Tudo tranquilo nas faltas' : mal.length === 1 ? `Atenção com ${mal[0]}` : `Atenção com ${mal.length} matérias`;
  return `<section class="cartao">${cab('aulas', esc(frase))}<p class="dica">Mínimo de ${MINIMO}% em cada matéria, da mais apertada para a mais folgada. Toque para ver e corrigir os dias.</p>${m.map(n => `<button class="freq" data-acao="materia" data-nome="${esc(n)}" data-q="${q}">${resumoFreq(q, n, true)}</button>`).join('')}
    <button class="link" data-acao="semestre">Semestre: ${fmt(s.inicio, { day: '2-digit', month: '2-digit' })}${s.fim ? ' a ' + fmt(s.fim, { day: '2-digit', month: '2-digit', year: 'numeric' }) : ' (sem fim definido)'} · mudar</button>${botaoHorario(q)}</section>`;
}
function verMateria(nome, q = deQuem()) {
  const s = semestre(q), topo = folha.open ? $('.folha')?.parentElement.scrollTop : 0;
  const l = aulasDe(q).filter(i => i.dados.nome === nome).flatMap(i => diasDaAula(i, s, s.fim && s.fim < hoje() ? s.fim : hoje()).map(d => ({ i, d }))).sort((a, b) => b.d.localeCompare(a.d) || b.i.dados.ini.localeCompare(a.i.dados.ini));
  abrir(esc(nome), `<div id="materia" data-nome="${esc(nome)}" data-q="${q}">${resumoFreq(q, nome)}<button class="botao leve" data-acao="carga" data-nome="${esc(nome)}" data-q="${q}">${cargaDe(q, nome) ? `Mudar a carga horária: ${cargaDe(q, nome)} h` : 'Colocar a carga horária'}</button>${provasDe(q).filter(i => i.dados.materia === nome && !i.dados.feito && i.dados.data >= hoje()).map(i => linhaProva(i)).join('')}${l.map(({ i, d }) => { const e = estadoAula(i, d, s); return `<div class="aula"><div class="aula-cab"><span class="corpo"><b>${maiuscula(semana(d))}, ${fmt(d, { day: '2-digit', month: '2-digit' })}</b><small class="${e === 'esquecida' ? 'atraso' : ''}">${i.dados.ini} às ${i.dados.fim} · ${NOME_ESTADO[e]}</small></span></div>${botoesPresenca(i, d, e)}</div>`; }).join('') || '<p class="vazio">Nenhuma aula até hoje.</p>'}</div>`);
  folha.scrollTop = topo;
}

// Editar o horário: todas as aulas da semana num lugar só. Salvar ou apagar uma aula volta para esta lista
const nomeHorario = q => q === eu ? 'meu horário' : `horário de ${NOMES[q]}`;
const botaoHorario = q => `<button class="botao leve" data-acao="horario" data-q="${q}">Editar ${q === eu ? '' : 'o '}${nomeHorario(q)}</button>`;
function verHorario(q) {
  const l = aulasDe(q), s = semestre(q), dm = d => fmt(d, { day: '2-digit', month: '2-digit' });
  abrir(maiuscula(nomeHorario(q)), `<div id="horario" data-q="${q}"><p class="dica">Toque em uma aula para mudar a matéria, o dia ou a hora, ou para apagar.</p><button class="botao" data-acao="horario-aula" data-q="${q}">Adicionar aula</button>
    ${[1, 2, 3, 4, 5, 6, 0, -1].map(d => [d, l.filter(i => i.dados.dia === d)]).filter(([, x]) => x.length).map(([d, x]) => `<h3 class="grupo">${DIAS[d] || 'Em datas marcadas'}</h3>${x.map(i => `<button class="linha" data-acao="horario-aula" data-q="${q}" data-id="${esc(i.id)}"><i class="ponto ${cor(q, i.dados.nome)}"></i><span class="corpo">${esc(i.dados.nome)}<small>${i.dados.ini} às ${i.dados.fim} · ${aulas(i.dados.n)}${textoRepete(i.dados) ? `<br>${textoRepete(i.dados)}` : ''}</small></span>${ic('depois')}</button>`).join('')}`).join('') || '<p class="vazio">Nenhuma aula ainda.</p>'}
    <button class="botao leve" data-acao="horario-semestre" data-q="${q}">${s ? `Mudar o semestre: ${dm(s.inicio)}${s.fim ? ` a ${dm(s.fim)}` : ''}` : 'Definir o semestre'}</button></div>`);
}
const autoN = (ini, fim) => Math.max(1, Math.round((minutos(fim) - minutos(ini)) / 55));
function formAula(id, novo, volta) {
  const a = itens[id]?.dados || { quem: DUAS.includes(deQuem()) ? deQuem() : eu, dia: 1, ini: '', fim: '', nome: '', ...novo };
  const cada = a.cada ?? 1, dia = a.dia >= 0 ? a.dia : 1, base = semestre(a.quem)?.inicio > hoje() ? semestre(a.quem).inicio : hoje(), desde = a.desde || somaDias(base, (dia - data(base).getDay() + 7) % 7), carga = a.nome ? cargaDe(a.quem, a.nome) : 0;
  abrir(id ? 'Editar aula' : 'Nova aula', `<form data-form="aula" data-id="${esc(id || '')}"><input type="hidden" name="volta" value="${volta || ''}">${campo('Matéria', `<input name="nome" required maxlength="40" list="lista-materias" autocomplete="off" placeholder="Cálculo 1" value="${esc(a.nome)}"><datalist id="lista-materias">${materias(a.quem).map(m => `<option value="${esc(m)}">`).join('')}</datalist>`)}
    <div class="campo" role="radiogroup" aria-label="De quem">De quem<div class="seg">${['kelly', 'isabella'].map(k => `<label><input type="radio" name="quem" value="${k}" ${k === a.quem ? 'checked' : ''}><span>${NOMES[k]}</span></label>`).join('')}</div></div>
    ${campo('Repete', `<select name="cada">${[1, 2, 3, 4, 0].map(k => `<option value="${k}" ${k === cada ? 'selected' : ''}>${REPETE[k]}</option>`).join('')}</select>`)}
    <div data-se="1" ${cada === 1 ? '' : 'hidden'}>${campo('Dia', `<select name="dia">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === dia ? 'selected' : ''}>${DIAS[d]}</option>`).join('')}</select>`)}</div>
    <div data-se="n" ${cada > 1 ? '' : 'hidden'}>${campo('Dia da primeira aula', `<input name="desde" type="date" value="${desde}">`)}<p class="dica">O dia da semana e as semanas com aula são contados a partir desta data.</p></div>
    <div class="campo" data-se="0" ${cada === 0 ? '' : 'hidden'}>Dias de aula<input type="hidden" name="datas" value="${esc(JSON.stringify(a.datas || []))}"><div id="datas">${listaDatas(a.datas || [])}</div><div class="dupla"><input name="dataNova" type="date" aria-label="Dia de aula"><button type="button" class="botao leve" data-acao="data-mais">Adicionar dia</button></div></div>
    <div class="dupla">${campo('Começa', `<input name="ini" type="time" required value="${esc(a.ini)}">`)}${campo('Termina', `<input name="fim" type="time" required value="${esc(a.fim)}">`)}</div>
    ${campo('Vale quantas aulas? (opcional)', `<input name="n" type="number" inputmode="numeric" min="1" max="10" placeholder="Calculo pela duração" value="${esc(a.n)}">`)}
    ${campo('Carga horária da matéria, em horas (opcional)', `<input name="carga" type="number" inputmode="numeric" min="1" max="500" placeholder="Ex.: 64" value="${carga || ''}">`)}<p class="dica">O limite de faltas é 25% dela: em 64 h, são 16 faltas. Uma aula dupla conta 2.</p>
    ${rodape(id, `<button type="button" class="botao perigo" data-acao="aula-apagar" data-id="${esc(id)}">Apagar esta aula</button>`)}</form>`);
}
const listaDatas = l => l.map(d => `<div class="linha"><span class="corpo">${maiuscula(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))}</span><button type="button" class="ico" data-acao="data-tira" data-dia="${d}" aria-label="Tirar ${fmt(d, { day: 'numeric', month: 'long' })}">✕</button></div>`).join('') || '<p class="dica">Nenhum dia ainda.</p>';
const juntaData = (l, d) => d ? [...new Set([...l, d])].sort() : l;
function trocaDatas(muda) { const f = $('[data-form=aula]', folha), l = muda(JSON.parse(f.datas.value), f); f.datas.value = JSON.stringify(l); $('#datas', folha).innerHTML = listaDatas(l); }
document.addEventListener('input', e => {
  const f = e.target.form; if (f?.dataset.form !== 'aula') return;
  if (e.target.name === 'cada') f.querySelectorAll('[data-se]').forEach(x => { x.hidden = x.dataset.se !== (+f.cada.value > 1 ? 'n' : f.cada.value); });
  if (e.target.name === 'nome' && !f.carga.value) f.carga.value = cargaDe(f.quem.value, f.nome.value.trim()) || '';   // matéria que já tem carga
});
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
const deQuemAula = () => `<div class="seg-abas" role="group" aria-label="Ver horário">${[['kelly', 'Kelly'], ['isabella', 'Isabella'], ['juntas', 'Juntas']].map(([k, n]) => `<button data-acao="aulas-ver" data-q="${k}" aria-pressed="${deQuem() === k}">${n}</button>`).join('')}</div>`;
// Uma linha de abas à vista, no lugar da lista escondida; Kelly/Isabella/Juntas fica acima porque muda de quem é, não o que se vê
const ABAS_AULA = () => juntas() ? { dia: 'Dia', semana: 'Semana', mes: 'Mês', provas: 'Provas' } : { dia: 'Hoje', semana: 'Semana', mes: 'Mês', lista: 'Faltas', provas: 'Provas' };
const visaoAula = () => v.aulaVisao in ABAS_AULA() ? v.aulaVisao : v.aulaVisao === 'tres' ? 'semana' : 'dia';
const topoAulas = () => `${deQuemAula()}<div class="abas-aula" role="tablist" aria-label="O que ver em Aulas">${Object.entries(ABAS_AULA()).map(([k, n]) => `<button role="tab" data-acao="aula-visao" data-k="${k}" aria-selected="${k === visaoAula()}">${n}</button>`).join('')}</div>`;
function proximaAula(q) { // a de agora ou a primeira que vem, em até quatro semanas
  const s = semestre(q), m = agoraMin();
  for (let k = 0; k < 29; k++) {
    const d = somaDias(hoje(), k); if (s && !temAula(s, d)) continue;
    const i = aulasNoDia(q, d).find(i => (k || minutos(i.dados.fim) > m) && estadoAula(i, d, s || {}) !== 'sem'); if (i) return { i, d, agora: !k && minutos(i.dados.ini) <= m };
  }
}
function cartaoProxima(q) {
  const p = proximaAula(q); if (!p) return ''; const { i: { dados: a }, d, agora } = p, falta = minutos(a.ini) - agoraMin();
  return `<div class="proxima ${q}"><small>${agora ? 'Agora' : 'Próxima aula'}</small><b>${esc(a.nome)}</b><span>${agora ? `até ${a.fim}` : d === hoje() ? `hoje às ${a.ini}, em ${duracao(falta)}` : `${d === somaDias(hoje(), 1) ? 'amanhã' : `${fmt(d, { weekday: 'long' })}, ${fmt(d, { day: '2-digit', month: '2-digit' })}`} às ${a.ini}`}</span></div>`;
}
const semMarcar = (q, s) => aulasDe(q).flatMap(i => diasDaAula(i, s, s.fim && s.fim < hoje() ? s.fim : hoje()).filter(d => d !== v.dia && estadoAula(i, d, s) === 'esquecida').map(d => ({ i, d }))).sort((a, b) => b.d.localeCompare(a.d) || b.i.dados.ini.localeCompare(a.i.dados.ini));
const linhaDia = (i, d, s) => { const e = estadoAula(i, d, s); return `<div class="aula"><div class="aula-cab"><span class="corpo"><b>${esc(i.dados.nome)}</b><small class="${e === 'esquecida' ? 'atraso' : ''}">${maiuscula(semana(d))}, ${fmt(d, { day: '2-digit', month: '2-digit' })} · ${i.dados.ini}</small></span></div>${botoesPresenca(i, d, e)}</div>`; };
function telaHoje(q) {
  if (!aulasDe(q).length) return `<section class="cartao"><p class="vazio">Coloque o horário de ${NOMES[q]}: as aulas aparecem aqui todo dia, com a presença a um toque.</p><button class="botao" data-acao="nova-aula">Colocar a primeira aula</button></section>`;
  const s = semestre(q), d = v.dia, eHoje = d === hoje(), faixa = somaDias(d, -data(d).getDay()), l = aulasNoDia(q, d), folga = folgaDe(s, d) || comemorativas(d, d).find(x => x.feriado)?.nome, atras = s ? semMarcar(q, s) : [];
  const provas = provasDe(q).filter(i => !i.dados.feito && (i.dados.data >= hoje() || pendente(i.dados))).slice(0, 3);
  return `${eHoje ? cartaoProxima(q) : ''}<section class="cartao" id="aulas-dia"><div class="ag-semana">${Array.from({ length: 7 }, (_, k) => somaDias(faixa, k)).map(x => `<button data-acao="dia" data-dia="${x}" class="${x === hoje() ? 'hoje' : ''}" ${x === d ? 'aria-current="date"' : ''} aria-label="${fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}"><small>${'DSTQQSS'[data(x).getDay()]}</small><b>${data(x).getDate()}</b></button>`).join('')}</div>
    <div class="nav"><button data-acao="aula-dia" data-n="-1" aria-label="Dia anterior">${ic('antes')}</button><b>${eHoje ? 'Hoje' : d === somaDias(hoje(), -1) ? 'Ontem' : maiuscula(fmt(d, { weekday: 'long' }))}, ${fmt(d, { day: 'numeric', month: 'long' })}</b><button data-acao="aula-dia" data-n="1" aria-label="Próximo dia">${ic('depois')}</button></div>
    ${!s ? `${l.map(i => `<button class="linha" data-acao="aula" data-id="${esc(i.id)}"><span class="corpo">${esc(i.dados.nome)}<small>${i.dados.ini} às ${i.dados.fim}</small></span></button>`).join('')}<p class="dica fim">Coloque o começo do semestre para contar as presenças.</p><button class="botao" data-acao="semestre">Definir o semestre</button>`
      : !temAula(s, d) ? foraDoSemestre() || '<p class="vazio">Fora do semestre.</p>' : `${folga ? `<p class="dica fim">${esc(folga)}: sem aula, a não ser que você marque.</p>` : ''}${l.map(i => linhaAula(i, d, s, q)).join('') || '<p class="vazio">Nenhuma aula neste dia.</p>'}`}${eHoje ? '' : '<button class="link" data-acao="aula-hoje">Voltar para hoje</button>'}</section>
  ${atras.length ? `<section class="cartao">${cab('check', 'Ficaram sem marcar')}<p class="dica">Enquanto não marcar, conta como falta.</p>${atras.slice(0, 3).map(({ i, d }) => linhaDia(i, d, s)).join('')}${atras.length > 3 ? `<p class="amanha">E mais ${atras.length - 3}. Marcando estas, as outras aparecem.</p>` : ''}</section>` : ''}
  <section class="cartao">${cabIr('Provas e trabalhos', '', 'nova-prova', 'Nova prova ou trabalho', 'data-acao="aula-visao" data-k="provas"')}${provas.map(i => linhaProva(i)).join('') || '<p class="vazio">Nada marcado.</p>'}</section>${botaoHorario(q)}`;
}
TELAS.aulas = () => {
  const x = visaoAula(), q = deQuem(); if (x === 'provas') return topoAulas() + telaProvas(q);
  if (x === 'semana' || x === 'mes' || q === 'juntas') return telaAgenda();
  return topoAulas() + (x === 'dia' ? telaHoje(q) : cartaoFreq(q));
};
ENVIOS.carga = (f, q) => { porCarga(q, f.nome, +f.carga || 0); verMateria(f.nome, q); };
Object.assign(ACOES, {
  carga: b => abrir('Carga horária', `<form data-form="carga" data-id="${b.dataset.q}"><input type="hidden" name="nome" value="${esc(b.dataset.nome)}">${campo(`${esc(b.dataset.nome)}, em horas`, `<input name="carga" type="number" inputmode="numeric" min="1" max="500" placeholder="Ex.: 64" value="${cargaDe(b.dataset.q, b.dataset.nome) || ''}">`)}<p class="dica fim">O limite de faltas é 25% dela: em 64 h, são 16 faltas. Uma aula dupla conta 2. Em branco, o app conta pelas aulas do semestre.</p>${rodape()}</form>`),
  'data-mais': () => trocaDatas((l, f) => { if (!f.dataNova.value) { f.dataNova.focus(); return l; } const r = juntaData(l, f.dataNova.value); f.dataNova.value = ''; return r; }), 'data-tira': b => trocaDatas(l => l.filter(d => d !== b.dataset.dia)),
  'aulas-ver': b => { v.aulasDe = b.dataset.q; desenhar(); scrollTo(0, 0); }, 'nova-aula': () => formAula(), horario: b => verHorario(b.dataset.q), 'horario-aula': b => formAula(b.dataset.id, { quem: b.dataset.q }, b.dataset.q), 'horario-semestre': b => { v.aulasDe = b.dataset.q; formSemestre(); }, aula: b => formAula(b.dataset.id), semestre: () => formSemestre(), 'folga-ver': b => { v.aulasDe = b.dataset.id; formSemestre(); },
  'folga-mais': () => trocaFolgas((l, f) => { if (!f.folgaD.value) { f.folgaD.focus(); return l; } const r = juntaFolga(l, f.folgaD.value, f.folgaN.value); f.folgaD.value = f.folgaN.value = ''; return r; }), 'folga-tira': b => trocaFolgas(l => l.filter(x => x.d !== b.dataset.dia)), materia: b => verMateria(b.dataset.nome, b.dataset.q),
  'aula-dia': b => { v.dia = somaDias(v.dia, +b.dataset.n); desenhar(); }, 'aula-hoje': () => { v.dia = hoje(); desenhar(); },
  'aula-visao': b => { const k = b.dataset.k; if (k === 'dia') v.dia = hoje(); mudarVisao(k); desenhar(); scrollTo(0, 0); $(`.abas-aula [data-k=${k}]`).focus({ preventScroll: true }); },
  'aula-marca': b => {
    const { id, dia, s } = b.dataset, k = chavePresenca(id, dia), m = itens[k];
    if (m && !m.apagado && m.dados.s === s) apagar(k); else salvar('presenca', { aula: id, data: dia, s }, k);   // tocar de novo desmarca
    const aberta = $('#materia', folha); if (aberta) verMateria(aberta.dataset.nome, aberta.dataset.q);
  },
  'aula-apagar': b => {
    if (!confirm('Apagar esta aula do horário? As presenças marcadas nela também somem.')) return;
    const id = b.dataset.id; for (const p of lista('presenca')) if (p.dados.aula === id) itens[p.id] = { ...p, dados: {}, apagado: true, versao: novoId(), sujo: true };
    const q = $('[name=volta]', folha)?.value; apagar(id); if (q) verHorario(q); else folha.close();
  },
});
ENVIOS.aula = (f, id) => {
  const nome = f.nome.trim().replace(/\s+/g, ' '), cada = +(f.cada ?? 1), datas = cada === 0 ? juntaData(JSON.parse(f.datas), f.dataNova) : [], dia = cada === 0 ? -1 : cada > 1 && f.desde ? data(f.desde).getDay() : +f.dia, ini = minutos(f.ini), fim = minutos(f.fim); if (fim <= ini) throw 'A aula precisa terminar depois de começar.';
  if (cada > 1 && !f.desde) throw 'Coloque o dia da primeira aula.';
  if (cada === 0 && !datas.length) throw 'Coloque pelo menos um dia de aula.';
  const s = semestre(f.quem), fora = s && datas.find(d => !temAula(s, d)); if (fora) throw `${fmt(fora, { day: '2-digit', month: '2-digit' })} está fora do semestre.`;
  const quando = { dia, cada, desde: cada > 1 ? f.desde : '', datas }, de = s?.inicio || somaDias(hoje(), -180);
  const juntos = a => { for (let k = 0; k < 370; k++) { const d = somaDias(de, k); if (temNoDia(a, d) && temNoDia(quando, d)) return true; } return false; };   // semanas alternadas podem dividir o horário
  const bate = aulasDe(f.quem).find(i => i.id !== id && minutos(i.dados.ini) < fim && minutos(i.dados.fim) > ini && juntos(i.dados)); if (bate) throw `Já tem ${bate.dados.nome} nesse horário.`;
  const igual = materias(f.quem).find(m => m.toLowerCase() === nome.toLowerCase());
  const dados = { quem: f.quem, nome: igual || nome, ...quando, ini: f.ini, fim: f.fim, n: +f.n || autoN(f.ini, f.fim) };
  const era = itens[id]?.dados; dados.carga = +f.carga || (id ? 0 : cargaDe(f.quem, dados.nome));
  if (era && era.n === dados.n && era.n === autoN(era.ini, era.fim)) dados.n = autoN(f.ini, f.fim);   // mudou só a hora: a quantidade acompanha
  if (era && era.quem === f.quem && era.nome !== dados.nome) { // a mesma matéria em outros dias, e as provas dela
    const outras = aulasDe(f.quem).filter(i => i.id !== id && i.dados.nome === era.nome), provas = provasDe(f.quem).filter(i => i.dados.materia === era.nome);
    const todas = outras.length > 0 && confirm(`Trocar ${era.nome} por ${dados.nome} também nos outros horários dessa matéria?`);
    if (todas) outras.forEach(i => mudar(i.id, { nome: dados.nome }));
    if (todas || !outras.length) provas.forEach(i => mudar(i.id, { materia: dados.nome, titulo: i.dados.titulo.replace(era.nome, dados.nome) }));
  }
  if (id) mudar(id, dados); else salvar('aula', dados);
  porCarga(dados.quem, dados.nome, dados.carga);
  if (f.volta) verHorario(f.volta);
};
ENVIOS.semestre = (f, q) => {
  if (f.fim && f.fim <= f.inicio) throw 'O fim precisa ser depois do começo.';
  if (f.fim && difDias(f.inicio, f.fim) > 370) throw 'Confira as datas: passou de um ano.';
  if (!!f.recIni !== !!f.recFim || f.recIni > f.recFim) throw 'Preencha o começo e o fim do recesso.';
  salvar('semestre', { quem: q, inicio: f.inicio, fim: f.fim, recIni: f.recIni, recFim: f.recFim, folgas: juntaFolga(JSON.parse(f.folgas), f.folgaD, f.folgaN) }, 'semestre-' + q);
};
