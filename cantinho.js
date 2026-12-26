'use strict';
/* Cantinho: há quanto tempo juntas, datas especiais e lista de desejos.
   Data especial é um compromisso anual com "especial": por isso já aparece na Agenda e avisa, sem nada novo no banco. */
Object.assign(DESENHOS, { cantinho: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.3 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z"/>' });
ABAS.cantinho = 'Cantinho';
const DESEJOS = { lugar: ['Lugares', 'Lugar'], filme: ['Filmes e séries', 'Filme ou série'], comer: ['Comer', 'Comer'], fazer: ['Fazer', 'Fazer'] };
const AVISAR_ESPECIAL = { dia: AVISAR_PROVA.dia };
v.desejo = 'todos';
const desde = () => { const i = itens.namoro; return i && !i.apagado && i.dados.desde && i.dados.desde <= hoje() ? i.dados.desde : ''; };
const conta = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
function tempoJuntas(d, ate = hoje()) { // anos, meses e dias, no calendário de verdade
  let m = 0; while (somaMeses(d, m + 1) <= ate) m++;
  return { anos: Math.floor(m / 12), meses: m % 12, dias: difDias(somaMeses(d, m), ate), total: difDias(d, ate), m };
}
const fraseTempo = t => { const p = [t.anos && conta(t.anos, 'ano', 'anos'), t.meses && conta(t.meses, 'mês', 'meses'), t.dias && conta(t.dias, 'dia', 'dias')].filter(Boolean); return p.length > 1 ? p.slice(0, -1).join(', ') + ' e ' + p.at(-1) : p[0] || 'Começou hoje'; };
const proximaVez = d => { let k = 0; while (somaMeses(d, 12 * k) < hoje()) k++; return { d: somaMeses(d, 12 * k), anos: k }; };
const especiais = () => lista('evento').filter(i => i.dados.especial).map(i => ({ i, ...proximaVez(i.dados.data) })).sort((a, b) => a.d.localeCompare(b.d));
const desejos = () => lista('desejo').filter(i => v.desejo === 'todos' || i.dados.lista === v.desejo).sort((a, b) => b.dados.criado - a.dados.criado);
function cartaoJuntas() {
  const d = desde(); if (!d) return '<section class="juntas-ha"><b>Desde quando vocês estão juntas?</b><p>Coloque a data e o app conta o tempo e lembra do aniversário de namoro.</p><button class="botao" data-acao="namoro">Colocar a data</button></section>';
  const t = tempoJuntas(d), n = difDias(hoje(), somaMeses(d, t.m + 1)), idade = m => fraseTempo({ anos: Math.floor(m / 12), meses: m % 12 });
  return `<section class="juntas-ha"><button class="ico" data-acao="namoro" aria-label="Mudar a data">${ic('menu')}</button><small>Juntas há</small><b>${fraseTempo(t).replace(/(\d) /g, '$1&nbsp;')}</b><p>${t.total.toLocaleString('pt-BR')} dias, desde ${fmt(d, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
    <p class="marco">${!t.dias && t.m ? `Hoje faz ${idade(t.m)}!` : `${n === 1 ? 'Amanhã faz' : `Daqui a ${n} dias faz`} ${idade(t.m + 1)}`}</p></section>`;
}
const linhaEspecial = ({ i, d, anos }) => `<button class="linha" data-acao="evento" data-id="${esc(i.id)}" data-dia="${d}"><span class="dia">${data(d).getDate()}<small>${fmt(d, { month: 'short' }).replace('.', '')}</small></span><span class="corpo">${esc(i.dados.titulo)}<small>${maiuscula(emQuantos(d))}${anos ? `, faz ${conta(anos, 'ano', 'anos')}` : ''}</small></span></button>`;
const linhaDesejo = i => { const x = i.dados; return `<div class="linha ${x.feito ? 'feito' : ''}"><button class="marca" role="checkbox" aria-checked="${!!x.feito}" data-acao="desejo-feito" data-id="${esc(i.id)}"><span class="check">${x.feito ? ic('check') : ''}</span><span class="corpo">${esc(x.nome)}<small>${x.feito ? fmt(x.feito, { day: 'numeric', month: 'long', year: 'numeric' }) : `${DESEJOS[x.lista]?.[1] || 'Fazer'} · ideia de ${NOMES[x.por] || 'vocês'}`}</small>${x.obs ? `<small>${esc(x.obs)}</small>` : ''}</span></button><button class="ico" data-acao="desejo" data-id="${esc(i.id)}" aria-label="Editar ${esc(x.nome)}">${ic('menu')}</button></div>`; };
TELAS.cantinho = () => {
  const l = desejos(), falta = l.filter(i => !i.dados.feito), feitos = l.filter(i => i.dados.feito).sort((a, b) => b.dados.feito.localeCompare(a.dados.feito)), esp = especiais();
  return `${cartaoJuntas()}<section class="cartao">${cab('agenda', 'Datas especiais', 'nova-especial', 'Nova data especial')}${esp.map(linhaEspecial).join('') || '<p class="vazio">Aniversários, o primeiro encontro, a primeira viagem…</p>'}</section>
  <section class="cartao">${cab('cantinho', 'Lista de desejos', 'novo-desejo', 'Novo desejo')}<div class="chips" role="group" aria-label="Mostrar">${[['todos', 'Tudo'], ...Object.entries(DESEJOS).map(([k, [n]]) => [k, n])].map(([k, n]) => `<button data-acao="desejo-ver" data-k="${k}" aria-pressed="${v.desejo === k}">${n}</button>`).join('')}</div>
    ${falta.map(linhaDesejo).join('') || `<p class="vazio">${feitos.length ? 'Tudo daqui já foi feito. Hora de sonhar mais.' : 'O que vocês querem fazer juntas?'}</p>`}<button class="botao" data-acao="ideia">Sem ideia? Sortear uma</button>${falta.length > 1 ? '<button class="botao leve" data-acao="sortear">Sortear da nossa lista</button>' : ''}</section>
  ${feitos.length ? `<section class="cartao">${cab('check', 'Já fizemos')}${feitos.map(linhaDesejo).join('')}</section>` : ''}`;
};
function formEspecial(id) {
  const e = itens[id]?.dados || { data: '', lembrar: [0, 10080] };
  abrir(id ? 'Data especial' : 'Nova data especial', `<form data-form="especial" data-id="${esc(id || '')}">${campo('O quê', `<input name="titulo" required maxlength="80" autocomplete="off" placeholder="Aniversário da Isabella, primeiro encontro…" value="${esc(e.titulo)}">`)}
    ${campo('Quando foi, com o ano', `<input name="data" type="date" required value="${esc(e.data)}">`)}<p class="dica fim">Repete todo ano, e o app conta quantos anos faz.</p>${campoAvisos(e, AVISAR_ESPECIAL)}${campo('Observação', `<textarea name="obs" rows="2" maxlength="1000" placeholder="Ideia de presente, lugar…">${esc(e.obs)}</textarea>`)}${rodape(id)}</form>`);
}
function formDesejo(id) {
  const x = itens[id]?.dados || { lista: v.desejo in DESEJOS ? v.desejo : 'lugar' };
  abrir(id ? 'Desejo' : 'Novo desejo', `${id && !x.feito ? `<button class="botao" data-acao="desejo-marcar" data-id="${esc(id)}">Marcar um dia na agenda</button>${noGoogle(x.nome, x.lista)}` : ''}<form data-form="desejo" data-id="${esc(id || '')}">${campo('O quê', `<input name="nome" required maxlength="100" autocomplete="off" value="${esc(x.nome)}">`)}
    <div class="campo" role="radiogroup" aria-label="Tipo">Tipo<div class="marcas">${Object.entries(DESEJOS).map(([k, [, n]]) => `<label><input type="radio" name="lista" value="${k}" ${k === x.lista ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    ${campo('Detalhes (opcional)', `<textarea name="obs" rows="2" maxlength="500">${esc(x.obs)}</textarea>`)}${x.feito ? campo('Quando fizeram', `<input name="feito" type="date" required max="${hoje()}" value="${esc(x.feito)}">`) : ''}${rodape(id)}</form>`);
}
function marcarDesejo(nome) { formEvento(); $('[name=titulo]', folha).value = nome; }
function sortear(fora) {
  const l = desejos().filter(i => !i.dados.feito), outros = l.filter(i => i.id !== fora), i = outros[Math.floor(Math.random() * outros.length)]; if (!i) return;
  abrir('Que tal…', `<p class="sorteio">${esc(i.dados.nome)}</p>${i.dados.obs ? `<p class="dica">${esc(i.dados.obs)}</p>` : ''}<button class="botao" data-acao="desejo-marcar" data-id="${esc(i.id)}">Marcar um dia na agenda</button>${noGoogle(i.dados.nome, i.dados.lista)}${l.length > 1 ? `<button class="botao leve" data-acao="sortear" data-id="${esc(i.id)}">Sortear outra</button>` : ''}`);
}
Object.assign(ENVIOS, {
  namoro(f) {
    if (f.desde > hoje()) throw 'Essa data ainda não chegou.';
    const antes = itens['namoro-dia']; salvar('namoro', { desde: f.desde }, 'namoro');
    salvar('evento', { titulo: 'Aniversário de namoro', hora: '', fim: '', ate: '', repete: 'anual', quem: 'casal', obs: '', especial: true, lembrar: [0, 10080], ...(antes && !antes.apagado && antes.dados), data: f.desde, excecoes: [] }, 'namoro-dia');
  },
  especial(f, id) {
    if (!f.titulo.trim()) throw 'Coloque o que é.';
    salvar('evento', { titulo: f.titulo.trim(), data: f.data, hora: '', fim: '', ate: '', repete: 'anual', quem: 'casal', obs: f.obs.trim(), excecoes: itens[id]?.dados.excecoes || [], especial: true, lembrar: [...folha.querySelectorAll('[name=avisar-dia]:checked')].map(x => +x.value) }, id);
  },
  desejo(f, id) {
    const nome = f.nome.trim(); if (!nome) throw 'Coloque o que é.';
    if (id) mudar(id, { nome, lista: f.lista, obs: f.obs.trim(), ...(f.feito && { feito: f.feito }) }); else salvar('desejo', { nome, lista: f.lista, obs: f.obs.trim(), por: eu, criado: Date.now(), feito: null });
  },
});
Object.assign(ACOES, {
  namoro: () => abrir('Desde quando estão juntas', `<form data-form="namoro">${campo('Data', `<input name="desde" type="date" required max="${hoje()}" value="${esc(desde())}">`)}<p class="dica fim">O aniversário de namoro entra na Agenda, com aviso uma semana antes e no dia.</p>${rodape()}</form>`),
  'nova-especial': () => formEspecial(), 'novo-desejo': () => formDesejo(), desejo: b => formDesejo(b.dataset.id),
  'desejo-ver': b => { v.desejo = b.dataset.k; desenhar(); $(`[data-acao=desejo-ver][data-k=${v.desejo}]`).focus({ preventScroll: true }); },
  'desejo-feito': b => { const i = itens[b.dataset.id], f = i.dados.feito ? null : hoje(); mudar(i.id, { feito: f }); navigator.vibrate?.(12); if (f) avisar('Foi para "Já fizemos".'); },
  'desejo-marcar': b => marcarDesejo(itens[b.dataset.id].dados.nome), sortear: b => sortear(b.dataset.id),
});
// No Início, uma linha só
const linhaJuntas = () => desde() ? `<button class="linha porta" data-aba="cantinho"><span class="corpo">Juntas há ${fraseTempo(tempoJuntas(desde()))}</span>${ic('depois')}</button>` : '';
