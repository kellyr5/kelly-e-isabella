'use strict';
/* Caixa do remédio e receita. Guarda-se quanto havia e quando foi contado; o que resta sai das doses marcadas depois disso,
   então desmarcar uma dose devolve o comprimido sozinho. As datas dos avisos vão junto no remédio e quem avisa é o banco (nuvem/17). */
const COMPRAR_ANTES = 7, RECEITA_ANTES = 10, MEDICO_ANTES = [[15, '15 dias antes'], [30, '1 mês antes'], [45, '45 dias antes']];
const numero = n => String(Math.round(n * 100) / 100).replace('.', ','), porVez = r => r.porVez || 1;
const momento = () => { const n = new Date(); return `${iso(n)}T${p2(n.getHours())}:${p2(n.getMinutes())}:${p2(n.getSeconds())}.${String(n.getMilliseconds()).padStart(3, '0')}`; };
function restaBruto(i) {
  const c = i.dados.caixa; if (!c) return null; let n = c.tem;
  for (const m of mesesDe(i.id)) for (const quando of Object.values(m.dados.feitos || {})) if (quando > c.em) n -= porVez(i.dados);
  return Math.round(n * 100) / 100;
}
const resta = i => { const n = restaBruto(i); return n === null ? null : Math.max(0, n); };
function diaQueAcaba(i, tem = resta(i)) { // primeiro dia em que falta para uma dose; vazio se o tratamento termina antes
  const r = i.dados, h = hoje(), f = feitosDe(i.id, h); if (tem === null) return '';
  for (let k = 0, d = h; k < 1100; k++, d = somaDias(d, 1)) {
    if (r.fim && d > r.fim) return ''; if (!tomaEm(r, d)) continue;
    for (const hora of r.horas) {
      if (d === h && (f[`${d}|${hora}`] || `${d}|${hora}` < (r.criado || ''))) continue;
      if (tem < porVez(r) - .001) return d; tem -= porVez(r);
    }
  }
  return '';
}
function situacaoCaixa(i) {
  const r = i.dados, h = hoje(), n = resta(i); if (n === null || (r.fim && r.fim < h)) return null;
  const acaba = diaQueAcaba(i), x = r.receita, vale = x && (!x.vale || x.vale >= h) ? x.caixas || 0 : 0, corre = vale && x.vale && acaba ? somaDias(x.vale, -RECEITA_ANTES) : '';
  const compra = !acaba ? '' : corre && corre < somaDias(acaba, -COMPRAR_ANTES) ? corre : somaDias(acaba, -COMPRAR_ANTES);
  const semReceita = x ? diaQueAcaba(i, n + vale * (r.vemCom || 0)) : '', medico = semReceita ? somaDias(semReceita, -(x.antes || 30)) : '';
  return { n, acaba, compra, medico, semReceita, vale, corre: !!corre && corre <= h, comprar: !!compra && compra <= h, marcar: !!medico && medico <= h && !x.marcado };
}
const fraseAcaba = (n, acaba, r) => { if (n < porVez(r)) return 'acabou'; if (!acaba) return 'dá até o fim'; const k = difDias(hoje(), acaba); return k <= 0 ? 'não dá para hoje' : k === 1 ? 'acaba hoje' : `dá até ${fmt(somaDias(acaba, -1), { day: '2-digit', month: '2-digit', ...(k > 300 && { year: 'numeric' }) })}`; };
const textoCaixa = i => { const s = situacaoCaixa(i); return s ? `<small class="${s.comprar ? 'atraso' : ''}">Restam ${numero(s.n)}, ${fraseAcaba(s.n, s.acaba, i.dados)}</small>` : ''; };
const caixasDe = q => remediosDe(q).map(i => ({ i, s: situacaoCaixa(i) })).filter(x => x.s && (x.s.comprar || x.s.marcar));
const porQueComprar = ({ i, s }) => s.corre && difDias(hoje(), s.acaba) > COMPRAR_ANTES ? `A receita vale só até ${fmt(i.dados.receita.vale, { day: '2-digit', month: '2-digit' })}` : `Restam ${numero(s.n)}, ${fraseAcaba(s.n, s.acaba, i.dados)}`;
const quandoMedico = s => s.semReceita <= hoje() ? 'A receita e a caixa já acabaram' : `Sem receita nova, você fica sem a partir de ${fmt(s.semReceita, { day: 'numeric', month: 'long' })}`;
function cartaoCaixa(q) { // no alto da aba, com os botões que resolvem
  const l = caixasDe(q), meu = q === eu; if (!l.length) return '';
  return `<section class="cartao" id="falta-remedio">${cab('mercado', 'Para não faltar')}${l.map(x => {
    const { i, s } = x, r = i.dados, id = esc(i.id), naLista = compras().some(c => !c.dados.comprado && c.dados.nome === r.nome);
    return `${s.comprar ? `<div class="falta"><b>Comprar ${esc(r.nome)}</b><small>${porQueComprar(x)}${r.receita && !s.vale ? '. A receita não dá direito a mais nenhuma caixa' : ''}</small><div class="dupla">${meu ? `<button class="botao" data-acao="comprei-remedio" data-id="${id}">Já comprei</button>` : ''}${r.privado ? '' : naLista ? '<span class="na-lista">Na lista do Mercado</span>' : `<button class="botao leve" data-acao="remedio-mercado" data-id="${id}">Pôr no Mercado</button>`}</div></div>` : ''}
      ${s.marcar ? `<div class="falta"><b>Marcar médico para renovar a receita</b><small>${esc(r.nome)}. ${quandoMedico(s)}</small>${meu ? `<div class="dupla"><button class="botao" data-acao="medico-marcar" data-id="${id}">Pôr na agenda</button><button class="botao leve" data-acao="medico-ok" data-id="${id}">Já marquei</button></div>` : ''}</div>` : ''}`;
  }).join('')}</section>`;
}
// Na tela inicial: o que não dá até amanhã sobe; o que já está no Mercado não se repete; o que foi riscado lá vira "somar na caixa"
function caixaHoje() {
  const urgente = [], comprar = [], medico = [], ate = somaDias(hoje(), 1), nomes = l => l.map(x => x.i.dados.nome).join(', ');
  const linha = (t, p, acao = 'rem-meus', id = '', forte = false) => `<button class="linha porta" data-acao="${acao}" data-id="${esc(id)}"><i class="risco conta"></i><span class="corpo">${esc(t)}<small class="${forte ? 'atraso' : ''}">${esc(p)}</small></span>${ic('depois')}</button>`;
  for (const x of caixasDe(eu)) {
    const { i, s } = x; if (s.marcar) medico.push(x); if (!s.comprar) continue;
    const c = compras().filter(k => k.dados.nome === i.dados.nome), forte = s.acaba <= ate;
    if (c.some(k => k.dados.comprado)) urgente.push(linha(`${i.dados.nome}: já comprou?`, 'Toque para somar na caixa', 'comprei-remedio', i.id));
    else if (forte) urgente.push(linha(`Comprar ${i.dados.nome}`, porQueComprar(x), 'rem-meus', '', true)); else if (!c.length) comprar.push(x);
  }
  return { urgente: urgente.join(''), depois: (comprar.length ? linha(comprar.length > 1 ? `Comprar ${comprar.length} remédios` : `Comprar ${nomes(comprar)}`, comprar.length > 1 ? nomes(comprar) : porQueComprar(comprar[0])) : '') + (medico.length ? linha('Marcar médico', `Renovar a receita de ${nomes(medico)}`) : '') };
}

/* ---------- formulário ---------- */
const num = (nome, valor, extra = '') => `<input name="${nome}" type="number" inputmode="decimal" min="0" max="9999" step="any" value="${valor ?? ''}" ${extra}>`;
function camposCaixa(id, r) {
  const n = id ? resta(itens[id]) : null, x = r.receita;
  return `<label class="opcao"><input type="checkbox" name="controla" ${r.caixa ? 'checked' : ''}><span>Controlar a caixa<small>Desconta a cada dose marcada e avisa ${COMPRAR_ANTES} dias antes de acabar.</small></span></label>
    <div id="campos-caixa" ${r.caixa ? '' : 'hidden'}><div class="dupla">${campo('Quantos você tem agora', num('tem', n))}${campo('Quantos vêm na caixa', num('vemCom', r.vemCom, 'placeholder="30"'))}</div>${campo('Quantos toma por vez', num('porVez', porVez(r)))}
      <label class="opcao"><input type="checkbox" name="comReceita" ${x ? 'checked' : ''}><span>Precisa de receita<small>Lembra de marcar o médico antes de ficar sem.</small></span></label>
      <div id="campos-receita" ${x ? '' : 'hidden'}><div class="dupla">${campo('Caixas que ainda pode comprar com ela', num('caixas', x ? x.caixas : 0))}${campo('Vale até (opcional)', `<input name="vale" type="date" value="${esc(x?.vale)}">`)}</div>
        <div class="campo" role="radiogroup" aria-label="Quando lembrar do médico">Lembrar do médico<div class="marcas">${MEDICO_ANTES.map(([k, t]) => `<label><input type="radio" name="antes" value="${k}" ${(x?.antes || 30) === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></div></div></div>`;
}
document.addEventListener('change', e => { if (e.target.name === 'controla') $('#campos-caixa', folha).hidden = !e.target.checked; if (e.target.name === 'comReceita') $('#campos-receita', folha).hidden = !e.target.checked; });
const lerNum = (t, oQue) => { const n = Number(String(t).replace(',', '.')); if (String(t).trim() === '' || !Number.isFinite(n) || n < 0) throw `Preencha ${oQue}.`; return n; };
function lerCaixa(f, id, r) { // completa o remédio com a caixa e a receita
  const a = itens[id]?.dados; r.porVez = a ? porVez(a) : 1; if (!f.controla) return r;
  const tem = lerNum(f.tem, 'quantos você tem agora'); r.porVez = lerNum(f.porVez, 'quantos toma por vez'); if (!r.porVez) throw 'Quantos toma por vez precisa ser maior que zero.'; r.vemCom = f.vemCom ? lerNum(f.vemCom, 'quantos vêm na caixa') : 0;
  const igual = a?.caixa && tem === resta(itens[id]) && r.porVez === porVez(a); r.caixa = igual ? a.caixa : { tem, em: momento(), lote: momento() };   // só reconta se a pessoa mudou o número
  if (f.comReceita) {
    r.receita = { caixas: Math.floor(f.caixas ? lerNum(f.caixas, 'quantas caixas') : 0), vale: f.vale || '', antes: +f.antes || 30 }; if (r.receita.caixas && !r.vemCom) throw 'Preencha quantos vêm na caixa.';
    const x = a?.receita, mesma = x && x.caixas === r.receita.caixas && x.vale === r.receita.vale; Object.assign(r.receita, { marcado: mesma ? x.marcado || '' : '', lote: mesma ? x.lote : momento() });
  }
  return r;
}
// O banco avisa pelas datas guardadas aqui; se a pessoa pulou doses, elas andam sozinhas
const datasDe = i => { const s = situacaoCaixa(i); return s ? { compra: s.compra, acaba: s.acaba, medico: s.medico } : null; };
function acertarCaixas() {
  if (!eu || (NUVEM && (!sessao || estadoSync !== 'ok'))) return;   // só com os dados em dia
  for (const i of lista('remedio')) if (i.dados.quem === eu && i.dados.caixa) { const d = datasDe(i), a = i.dados.datas; if (d && !(a && a.compra === d.compra && a.acaba === d.acaba && a.medico === d.medico)) mudar(i.id, { datas: d }); }
}
setInterval(() => { if (!document.hidden && !folha.open) acertarCaixas(); }, 20000);

ENVIOS['comprei-remedio'] = (f, id) => {
  const r = itens[id].dados, n = lerNum(f.n, 'quantos comprou'), b = restaBruto(itens[id]); if (!n) throw 'Coloque quantos comprou.';
  const caixa = b < 0 ? { tem: n, em: momento() } : { tem: r.caixa.tem + n, em: r.caixa.em }, x = r.receita, usou = r.vemCom ? Math.max(1, Math.round(n / r.vemCom)) : 1;
  salvar('remedio', { ...r, caixa: { ...caixa, lote: momento() }, ...(x && { receita: { ...x, caixas: Math.max(0, x.caixas - usou) } }) }, id); acertarCaixas(); avisar(`Pronto. Agora restam ${numero(resta(itens[id]))}.`);
};
const compromissoSemMedico = ENVIOS.evento;
ENVIOS.evento = (f, id) => { const r = compromissoSemMedico(f, id), m = v.medicoDe; v.medicoDe = ''; if (m && !id && itens[m]?.dados.receita) mudar(m, { receita: { ...itens[m].dados.receita, marcado: hoje() } }); return r; };
folha.addEventListener('close', () => { v.medicoDe = ''; });
Object.assign(ACOES, {
  'comprei-remedio': b => { const r = itens[b.dataset.id].dados; abrir('Compra do remédio', `<form data-form="comprei-remedio" data-id="${esc(b.dataset.id)}"><p class="dica">${esc(r.nome)}. Soma aos ${numero(resta(itens[b.dataset.id]))} que restam${r.receita?.caixas ? ' e desconta da receita' : ''}.</p>${campo('Quantos comprou, no total', num('n', r.vemCom || '', 'required'))}<p class="erro" role="alert"></p><button class="botao">Somar</button></form>`); },
  'remedio-mercado': b => { const r = itens[b.dataset.id].dados, c = categorias().find(k => /^farm/i.test(semAcento(k.dados.nome))); salvar('compra', { nome: r.nome, qtd: '', cat: c?.id || '', por: eu, comprado: null, criado: Date.now() }); avisar('Está na lista do Mercado.'); },
  'medico-marcar': b => { formEvento(undefined, hoje()); v.medicoDe = b.dataset.id; const t = $('[name=titulo]', folha), q = $(`[name=quem][value=${eu}]`, folha); t.value = 'Médico: renovar receita'; if (q) q.checked = true; },
  'medico-ok': b => { mudar(b.dataset.id, { receita: { ...itens[b.dataset.id].dados.receita, marcado: hoje() } }); avisar('Combinado. Quando tiver a receita nova, atualize as caixas no remédio.'); },
});
// Riscar o remédio no Mercado oferece somar na caixa
const riscarCompra = ACOES.marcar;
ACOES.marcar = b => {
  riscarCompra(b); const c = itens[b.dataset.id]?.dados, i = c?.comprado && remediosDe(eu).find(k => k.dados.caixa && k.dados.nome === c.nome && situacaoCaixa(k));
  if (i) avisar(`Comprou ${i.dados.nome}?`, { rotulo: 'Somar na caixa', fazer: () => ACOES['comprei-remedio']({ dataset: { id: i.id } }) });
};
