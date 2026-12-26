'use strict';
/* Provas e trabalhos. São compromissos com "prova" preenchido: por isso já aparecem na Agenda, no Início e na cópia de segurança. */
const AVISAR_PROVA = { hora: [[60, '1 hora antes'], [1440, '1 dia antes'], [4320, '3 dias antes'], [10080, '1 semana antes']], dia: [[0, 'No dia, às 8h'], [1440, '1 dia antes'], [4320, '3 dias antes'], [10080, '1 semana antes']] };
const provasDe = q => lista('evento').filter(i => i.dados.prova && (q === 'juntas' || i.dados.quem === q)).sort((a, b) => (a.dados.data + (a.dados.hora || '99')).localeCompare(b.dados.data + (b.dados.hora || '99')));
const emQuantos = d => { const n = difDias(hoje(), d); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 0 ? `em ${n} dias` : `há ${-n} dias`; };
const pendente = e => e.prova === 'trabalho' && !e.feito;
function linhaProva(i, comNome) {
  const e = i.dados, passou = e.data < hoje(), tarde = passou && pendente(e), quando = `${maiuscula(semana(e.data))}${e.hora ? `, ${e.prova === 'trabalho' ? 'até' : 'às'} ${e.hora}` : ''}`;
  return `<div class="linha prova ${e.feito ? 'feito' : ''}">${e.prova === 'trabalho' ? `<button class="ico" role="checkbox" aria-checked="${!!e.feito}" data-acao="prova-feita" data-id="${esc(i.id)}" aria-label="Entregue: ${esc(e.titulo)}"><span class="check">${e.feito ? ic('check') : ''}</span></button>` : `<i class="risco ${e.quem}"></i>`}
    <button class="marca" data-acao="evento" data-id="${esc(i.id)}" data-dia="${e.data}"><span class="dia">${data(e.data).getDate()}<small>${fmt(e.data, { month: 'short' }).replace('.', '')}</small></span><span class="corpo">${esc(e.titulo)}<small class="${tarde ? 'atraso' : ''}">${comNome ? NOMES[e.quem] + ' · ' : ''}${e.feito ? 'Entregue' : tarde ? `Não entregue, era ${emQuantos(e.data)}` : `${quando} · ${emQuantos(e.data)}`}</small></span>${e.nota ? `<b class="valor">${esc(e.nota)}</b>` : ''}</button></div>`;
}
function telaProvas(q) {
  const l = provasDe(q), falta = l.filter(i => !i.dados.feito && (i.dados.data >= hoje() || pendente(i.dados))), foi = l.filter(i => !falta.includes(i)).reverse(), linha = i => linhaProva(i, q === 'juntas');
  return `<section class="cartao">${cab('aulas', 'Próximas', 'nova-prova', 'Nova prova ou trabalho')}${falta.map(linha).join('') || '<p class="vazio">Nenhuma prova ou trabalho marcado.</p><button class="botao" data-acao="nova-prova">Colocar prova ou trabalho</button>'}</section>
  ${foi.length ? `<section class="cartao">${cab('check', 'Já passaram')}${foi.slice(0, 40).map(linha).join('')}<p class="dica fim">Toque numa prova para colocar a nota.</p></section>` : ''}`;
}
function formProva(id, novo) {
  const q = DUAS.includes(deQuem()) ? deQuem() : eu, e = itens[id]?.dados || { prova: 'prova', quem: q, data: naAula() && v.dia > hoje() ? v.dia : hoje(), lembrar: [1440, 10080], ...novo };
  abrir(id ? (e.prova === 'prova' ? 'Prova' : 'Trabalho') : 'Prova ou trabalho', `<form data-form="prova" data-id="${esc(id || '')}">
    <div class="campo" role="radiogroup" aria-label="Tipo"><div class="seg">${[['prova', 'Prova'], ['trabalho', 'Trabalho']].map(([k, n]) => `<label><input type="radio" name="prova" value="${k}" ${k === e.prova ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    ${campo('Matéria', `<input name="materia" required maxlength="40" list="materias-prova" autocomplete="off" placeholder="Cálculo 1" value="${esc(e.materia)}"><datalist id="materias-prova">${materias(e.quem).map(m => `<option value="${esc(m)}">`).join('')}</datalist>`)}
    ${campo('Qual (opcional)', `<input name="qual" maxlength="60" autocomplete="off" placeholder="P2, seminário, lista 3…" value="${esc(e.qual)}">`)}
    <div class="dupla">${campo('Dia', `<input name="data" type="date" required value="${esc(e.data)}">`)}${campo('<span id="rotulo-hora">Começa (opcional)</span>', `<input name="hora" type="time" value="${esc(e.hora)}">`)}<div id="campo-fim">${campo('Termina', `<input name="fim" type="time" value="${esc(e.fim)}">`)}</div></div>
    ${campoAvisos(e, AVISAR_PROVA)}
    <div class="campo" role="radiogroup" aria-label="De quem">De quem<div class="seg">${DUAS.map(k => `<label><input type="radio" name="quem" value="${k}" ${k === e.quem ? 'checked' : ''}><span>${NOMES[k]}</span></label>`).join('')}</div></div>
    ${campo('O que cai ou o que entregar', `<textarea name="obs" rows="3" maxlength="1000">${esc(e.obs)}</textarea>`)}
    ${id && (e.data <= hoje() || e.nota || e.feito) ? campo('Nota (opcional)', `<input name="nota" maxlength="10" inputmode="decimal" autocomplete="off" placeholder="8,5" value="${esc(e.nota)}">`) : ''}${rodape(id)}</form>`);
  ajustarEvento();
}
ENVIOS.prova = (f, id) => {
  const antes = itens[id]?.dados || {}, trab = f.prova === 'trabalho', materia = f.materia.trim().replace(/\s+/g, ' '), nome = materias(f.quem).find(m => m.toLowerCase() === materia.toLowerCase()) || materia, qual = f.qual.trim(), fim = trab ? '' : f.fim;
  if (!nome) throw 'Coloque a matéria.';
  if (fim && (!f.hora || fim <= f.hora)) throw 'O término precisa ser depois do começo.';
  salvar('evento', { titulo: `${trab ? 'Trabalho' : 'Prova'} de ${nome}${qual ? ': ' + qual : ''}`, prova: f.prova, materia: nome, qual, data: f.data, hora: f.hora, fim, ate: '', repete: '', quem: f.quem, obs: f.obs.trim(), excecoes: [], feito: trab && !!antes.feito,
    nota: (f.nota ?? antes.nota ?? '').trim(), lembrar: [...folha.querySelectorAll(`[name=avisar-${f.hora ? 'hora' : 'dia'}]:checked`)].map(x => +x.value) }, id);
};
Object.assign(ACOES, {
  'nova-prova': () => formProva(),
  'prova-feita': b => { mudar(b.dataset.id, { feito: !itens[b.dataset.id].dados.feito }); navigator.vibrate?.(12); },
  'aula-novo': () => abrir('Adicionar em Aulas', '<button class="botao leve" data-acao="nova-prova">Prova ou trabalho</button><button class="botao leve" data-acao="nova-aula">Aula no horário</button>' + (deQuem() in NOMES ? botaoHorario(deQuem()) : '')),
});
