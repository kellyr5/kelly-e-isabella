'use strict';
/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const data = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
const hoje = () => iso(new Date());
const somaDias = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
const somaMeses = (s, n) => { // mantém o dia, limitado ao fim do mês (31/jan + 1 = 28/fev)
  const d = data(s), alvo = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  alvo.setDate(Math.min(d.getDate(), ultimo)); return iso(alvo);
};
const difDias = (a, b) => Math.round((data(b) - data(a)) / 864e5);
const fmt = (s, o) => data(s).toLocaleDateString('pt-BR', o);
const maiuscula = s => s[0].toUpperCase() + s.slice(1);
const mesAno = s => maiuscula(fmt(s, { month: 'long', year: 'numeric' }));
const mesCurto = s => fmt(s, { month: 'short' }).replace('.', '');
const semana = s => fmt(s, { weekday: 'short' }).replace('.', '');
const reais = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const centavos = t => { // aceita 1.234,56 | 1234.56 | 1.234
  t = t.replace(/[^\d.,]/g, '');
  if (t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t); return t && Number.isFinite(n) ? Math.round(n * 100) : NaN;
};
const novoId = () => crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const NOMES = { kelly: 'Kelly', isabella: 'Isabella', casal: 'Casal' };
const tag = q => `<span class="tag ${q in NOMES ? q : 'casal'}">${NOMES[q] || 'Casal'}</span>`;
const DESENHOS = {
  festa: '<path d="M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500L4 9.700 9.600 9z"/>',
  inicio: '<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>', agenda: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  documentos: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  mercado: '<path d="M4 10h16l-1.6 9H5.600zM8 10l3-6M16 10l-3-6M9.500 13.500v2.500M14.500 13.500v2.500"/>',
  financas: '<path d="M5 6h13a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h11M16 13h.01"/>',
  mais: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12l5 5 9-10"/>', arquivo: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>',
  menu: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', antes: '<path d="M15 5l-7 7 7 7"/>', depois: '<path d="M9 5l7 7-7 7"/>', fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${DESENHOS[n]}</svg>`;
let relogioAviso;
function avisar(t, acao) { // acao = { rotulo, fazer }: um botão no próprio aviso
  const a = $('#aviso'); a.textContent = t; a.classList.toggle('com-botao', !!acao);
  if (acao) { const b = document.createElement('button'); b.textContent = acao.rotulo; b.onclick = () => { a.classList.remove('on'); acao.fazer(); }; a.append(b); }
  a.classList.add('on'); clearTimeout(relogioAviso); relogioAviso = setTimeout(() => a.classList.remove('on'), acao ? 6000 : 3200);
}

/* ---------- dados neste aparelho ---------- */
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { avisar('Sem espaço para salvar neste aparelho.'); return false; } };
let itens = ler('itens', {});           // id -> {id, tipo, dados, apagado, versao, sujo}
let eu = ler('eu', null);
const lista = tipo => Object.values(itens).filter(i => i.tipo === tipo && !i.apagado);
function salvar(tipo, dados, id = novoId()) {
  itens[id] = { id, tipo, dados, apagado: false, versao: novoId(), sujo: true };
  gravar('itens', itens); desenhar(); sincronizar(); return id;
}
function apagar(id) {
  if (!itens[id]) return;
  itens[id] = { ...itens[id], dados: {}, apagado: true, versao: novoId(), sujo: true };
  gravar('itens', itens); desenhar(); sincronizar();
}
// Arquivos dos documentos ficam no IndexedDB
const banco = new Promise((ok, erro) => {
  const r = indexedDB.open('casal', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
  r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
});
banco.catch(() => {});
async function arq(modo, fn) {
  const t = (await banco).transaction('arquivos', modo), r = fn(t.objectStore('arquivos'));
  return new Promise((ok, erro) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => erro(t.error); });
}
const arqLer = id => arq('readonly', s => s.get(id));
const arqGravar = (id, v) => arq('readwrite', s => s.put(v, id));
const arqApagar = id => arq('readwrite', s => s.delete(id));

/* ---------- nuvem (Supabase, direto pela API) ---------- */
const CFG = window.CONFIG || {}, NUVEM = !!(CFG.supabaseUrl && CFG.supabaseKey), URL_BASE = (CFG.supabaseUrl || '').replace(/\/+$/, '');
let sessao = ler('sessao', null), estadoSync = '', falhasSync = 0;
const prazo = () => AbortSignal.timeout?.(25000);   // com sinal fraco a conexão fica pendurada: desiste e tenta de novo
async function autenticar(tipo, corpo) {
  const r = await fetch(`${URL_BASE}/auth/v1/token?grant_type=${tipo}`, { method: 'POST', signal: prazo(), headers: { apikey: CFG.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) { const e = new Error('auth'); e.status = r.status; throw e; }
  const j = await r.json();
  sessao = { acesso: j.access_token, renovar: j.refresh_token, vence: Date.now() + (j.expires_in - 60) * 1000 };
  gravar('sessao', sessao);
}
let renovando = null;
async function nuvem(caminho, opcoes = {}) {
  if (Date.now() > sessao.vence) {
    renovando ??= autenticar('refresh_token', { refresh_token: sessao.renovar }).finally(() => { renovando = null; });
    try { await renovando; } catch (e) {
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { sessao = null; localStorage.removeItem('sessao'); $('#folha').close(); $('#barra').close(); desenhar(); }
      throw e;
    }
  }
  const r = await fetch(URL_BASE + caminho, { ...(caminho.startsWith('/rest/') && { signal: prazo() }), ...opcoes, headers: { apikey: CFG.supabaseKey, Authorization: `Bearer ${sessao.acesso}`, ...opcoes.headers } });
  if (!r.ok) { const e = new Error(`${r.status} ${await r.text()}`); e.status = r.status; throw e; }
  return r;
}
let sincAtual = null, denovo = false;
function sincronizar() {
  if (!NUVEM || !sessao) return Promise.resolve();
  if (sincAtual) { denovo = true; return sincAtual; }
  sincAtual = (async () => {
    try { do { denovo = false; await enviar(); await receber(); } while (denovo); estadoSync = 'ok'; falhasSync = 0; }
    catch (e) { console.warn('sincronização', e); estadoSync = 'erro'; falhasSync++; }
    finally { sincAtual = null; }
  })();
  return sincAtual;
}
async function enviar() {
  const prontos = []; let falha;
  for (const i of Object.values(itens).filter(i => i.sujo)) {
    try {
      if (i.tipo === 'documento') {
        if (i.apagado) { await nuvem(`/storage/v1/object/documentos/${i.id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404 && e.status !== 400) throw e; }); await arqApagar(i.id); }
        else {
          const a = await arqLer(i.id);
          if (a?.pendente) {
            await nuvem(`/storage/v1/object/documentos/${i.id}`, { method: 'POST', headers: { 'Content-Type': a.blob.type, 'x-upsert': 'true' }, body: a.blob });
            await arqGravar(i.id, { blob: a.blob });
          }
        }
      }
      prontos.push(i);
    } catch (e) { falha = e; }   // um arquivo com problema não segura o resto
  }
  if (prontos.length) {
    await nuvem('/rest/v1/itens?on_conflict=id', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(prontos.map(({ id, tipo, dados, apagado }) => ({ id, tipo, dados, apagado }))) });
    for (const i of prontos) if (itens[i.id]?.versao === i.versao) itens[i.id].sujo = false;
    gravar('itens', itens);
  }
  if (falha) { avisar('Um documento ainda não foi enviado. O app vai tentar de novo.'); console.warn(falha); }
}
async function receber() {
  let cursor = ler('cursor', null), mudou = false;
  // Volta 30 s para não perder gravações simultâneas; repetir é inofensivo.
  const filtro = cursor ? `&servidor_em=gte.${encodeURIComponent(new Date(new Date(cursor) - 30000).toISOString())}` : '';
  for (let pulo = 0; ; pulo += 500) {
    const linhas = await (await nuvem(`/rest/v1/itens?select=id,tipo,dados,apagado,servidor_em${filtro}&order=servidor_em,id&limit=500&offset=${pulo}`)).json();
    for (const l of linhas) {
      cursor = l.servidor_em;
      const local = itens[l.id];
      if (local?.sujo) continue;
      if (local && local.apagado === l.apagado && local.remoto === l.servidor_em) continue;
      if (l.apagado && l.tipo === 'documento') await arqApagar(l.id);
      itens[l.id] = { id: l.id, tipo: l.tipo, dados: l.dados, apagado: l.apagado, versao: novoId(), sujo: false, remoto: l.servidor_em };
      mudou = true;
    }
    if (linhas.length < 500) break;
  }
  if (mudou && !gravar('itens', itens)) return;
  gravar('cursor', cursor);
  if (mudou) desenhar();
}

/* ---------- regras ---------- */
function ocorrencias(ini, fim) {
  const saida = [];
  for (const i of lista('evento')) {
    const e = i.dados, dur = e.ate ? Math.max(0, difDias(e.data, e.ate)) : 0;
    for (let k = 0; k < 5000; k++) {
      const d = k === 0 ? e.data : e.repete === 'semanal' ? somaDias(e.data, 7 * k) : e.repete === 'mensal' ? somaMeses(e.data, k) : e.repete === 'anual' ? somaMeses(e.data, 12 * k) : null;
      if (!d || d > fim) break;
      const f = somaDias(d, dur);
      if (f >= ini && !(e.excecoes || []).includes(d)) saida.push({ id: i.id, e, d, f });
    }
  }
  return saida.sort((a, b) => (a.d + (a.e.hora || '')).localeCompare(b.d + (b.e.hora || '')) || a.e.titulo.localeCompare(b.e.titulo));
}
// Datas comemorativas do Brasil, calculadas para qualquer ano ("!" = feriado nacional)
const FIXAS = { '01-01': '!Ano-Novo', '03-08': 'Dia da Mulher', '04-21': '!Tiradentes', '05-01': '!Dia do Trabalho', '06-12': 'Dia dos Namorados', '06-24': 'São João', '06-28': 'Dia do Orgulho LGBT+', '07-20': 'Dia do Amigo',
  '09-07': '!Independência do Brasil', '10-12': '!Nossa Senhora Aparecida e Dia das Crianças', '10-15': 'Dia dos Professores', '10-31': 'Halloween', '11-02': '!Finados', '11-15': '!Proclamação da República', '11-20': '!Consciência Negra',
  '12-24': 'Véspera de Natal', '12-25': '!Natal', '12-31': 'Véspera de Ano-Novo' };
function pascoa(a) {
  const c = Math.floor(a / 100), n = a % 19, k = Math.floor((c - 17) / 25);
  let i = (c - Math.floor(c / 4) - Math.floor((c - k) / 3) + 19 * n + 15) % 30;
  i -= Math.floor(i / 28) * (1 - Math.floor(i / 28) * Math.floor(29 / (i + 1)) * Math.floor((21 - n) / 11));
  const l = i - (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, m = 3 + Math.floor((l + 40) / 44);
  return `${a}-${p2(m)}-${p2(l + 28 - 31 * Math.floor(m / 4))}`;
}
const segundoDomingo = (a, m) => `${a}-${p2(m)}-${p2(8 + (7 - new Date(a, m - 1, 1).getDay()) % 7)}`;
const datasDoAno = {};
function comemorativas(ini, fim) {
  const saida = [];
  for (let a = +ini.slice(0, 4); a <= +fim.slice(0, 4); a++) {
    datasDoAno[a] ||= (p => [...Object.entries(FIXAS).map(([d, n]) => [`${a}-${d}`, n]), [somaDias(p, -47), 'Carnaval'], [somaDias(p, -46), 'Quarta-feira de Cinzas'], [somaDias(p, -2), '!Sexta-feira Santa'], [p, 'Páscoa'], [somaDias(p, 60), 'Corpus Christi'],
      [segundoDomingo(a, 5), 'Dia das Mães'], [segundoDomingo(a, 8), 'Dia dos Pais']].map(([d, n]) => ({ d, nome: n.replace('!', ''), feriado: n[0] === '!' })).sort((x, y) => x.d.localeCompare(y.d)))(pascoa(a));
    saida.push(...datasDoAno[a].filter(x => x.d >= ini && x.d <= fim));
  }
  return saida;
}
const PAGADORES = [['kelly', 'Kelly'], ['isabella', 'Isabella'], ['casal', 'As duas']];
const nomePagador = q => (PAGADORES.find(p => p[0] === q) || [])[1];
const valorParcela = (total, n, k) => Math.floor(total / n) + (k === 1 ? total % n : 0); // os centavos que sobram vão na primeira
// Conta ou entrada de todo mês: "valor" é o do começo; "apartir" guarda os reajustes e "so", os meses diferentes. Assim o passado não muda.
const valorMes = (d, m) => d.so?.[m] ?? d.apartir?.[Object.keys(d.apartir).filter(x => x <= m).sort().at(-1)] ?? d.valor;
function comValor(d, novo, vale, m) { // d = dados de antes
  if (novo === valorMes(d, m) && vale !== 'todos') return { valor: d.valor, so: d.so || {}, apartir: d.apartir || {} };
  if (vale === 'so') return { valor: d.valor, so: { ...d.so, [m]: novo }, apartir: d.apartir || {} };
  if (vale === 'todos' || m <= (d.fatura || d.vence || d.data).slice(0, 7)) return { valor: novo, so: {}, apartir: {} };
  const antes = o => Object.fromEntries(Object.entries(o || {}).filter(([x]) => x < m));
  return { valor: d.valor, so: antes(d.so), apartir: { ...antes(d.apartir), [m]: novo } };
}
const campoVale = m => campo('Se mudar o valor, vale para', `<select name="vale"><option value="frente">${mesAno(m + '-01')} em diante</option><option value="so">Só ${mesAno(m + '-01')}</option><option value="todos">Todos os meses, até os passados</option></select>`);
const mesesEntre = (a, b) => (b.slice(0, 4) - a.slice(0, 4)) * 12 + (b.slice(5, 7) - a.slice(5, 7));
const todoMes = b => !!(b.mensal || b.fixa);   // fixa = conta mensal encerrada: vai até o mês "parcelas"
function boletosDoMes(mes) { // mes = AAAA-MM
  return lista('boleto').flatMap(i => {
    if (i.dados.cartao) { // a fatura é uma conta de todo mês; o valor vem das compras (financas.js)
      const b = i.dados, valor = somaV(comprasDaFatura(i.id, mes)), pagou = b.pagos?.[mes];
      return valor ? [{ id: i.id, b, valor, parcela: '', vence: somaMeses(b.vence, mesesEntre(b.vence, mes)), pago: !!pagou, pagou }] : [];
    }
    const b = i.dados, k = mesesEntre(b.vence, mes), n = b.parcelas > 1 && !todoMes(b) ? b.parcelas : 1;
    if (k < 0 || (!b.mensal && k >= (b.fixa ? b.parcelas : n))) return [];
    const pagou = b.pagos?.[mes];   // false, 'kelly', 'isabella', 'casal' ou true (registros antigos, sem o nome)
    return [{ id: i.id, b, valor: n > 1 ? valorParcela(b.valor, n, k + 1) : todoMes(b) ? valorMes(b, mes) : b.valor, parcela: n > 1 ? `${k + 1} de ${n}` : '', vence: somaMeses(b.vence, k), pago: !!pagou, pagou }];
  }).sort((a, b) => a.vence.localeCompare(b.vence));
}
const volta = i => { const c = itens[i.dados.cat]; return !!c && !c.apagado && !!c.dados.volta; };   // categoria cujos itens voltam para a lista ao finalizar
const compras = () => lista('compra').filter(i => !i.dados.comprado || i.dados.comprado >= hoje() || volta(i));
const categorias = () => lista('categoria').sort((a, b) => a.dados.nome.localeCompare(b.dados.nome, 'pt-BR'));
const catAtual = () => { const c = itens[ler('cat', '')]; return c && c.tipo === 'categoria' && !c.apagado ? c.id : ''; };   // onde entram os próximos itens
function porCategoria(l) { // [nome, itens], só as que têm itens
  const cats = categorias();
  return [...cats.map(k => [k.dados.nome, l.filter(i => i.dados.cat === k.id)]), ['Sem categoria', l.filter(i => !cats.some(k => k.id === i.dados.cat))]].filter(g => g[1].length);
}
function limparCompras() { // só com os dados em dia: a categoria pode ter mudado no outro celular
  if (NUVEM && estadoSync !== 'ok') return;
  for (const i of lista('compra')) if (i.dados.comprado && i.dados.comprado < hoje() && !volta(i) && (!i.dados.cat || itens[i.dados.cat])) apagar(i.id);
}

/* ---------- telas ---------- */
const v = { aba: 'inicio', dia: hoje(), mesAberto: false, filtro: 'todos', busca: '', mes: hoje().slice(0, 7) };
const ABAS = { inicio: 'Início', agenda: 'Agenda', documentos: 'Documentos', mercado: 'Mercado', financas: 'Finanças' };
const ORDEM = ['inicio', 'chat', 'agenda', 'aulas', 'mercado', 'financas', 'documentos', 'cantinho', 'mapa'], NOME_ABA = k => ABAS[k] || 'Chat';   // barra lateral
const cab = (n, titulo, acao, rotulo) => `<div class="cab"><span class="ic">${ic(n)}</span><h2>${titulo}</h2>${acao ? `<button class="mais" data-acao="${acao}" aria-label="${rotulo}">${ic('mais')}</button>` : ''}</div>`;
const linhaEvento = o => `<button class="linha" data-acao="evento" data-id="${esc(o.id)}" data-dia="${o.d}"><span class="dia">${data(o.d).getDate()}<small>${mesCurto(o.d)}</small></span>
  <span class="corpo">${esc(o.e.titulo)}<small>${semana(o.d)} · ${o.f > o.d ? `até ${fmt(o.f, { day: 'numeric', month: 'short' }).replace('.', '')}` : o.e.hora ? esc(o.e.hora) + (o.e.fim ? ' às ' + esc(o.e.fim) : '') : 'Dia inteiro'}</small></span>${tag(o.e.quem)}</button>`;
const linhaData = o => `<div class="linha festiva"><span class="dia">${data(o.d).getDate()}<small>${mesCurto(o.d)}</small></span><span class="corpo">${o.nome}<small>${semana(o.d)}${o.feriado ? ' · Feriado nacional' : ''}</small></span>${ic('festa')}</div>`;
const linhaCompra = i => `<div class="linha ${i.dados.comprado ? 'feito' : ''}"><button class="marca" role="checkbox" aria-checked="${!!i.dados.comprado}" data-acao="marcar" data-id="${esc(i.id)}"><span class="check">${i.dados.comprado ? ic('check') : ''}</span>
  <span class="corpo">${esc(i.dados.nome)}</span>${i.dados.qtd ? `<small>${esc(i.dados.qtd)}</small>` : ''}${i.dados.por in NOMES ? `<span class="tag quem ${i.dados.por}" title="${NOMES[i.dados.por]} colocou na lista" aria-label="${NOMES[i.dados.por]} colocou na lista">${NOMES[i.dados.por][0]}</span>` : ''}</button><button class="ico" data-acao="compra" data-id="${esc(i.id)}" aria-label="Editar ${esc(i.dados.nome)}">${ic('menu')}</button></div>`;
const soma = (l, pago) => l.filter(x => x.pago === pago).reduce((s, x) => s + x.valor, 0);
const pagoPor = (l, q) => l.reduce((s, x) => s + (x.pagou === q ? x.valor : x.pagou === 'casal' ? (q === 'kelly' ? Math.ceil : Math.floor)(x.valor / 2) : 0), 0);
const totais = l => `<div class="totais"><div>Em aberto<b>${reais(soma(l, false))}</b></div><div>Pago<b>${reais(soma(l, true))}</b></div></div>`;

const TELAS = {
  documentos() {
    const perto = docsVencendo(PERTO);
    return `${perto.length ? `<section class="cartao" id="vencendo">${cab('documentos', perto.some(i => i.dados.vence < hoje()) ? 'Vencidos ou perto de vencer' : 'Perto de vencer')}${perto.map(linhaDoc).join('')}<p class="dica fim">Renovou? Guarde o novo e apague este, ou mude a data no ⋯.</p></section>` : ''}<section class="cartao">${cab('documentos', 'Documentos', 'novo-doc', 'Novo documento')}
      <input class="busca" id="busca" type="search" placeholder="Buscar documento" aria-label="Buscar documento" value="${esc(v.busca)}">
      <div class="chips">${['todos', 'kelly', 'isabella', 'casal'].map(f => `<button data-acao="filtro" data-f="${f}" aria-pressed="${v.filtro === f}">${NOMES[f] || 'Todos'}</button>`).join('')}</div><div id="docs">${listaDocs()}</div></section>`;
  },
  mercado() {
    const c = compras().sort((a, b) => a.dados.criado - b.dados.criado), falta = c.filter(i => !i.dados.comprado), ok = c.filter(i => i.dados.comprado), cats = categorias(), atual = catAtual();
    return `<div class="titulo"><h2>Mercado</h2><p>${c.length ? falta.length ? `${falta.length} para comprar${ok.length ? `, ${ok.length} no carrinho` : ''}` : 'Tudo no carrinho!' : 'A lista está vazia.'}</p></div>
      ${c.length ? `<span class="barra-meta" role="progressbar" aria-label="Itens no carrinho" aria-valuenow="${ok.length}" aria-valuemax="${c.length}"><i style="width:${ok.length / c.length * 100}%"></i></span>` : ''}
      <div class="cats" id="cats" role="group" aria-label="Categoria dos próximos itens">${cats.length ? [['', 'Sem categoria'], ...cats.map(k => [k.id, k.dados.nome])].map(([id, n]) => `<button data-acao="cat" data-id="${esc(id)}" aria-pressed="${id === atual}">${esc(n)}</button>`).join('') : ''}<button class="nova" data-acao="nova-cat">+ Categoria</button></div>
      ${atual ? `<p class="dica">Os próximos itens entram em ${esc(itens[atual].dados.nome)}. <button class="texto" data-acao="editar-cat" data-id="${esc(atual)}">Editar categoria</button></p>` : ''}
      ${porCategoria(falta).map(([n, l]) => `<section class="cartao lista">${cats.length ? `<h3 class="grupo">${esc(n)}<small>${l.length}</small></h3>` : ''}${l.map(linhaCompra).join('')}</section>`).join('') || `<section class="cartao"><p class="vazio">${ok.length ? 'Tudo comprado! Finalize a compra abaixo.' : 'Escreva o primeiro item no campo aqui embaixo.'}</p></section>`}
      ${ok.length ? `<section class="cartao lista carrinho"><h3 class="grupo">No carrinho<small>${ok.length}</small></h3>${ok.map(linhaCompra).join('')}<button class="botao verde" data-acao="finalizar">Finalizar compra</button><p class="dica">${ok.some(volta) ? 'Os itens das categorias que se repetem voltam para a lista. Os outros saem.' : 'Os itens saem da lista ao finalizar ou amanhã.'}</p></section>` : ''}
      <form class="add" data-form="compra"><input id="item" name="nome" placeholder="Adicionar item" aria-label="Item" required maxlength="80" autocomplete="off" enterkeyhint="done"><input id="qtd" name="qtd" placeholder="Qtd" aria-label="Quantidade" maxlength="12" autocomplete="off"><button class="mais verde" aria-label="Adicionar">${ic('mais')}</button></form>`;
  },
};
const semAcento = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function listaDocs() {
  const l = lista('documento').filter(i => (v.filtro === 'todos' || i.dados.quem === v.filtro) && semAcento(i.dados.nome).includes(semAcento(v.busca.trim()))).sort((a, b) => a.dados.nome.localeCompare(b.dados.nome));
  return l.map(linhaDoc).join('')
    || `<p class="vazio">${lista('documento').length ? 'Nenhum documento encontrado.' : 'Guarde aqui CNH, passaporte, comprovantes…'}</p>`;
}
function pintarAbas() {
  $('#abas').innerHTML = ORDEM.map(k => `<button data-aba="${k}" title="${NOME_ABA(k)}" ${v.aba === k ? 'aria-current="page"' : ''}>${ic(k)}<span>${NOME_ABA(k)}</span></button>`).join('') + `<button data-acao="ajustes" title="Ajustes">${ic('menu')}<span>Ajustes</span></button>`;
}
let desenhar = function () {   // o extras.js acrescenta o mapa
  const tela = $('#tela'), entrar = NUVEM && !sessao, inicial = entrar || !eu;
  document.body.classList.toggle('sem-abas', inicial);
  // preserva o que estiver sendo digitado quando a sincronização redesenha a tela
  const rolagem = $('#desliza')?.scrollLeft, rolaCats = $('#cats')?.scrollLeft, ativo = document.activeElement, foco = tela.contains(ativo) && ativo.id, digitado = Object.fromEntries([...tela.querySelectorAll('input[id]')].map(e => [e.id, e.value]));
  if (entrar) tela.innerHTML = `<section class="cartao"><form data-form="entrar"><div class="cab"><h2>Entrar</h2></div><label class="campo">E-mail<input id="email" name="email" type="email" autocomplete="username" required></label><label class="campo">Senha<input id="senha" name="senha" type="password" autocomplete="current-password" required></label><p class="erro" role="alert"></p><button class="botao">Entrar</button></form></section>`;
  else if (!eu) tela.innerHTML = `<section class="cartao"><div class="cab"><h2>Quem está usando este celular?</h2></div><button class="botao" data-acao="sou" data-q="kelly">Kelly</button><button class="botao" data-acao="sou" data-q="isabella">Isabella</button></section>`;
  else tela.innerHTML = TELAS[v.aba]?.() ?? '';   // a tela pode estar num arquivo que ainda vai carregar
  for (const [id, valor] of Object.entries(digitado)) { const e = document.getElementById(id); if (e) e.value = valor; }
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
  if (rolaCats && $('#cats')) $('#cats').scrollLeft = rolaCats;
  if (v.remLado && $('#rem-lados')) $('#rem-lados').scrollLeft = v.remLado * $('#rem-lados').clientWidth; if ($('#rem-lados')) alturaLados();
  if (rolagem && $('#desliza')) $('#desliza').scrollLeft = rolagem;
  pintarAbas();
};
// Voltar do celular (deslizar pela borda, botão ou seta), igual em Android e iPhone: cada coisa aberta por cima
// do Início vale um passo no histórico, e voltar fecha só a última. No Início, sem nada aberto, sai do app.
let desfazerNoChat = () => false, marcandoNoChat = () => false;
let chamadaAberta = () => false, minimizarChamada = () => {};
let recuando = 0, acerto = 0;
const trilha = [];   // telas por onde passou até chegar na atual
function niveis() { // do mais fundo para o que está na frente
  return [...trilha.map(a => () => irPara(a)), ...(v.aba === 'financas' && v.fin !== 'resumo' ? [() => verFin('resumo')] : []), ...(marcandoNoChat() ? [desfazerNoChat] : []), ...(chamadaAberta() ? [minimizarChamada] : []),
    ...($('#barra').open ? [() => $('#barra').close()] : []), ...(folha.open ? [() => folha.close()] : []), ...(folha.open && v.ajuste ? [() => ajustes('')] : [])];
}
const passo = () => history.state?.n || 0;
function acertar() { clearTimeout(acerto); acerto = setTimeout(acertarJa, 0); }   // junta mudanças do mesmo toque: fechar o menu e trocar de tela
function acertarJa() {
  if (recuando) return;
  const n = passo(), quer = niveis().length;
  if (quer < n) { recuando = setTimeout(() => { recuando = 0; acertar(); }, 1000); history.go(quer - n); }
  else if (quer > n && navigator.userActivation?.hasBeenActive !== false) for (let k = n + 1; k <= quer; k++) history.pushState({ n: k }, '');   // antes do primeiro toque o Android ignoraria o passo
}
for (const e of ['click', 'keyup']) document.addEventListener(e, () => { if (niveis().length !== passo()) acertar(); });
addEventListener('popstate', () => {
  if (recuando) { clearTimeout(recuando); recuando = 0; return acertar(); }
  for (let l = niveis(), k = l.length; k > passo(); k--) l[k - 1]();
  acertar();
});
if (history.state) history.replaceState(null, '');
function irPara(aba) {
  if (aba !== v.aba) { const k = aba === 'inicio' ? 0 : trilha.indexOf(aba); if (k >= 0) trilha.length = k; else trilha.push(v.aba); }
  v.aba = aba; acertar(); if (aba === 'mapa') pessoas = null; desenhar(); scrollTo(0, 0);
}

/* ---------- formulários ---------- */
const folha = $('#folha');
let urlAberta = null;
function abrir(titulo, html, antes = '') {
  soltarUrl();
  folha.innerHTML = `<div class="folha"><div class="cab">${antes}<h2>${titulo}</h2><button class="ico" data-acao="fechar" aria-label="Fechar">${ic('fechar')}</button></div>${html}</div>`;
  if (!folha.open) { folha.showModal(); acertar(); }
}
function soltarUrl() { if (urlAberta) { URL.revokeObjectURL(urlAberta); urlAberta = null; } }
folha.addEventListener('close', () => { v.ajuste = ''; acertar(); }); $('#barra').addEventListener('close', acertar);
folha.addEventListener('close', () => { if (!folha.open) setTimeout(() => { if (folha.open) return; folha.innerHTML = ''; soltarUrl(); }, 260); }); // o evento pode chegar depois de já ter reaberto
folha.addEventListener('click', e => { if (e.target === folha) folha.close(); });
const campo = (r, html) => `<label class="campo">${r}${html}</label>`;
const campoQuem = q => `<div class="campo" role="radiogroup" aria-label="De quem">De quem<div class="seg">${Object.entries(NOMES).map(([k, n]) => `<label><input type="radio" name="quem" value="${k}" ${k === q ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>`;
const rodape = (id, extra = '') => `<p class="erro" role="alert"></p><button class="botao">Salvar</button>${id ? extra || `<button type="button" class="botao perigo" data-acao="apagar" data-id="${esc(id)}">Apagar</button>` : ''}`;

// Quando avisar, em minutos antes. Com horário e sem horário têm opções diferentes; quem envia é o banco (nuvem/10)
const AVISAR = { hora: [[10, '10 min antes'], [30, '30 min antes'], [60, '1 hora antes'], [120, '2 horas antes'], [1440, '1 dia antes']], dia: [[0, 'No dia, às 8h'], [1440, '1 dia antes'], [10080, '1 semana antes']] };
const avisosDe = (e, k) => e.lembrar && (e.prova || !!e.hora === (k === 'hora')) ? e.lembrar : [k === 'hora' ? 60 : 0];
const campoAvisos = (e, opcoes = AVISAR) => Object.entries(opcoes).map(([k, l]) => `<div class="campo" id="avisar-${k}" role="group" aria-label="Quando avisar" ${!!e.hora === (k === 'hora') ? '' : 'hidden'}>Quando avisar<div class="marcas">${l.map(([m, n]) => `<label><input type="checkbox" name="avisar-${k}" value="${m}" ${avisosDe(e, k).includes(m) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>`).join('') + '<p class="dica" id="sem-aviso" hidden>Nenhum aviso marcado: não vai avisar.</p>';
function ajustarEvento() {
  const f = $('form[data-form=evento],form[data-form=prova]', folha); if (!f) return; const trab = f.dataset.form === 'prova' && f.prova.value === 'trabalho', k = f.hora.value ? 'hora' : 'dia';
  $('#avisar-hora').hidden = k !== 'hora'; $('#avisar-dia').hidden = k !== 'dia'; $('#sem-aviso').hidden = !!f.querySelector(`[name=avisar-${k}]:checked`);
  if (f.dataset.form === 'prova') { $('#campo-fim').hidden = trab; $('#rotulo-hora').textContent = trab ? 'Entregar até (opcional)' : 'Começa (opcional)'; }
}
function formEvento(id, dia, hora) {
  if (itens[id]?.dados.prova) return formProva(id);
  if (itens[id]?.dados.especial) return formEspecial(id);
  const e = itens[id]?.dados || { data: dia || (v.aba === 'agenda' ? v.dia : hoje()), hora, fim: hora && hora < '23:00' ? relogio(minutos(hora) + 60) : '', quem: 'casal' }, rep = e.repete;
  abrir(id ? 'Editar compromisso' : 'Novo compromisso', `<form data-form="evento" data-id="${esc(id || '')}">
    ${campo('O quê', `<input name="titulo" required maxlength="120" value="${esc(e.titulo)}">`)}
    <div class="dupla">${campo(rep ? 'Começa em' : 'Dia', `<input name="data" type="date" required value="${esc(e.data)}">`)}${campo('Até o dia (opcional)', `<input name="ate" type="date" value="${esc(e.ate)}">`)}</div>
    <div class="dupla">${campo('Das (opcional)', `<input name="hora" type="time" value="${esc(e.hora)}">`)}${campo('Às', `<input name="fim" type="time" value="${esc(e.fim)}">`)}</div>
    <div class="dupla">${campo('Repete', `<select name="repete">${[['', 'Não'], ['semanal', 'Toda semana'], ['mensal', 'Todo mês'], ['anual', 'Todo ano']].map(([k, n]) => `<option value="${k}" ${k === (rep || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}</div>${campoAvisos(e)}
    ${campoQuem(e.quem)}${campo('Observação', `<textarea name="obs" rows="2" maxlength="1000">${esc(e.obs)}</textarea>`)}
    ${rodape(id, rep ? `<button type="button" class="botao leve" data-acao="pular" data-id="${esc(id)}" data-dia="${esc(dia)}">Tirar só o dia ${fmt(dia, { day: '2-digit', month: '2-digit' })}</button><button type="button" class="botao perigo" data-acao="apagar" data-id="${esc(id)}">Apagar todas as repetições</button>` : '')}</form>`);
  ajustarEvento();
}
function formBoleto(id) {
  const b = itens[id]?.dados || { quem: v.aba === 'financas' ? v.finDe : 'casal', vence: v.aba === 'financas' && v.mes !== hoje().slice(0, 7) ? v.mes + '-10' : hoje() };
  const repete = id && todoMes(b), agora = repete ? valorMes(b, v.mes) : b.valor;
  const tipo = todoMes(b) ? 'mensal' : b.parcelas > 1 ? 'parcelada' : 'unica';
  abrir(id ? 'Editar conta' : 'Nova conta ou compra', `<form data-form="boleto" data-id="${esc(id || '')}">
    ${campo('Descrição', `<input name="nome" required maxlength="100" placeholder="Geladeira, aluguel, luz…" value="${esc(b.nome)}">`)}
    <div class="campo" role="radiogroup" aria-label="Como é o pagamento">Como é o pagamento<div class="seg">${[['unica', 'Uma vez'], ['parcelada', 'Parcelado'], ['mensal', 'Todo mês']].map(([k, n]) => `<label><input type="radio" name="tipo" value="${k}" ${k === tipo ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></div>
    <div class="dupla">${campo('<span id="rotulo-valor"></span>', `<input name="valor" required inputmode="decimal" placeholder="0,00" value="${agora != null ? (agora / 100).toFixed(2).replace('.', ',') : ''}">`)}<label class="campo" id="campo-parcelas">Parcelas<input name="parcelas" type="number" inputmode="numeric" min="2" max="120" value="${b.parcelas > 1 ? b.parcelas : 2}"></label></div>
    <p class="dica" id="conta-parcela"></p>${repete ? `<div id="campo-vale">${campoVale(v.mes)}</div>` : ''}
    ${campo('<span id="rotulo-vence"></span>', `<input name="vence" type="date" required value="${esc(b.vence)}">`)}${campoQuem(b.quem)}${campoCat(b.cat)}
    ${campo('Quem paga', `<select name="pagador">${[['', 'Perguntar ao marcar como pago'], ...PAGADORES].map(([k, n]) => `<option value="${k}" ${k === (b.pagador || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
    ${campo('Código de barras ou Pix (opcional)', `<textarea name="codigo" rows="2" maxlength="600">${esc(b.codigo)}</textarea>`)}
    ${b.codigo ? '<button type="button" class="botao leve" data-acao="copiar">Copiar código</button>' : ''}${rodape(id, repete ? `<button type="button" class="botao leve" data-acao="${b.fixa ? 'reabrir' : 'encerrar'}" data-id="${esc(id)}">${b.fixa ? 'Voltar a repetir todo mês' : `Encerrar: ${mesAno(v.mes + '-01')} é o último`}</button><button type="button" class="botao perigo" data-acao="apagar" data-id="${esc(id)}">Apagar todos os meses</button>` : '')}</form>`);
  ajustarConta();
}
function ajustarConta() { // mostra só o que faz sentido para o tipo escolhido
  const f = $('form[data-form=boleto]', folha); if (!f) return;
  const tipo = f.tipo.value, total = centavos(f.valor.value), n = +f.parcelas.value, parc = tipo === 'parcelada';
  if ($('#campo-vale')) $('#campo-vale').hidden = tipo !== 'mensal';
  $('#campo-parcelas').hidden = !parc; f.parcelas.disabled = !parc;
  $('#rotulo-valor').textContent = parc ? 'Valor total (R$)' : 'Valor (R$)';
  $('#rotulo-vence').textContent = tipo === 'unica' ? 'Vencimento' : 'Primeiro vencimento';
  $('#conta-parcela').textContent = parc && total > 0 && n > 1 ? `${n}x de ${reais(valorParcela(total, n, 2))}${valorParcela(total, n, 1) !== valorParcela(total, n, 2) ? ` (a primeira, ${reais(valorParcela(total, n, 1))})` : ''}` : '';
}
function perguntarPagador(id, nome, mes) {
  abrir('Quem pagou?', `<p class="dica">${esc(nome)}</p>${PAGADORES.map(([k, n]) => `<button class="botao ${k === 'casal' ? 'leve' : ''}" data-acao="pago-por" data-id="${esc(id)}" data-mes="${mes}" data-q="${k}">${n}</button>`).join('')}`);
}
function formDoc(id) {
  const d = itens[id]?.dados || { quem: eu };
  abrir(id ? 'Editar documento' : 'Novo documento', `<form data-form="documento" data-id="${esc(id || '')}">
    ${id ? '' : campo('Arquivo (PDF ou foto)', '<input name="arquivo" type="file" accept="application/pdf,image/*" required>')}
    ${campo('Nome', `<input name="nome" required maxlength="100" placeholder="CNH, passaporte…" value="${esc(d.nome)}">`)}${campoQuem(d.quem)}${campoValidade(d)}${rodape(id)}</form>`);
}
function formCategoria(id) {
  abrir(id ? 'Editar categoria' : 'Nova categoria', `<form data-form="categoria" data-id="${esc(id || '')}">${campo('Nome', `<input name="nome" required maxlength="40" placeholder="Ex.: Compra usual" value="${esc(itens[id]?.dados.nome)}">`)}
    <label class="opcao"><input type="checkbox" name="volta" ${itens[id]?.dados.volta ? 'checked' : ''}><span>Compra que se repete<small>Ao finalizar a compra, os itens voltam para a lista.</small></span></label>${rodape(id, `<button type="button" class="botao perigo" data-acao="apagar-cat" data-id="${esc(id)}">Apagar categoria</button>`)}</form>`);
}
function formCompra(id) {
  const c = itens[id].dados;
  abrir('Editar item', `<form data-form="compra" data-id="${esc(id)}">${campo('Item', `<input name="nome" required maxlength="80" value="${esc(c.nome)}">`)}${campo('Quantidade', `<input name="qtd" maxlength="12" value="${esc(c.qtd)}">`)}${campo('Categoria', `<select name="cat"><option value="">Sem categoria</option>${categorias().map(k => `<option value="${esc(k.id)}" ${k.id === c.cat ? 'selected' : ''}>${esc(k.dados.nome)}</option>`).join('')}</select>`)}
    ${c.por in NOMES ? `<p class="dica">${NOMES[c.por]} colocou na lista em ${new Date(c.criado).toLocaleDateString('pt-BR')}.</p>` : ''}${rodape(id)}</form>`);
}
let arquivoAberto = null;
async function verDoc(id) {
  const d = itens[id].dados;
  abrir(esc(d.nome), '<p class="vazio" id="carregando">Abrindo…</p>');
  const minha = $('#carregando');
  try {
    let blob = (await arqLer(id))?.blob;
    if (!blob) {
      if (!NUVEM) throw new Error('arquivo ausente');
      blob = new Blob([await (await nuvem(`/storage/v1/object/authenticated/documentos/${id}`)).arrayBuffer()], { type: d.mime });
      await arqGravar(id, { blob });   // fica disponível sem internet
    }
    if (!minha.isConnected) return;    // fechou antes de carregar
    urlAberta = URL.createObjectURL(blob);
    const ext = d.mime === 'application/pdf' ? 'pdf' : (d.mime.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
    arquivoAberto = new File([blob], `${d.nome.replace(/[\\/:*?"<>|]/g, '-')}.${ext}`, { type: d.mime });
    minha.outerHTML = `${ext === 'pdf' ? visorPdf(d.nome) : `<div class="visor"><img src="${urlAberta}" alt="${esc(d.nome)}"></div>`}<div class="dupla"><button class="botao" data-acao="compartilhar">Compartilhar</button><button class="botao leve" data-acao="baixar">Salvar no celular</button></div>`;
    if (ext === 'pdf') mostrarPdf(blob);
  } catch (e) { console.warn(e); if (minha.isConnected) minha.textContent = 'Não foi possível abrir. Verifique a internet e tente de novo.'; }
}
const TEMAS = { auto: 'Automático', claro: 'Claro', escuro: 'Escuro' };
const AJUSTES = {   // cada parte: nome, situação de agora e conteúdo
  avisos: ['Notificações', () => !podeAvisar() ? 'Não funcionam neste navegador' : avisosAqui ? 'Ligadas neste celular' : 'Desligadas neste celular', () => painelAvisos()],
  aparelho: ['Este celular e a foto', () => `É de ${NOMES[eu]}`, () => `<p class="sub">Este celular é da</p><div class="seg">${['kelly', 'isabella'].map(q => `<label><input type="radio" name="eu" value="${q}" ${eu === q ? 'checked' : ''}><span>${NOMES[q]}</span></label>`).join('')}</div><button class="botao leve" data-acao="foto">Trocar a foto de vocês</button>`],
  aparencia: ['Aparência', () => TEMAS[temaEscolhido()], () => `<div class="seg">${Object.entries(TEMAS).map(([k, n]) => `<label><input type="radio" name="tema" value="${k}" ${temaEscolhido() === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><p class="dica fim">Automático segue o claro e escuro do celular. A escolha vale só para este aparelho.</p>`],
  copia: ['Cópia de segurança', () => ultimaCopia() ? `Última em ${fmt(ultimaCopia(), { day: '2-digit', month: '2-digit', year: 'numeric' })}` : 'Nenhuma feita ainda', () => painelCopia()],
  conta: ['Conta e sincronização', () => { const n = Object.values(itens).filter(i => i.sujo).length; return !NUVEM ? 'Dados só neste aparelho' : estadoSync === 'erro' ? 'Sem conexão agora' : n ? `${n} para enviar` : 'Tudo sincronizado'; },
    () => { const pend = Object.values(itens).filter(i => i.sujo).length; return `<p class="dica">${!NUVEM ? 'Desligada. Os dados estão só neste aparelho. O LEIA-ME explica como ligar.' : estadoSync === 'erro' ? 'Sem conexão com a nuvem agora. O app tenta de novo sozinho.' : pend ? `${pend} alteração(ões) para enviar.` : 'Tudo sincronizado.'}</p>
    ${NUVEM ? '<button class="botao leve" data-acao="sincronizar">Sincronizar agora</button><button class="botao perigo" data-acao="sair">Sair deste aparelho</button><button class="link" data-acao="sair" data-todos="1">Perdi um celular: sair de todos os aparelhos</button>' : ''}`; }],
};
function ajustes(parte = v.ajuste || '') {
  v.ajuste = parte;
  if (parte) abrir(AJUSTES[parte][0], AJUSTES[parte][2](), '<button class="ico" data-acao="ajuste" data-k="" aria-label="Voltar para Ajustes">' + ic('antes') + '</button>');
  else abrir('Ajustes', Object.entries(AJUSTES).filter(([k]) => NUVEM || k !== 'avisos').map(([k, [n, como]]) => `<button class="linha porta" data-acao="ajuste" data-k="${k}"><span class="corpo">${n}<small>${como()}</small></span>${ic('depois')}</button>`).join(''));
  acertar();
}
async function trocarFoto(arquivo) {
  try {
    const url = URL.createObjectURL(arquivo), img = new Image(); img.src = url; await img.decode();
    const esc1 = Math.min(1, 1100 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = img.width * esc1; c.height = img.height * esc1; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    salvar('capa', { foto: c.toDataURL('image/jpeg', .8) }, 'capa'); folha.close();
  } catch { avisar('Não consegui abrir essa foto.'); }
}

/* ---------- ações ---------- */
const mudar = (id, novo) => salvar(itens[id].tipo, { ...itens[id].dados, ...novo }, id);
const ACOES = {
  fechar: () => folha.close(), ajustes: () => ajustes(''), ajuste: b => ajustes(b.dataset.k),
  sou: b => { eu = b.dataset.q; gravar('eu', eu); desenhar(); },
  foto: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => i.files[0] && trocarFoto(i.files[0]); i.click(); },
  'novo-evento': () => formEvento(), evento: b => formEvento(b.dataset.id, b.dataset.dia),
  'novo-boleto': () => formBoleto(), boleto: b => formBoleto(b.dataset.id),
  'novo-doc': () => formDoc(), doc: b => formDoc(b.dataset.id), 'ver-doc': b => verDoc(b.dataset.id), compra: b => formCompra(b.dataset.id),
  'ir-mercado': () => { irPara('mercado'); $('#item').focus(); }, 'ir-financas': () => { v.mes = hoje().slice(0, 7); v.fin = 'resumo'; irPara('financas'); },
  dia: b => { v.dia = b.dataset.dia; desenhar(); }, hoje: () => { v.dia = hoje(); desenhar(); }, 'ver-mes': () => { v.mesAberto = !v.mesAberto; desenhar(); },
  mes: b => { v.mes = somaMeses(v.mes + '-01', +b.dataset.n).slice(0, 7); desenhar(); },
  filtro: b => { v.filtro = b.dataset.f; desenhar(); },
  cat: b => { gravar('cat', b.dataset.id); desenhar(); }, 'nova-cat': () => formCategoria(), 'editar-cat': b => formCategoria(b.dataset.id),
  'apagar-cat': b => { if (confirm('Apagar esta categoria? Os itens dela continuam na lista, sem categoria.')) { apagar(b.dataset.id); folha.close(); } },
  finalizar: () => {
    const ok = compras().filter(i => i.dados.comprado), n = ok.filter(volta).length, m = ok.length - n, s = (q, um, mais) => q ? `${q} ${q > 1 ? mais : um}` : '';
    if (!confirm(`Finalizar a compra? ${[s(n, 'item volta para a lista', 'itens voltam para a lista'), s(m, 'item sai', 'itens saem')].filter(Boolean).join(' e ')}.`)) return;
    for (const i of ok) volta(i) ? mudar(i.id, { comprado: null }) : apagar(i.id);
    avisar('Compra finalizada.');
  },
  marcar: b => mudar(b.dataset.id, { comprado: itens[b.dataset.id].dados.comprado ? null : hoje() }),
  pagar: b => {
    const id = b.dataset.id, m = b.dataset.mes || v.mes, d = itens[id].dados, p = d.pagos || {};
    if (p[m]) mudar(id, { pagos: { ...p, [m]: false } });
    else if (d.pagador) { mudar(id, { pagos: { ...p, [m]: d.pagador } }); avisar(`${d.nome}: paga por ${nomePagador(d.pagador)}.`, { rotulo: 'Desfazer', fazer: () => mudar(id, { pagos: { ...itens[id].dados.pagos, [m]: false } }) }); }
    else perguntarPagador(id, d.nome, m);
  },
  'pago-por': b => { const { id, mes, q } = b.dataset; mudar(id, { pagos: { ...itens[id].dados.pagos, [mes]: q } }); folha.close(); },
  encerrar: b => {
    const { id } = b.dataset, antes = itens[id].dados, n = mesesEntre(antes.vence, v.mes) + 1; if (n < 1) return;
    mudar(id, { mensal: false, fixa: true, parcelas: n }); folha.close(); avisar('Conta encerrada. Os meses passados continuam.', { rotulo: 'Desfazer', fazer: () => salvar('boleto', antes, id) });
  },
  reabrir: b => { mudar(b.dataset.id, { mensal: true, fixa: false, parcelas: 1 }); folha.close(); },
  pular: b => { mudar(b.dataset.id, { excecoes: [...(itens[b.dataset.id].dados.excecoes || []), b.dataset.dia] }); folha.close(); },
  apagar: async b => {
    const id = b.dataset.id, i = itens[id]; if (!i) return;
    if (i.tipo === 'documento') { if (!confirm('Apagar de vez? Também some do celular da outra pessoa.')) return; await arqApagar(id); apagar(id); return folha.close(); }
    apagar(id); folha.close(); avisar('Apagado.', { rotulo: 'Desfazer', fazer: () => salvar(i.tipo, i.dados, id) });
  },
  copiar: async b => { try { await navigator.clipboard.writeText(b.form.codigo.value); avisar('Código copiado.'); } catch { avisar('Não consegui copiar.'); } },
  compartilhar: async () => {
    if (navigator.canShare?.({ files: [arquivoAberto] })) { try { await navigator.share({ files: [arquivoAberto] }); } catch (e) { if (e.name !== 'AbortError') avisar('Não foi possível compartilhar.'); } }
    else { const a = document.createElement('a'); a.href = urlAberta; a.download = arquivoAberto.name; a.click(); }
  },
  sincronizar: async () => { await sincronizar(); if (folha.open) ajustes(); },
  sair: async b => {
    const todos = !!b.dataset.todos;
    const pend = Object.values(itens).some(i => i.sujo);
    if (!confirm(pend ? 'Há alterações que ainda não foram enviadas e serão perdidas. Sair mesmo assim?' : todos ? 'Desconectar a sua conta de todos os celulares, inclusive deste? Os dados continuam na nuvem.' : 'Sair e remover os dados deste aparelho? Eles continuam na nuvem.')) return;
    if (sincAtual) await sincAtual;
    await desligarAvisos().catch(() => {});
    try { await nuvem(`/auth/v1/logout?scope=${todos ? 'global' : 'local'}`, { method: 'POST' }); }   // cancela o acesso no servidor
    catch (e) { console.warn('sair', e); if (todos && sessao) return avisar('Não consegui desconectar os outros celulares. Verifique a internet e tente de novo.'); }
    await arq('readwrite', s => s.clear()); localStorage.clear(); location.reload();
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao],[data-aba]'); if (!b) return;
  if (b.dataset.aba) { if (b.dataset.aba === 'financas') v.fin = 'resumo'; if (b.dataset.aba === 'aulas') v.dia = hoje(); irPara(b.dataset.aba); } else ACOES[b.dataset.acao](b);
});
document.addEventListener('input', e => {
  if (e.target.form?.dataset.form === 'boleto') ajustarConta();
  if (['evento', 'prova'].includes(e.target.form?.dataset.form)) ajustarEvento();
  if (e.target.name === 'tema') { gravar('tema', e.target.value); porTema(); }
  if (e.target.id === 'busca') { v.busca = e.target.value; $('#docs').innerHTML = listaDocs(); } });
document.addEventListener('change', e => {
  if (e.target.name === 'eu') { eu = e.target.value; gravar('eu', eu); desenhar(); }
  if (e.target.name === 'arquivo') { const n = e.target.form.nome; if (!n.value && e.target.files[0]) n.value = e.target.files[0].name.replace(/\.[^.]+$/, ''); }
});
const ENVIOS = {
  async entrar(f) { try { await autenticar('password', { email: f.email.trim(), password: f.senha }); } catch (e) { throw e.status ? 'E-mail ou senha incorretos.' : 'Sem conexão. Tente de novo.'; } desenhar(); sincronizar(); },
  evento(f, id) {
    if (f.ate && f.ate < f.data) throw 'A data final é antes do começo.';
    if (f.fim && !(f.ate > f.data) && (!f.hora || f.fim <= f.hora)) throw 'O término precisa ser depois do começo.';
    salvar('evento', { titulo: f.titulo.trim(), data: f.data, hora: f.hora, fim: f.ate > f.data ? '' : f.fim, ate: f.ate > f.data ? f.ate : '', repete: f.repete, quem: f.quem, obs: f.obs.trim(), excecoes: itens[id]?.dados.excecoes || [],
      lembrar: [...folha.querySelectorAll(`[name=avisar-${f.hora ? 'hora' : 'dia'}]:checked`)].map(x => +x.value) }, id);
  },
  boleto(f, id) {
    const valor = centavos(f.valor); if (!(valor > 0)) throw 'Digite um valor válido, por exemplo 129,90.';
    const antigo = itens[id]?.dados; let pagos = antigo?.pagos || {};
    let mensal = f.tipo === 'mensal', parcelas = f.tipo === 'parcelada' ? Math.round(+f.parcelas) : 1, extra = {};
    if (f.tipo === 'parcelada' && !(parcelas >= 2 && parcelas <= 120)) throw 'O número de parcelas vai de 2 a 120.';
    if (valor < parcelas) throw 'O valor é pequeno demais para esse número de parcelas.';
    if (mensal && antigo && todoMes(antigo)) {
      const pago = Object.keys(pagos).filter(m => pagos[m]).sort()[0];
      if (pago && pago < f.vence.slice(0, 7)) throw `Há meses pagos desde ${mesAno(pago + '-01').toLowerCase()}. Para mudar só o dia, mantenha o mês do primeiro vencimento.`;
      extra = comValor(antigo, valor, f.vale, v.mes);
      if (antigo.fixa) { mensal = false; parcelas = antigo.parcelas - mesesEntre(antigo.vence, f.vence); extra.fixa = true; if (parcelas < 1) throw 'O primeiro vencimento ficou depois do fim da conta.'; }
    } else if (antigo && !antigo.mensal && !mensal) { // mudou o primeiro mês: leva os "pagos" junto
      const [a1, m1] = antigo.vence.split('-').map(Number), [a2, m2] = f.vence.split('-').map(Number), k = (a2 - a1) * 12 + m2 - m1;
      pagos = Object.fromEntries(Object.entries(pagos).map(([m, q]) => [somaMeses(m + '-01', k).slice(0, 7), q]));
    }
    salvar('boleto', { nome: f.nome.trim(), valor, vence: f.vence, mensal, parcelas, pagador: f.pagador, quem: f.quem, cat: f.cat, codigo: f.codigo.trim(), pagos, ...extra }, id);
  },
  async documento(f, id) {
    const validade = lerValidade(f);
    if (id) return mudar(id, { nome: f.nome.trim(), quem: f.quem, ...validade });
    const a = f.arquivo;
    if (a.type !== 'application/pdf' && !a.type.startsWith('image/')) throw 'Escolha um PDF ou uma foto.';
    if (a.size > 20 * 1024 * 1024) throw 'O arquivo passa de 20 MB.';
    const novo = novoId();
    try { await arqGravar(novo, { blob: new Blob([await a.arrayBuffer()], { type: a.type }), pendente: true }); } catch { throw 'Não consegui guardar o arquivo neste aparelho.'; }
    salvar('documento', { nome: f.nome.trim(), quem: f.quem, mime: a.type, ...validade }, novo);
    navigator.storage?.persist?.();
  },
  categoria(f, id) {
    const nome = f.nome.trim(), igual = categorias().find(k => k.id !== id && k.dados.nome.toLowerCase() === nome.toLowerCase());
    if (igual) throw 'Já existe uma categoria com esse nome.';
    const volta = !!f.volta;
    if (id) mudar(id, { nome, volta }); else { gravar('cat', id = novoId()); salvar('categoria', { nome, volta }, id); }
  },
  compra(f, id) { if (id) mudar(id, { nome: f.nome.trim(), qtd: f.qtd.trim(), cat: f.cat }); else { $('#item').value = $('#qtd').value = ''; salvar('compra', { nome: f.nome.trim(), qtd: f.qtd.trim(), cat: catAtual(), por: eu, comprado: null, criado: Date.now() }); $('#item').focus(); } },
};
document.addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target, botao = $('button:not([type=button])', form), erro = $('.erro', form), f = Object.fromEntries(new FormData(form));
  if ('nome' in f && !f.nome.trim() || 'titulo' in f && !f.titulo.trim()) { if (erro) erro.textContent = 'Preencha o nome.'; return; }
  if (botao) botao.disabled = true;
  try { await ENVIOS[form.dataset.form](f, form.dataset.id || undefined); if (folha.contains(form)) folha.close(); }
  catch (x) { if (typeof x !== 'string') console.error(x); if (erro) { erro.textContent = typeof x === 'string' ? x : 'Algo deu errado. Tente de novo.'; erro.scrollIntoView({ block: 'nearest' }); } }
  finally { if (botao) botao.disabled = false; }
});

/* ---------- partida ---------- */
let diaAtual = hoje();
function acordar() {
  if (document.hidden) return;
  if (diaAtual !== hoje()) { if (v.dia === diaAtual) v.dia = hoje(); diaAtual = hoje(); desenhar(); }
  sincronizar().then(limparCompras);
}
desenhar(); sincronizar().then(limparCompras);
document.addEventListener('visibilitychange', acordar);
addEventListener('online', acordar);
setInterval(acordar, 15000);
// Versão nova: o app procura ao abrir e ao voltar para a tela, e recarrega sozinho quando nada está sendo feito
const ocupada = () => folha.open || lig || grav || tocando || [...document.querySelectorAll('#tela input:not([type=checkbox]):not([type=radio]), #tela textarea')].some(e => e === document.activeElement || (e.value && e.value !== e.defaultValue));
function recarregar(ir = () => location.reload()) {
  if (ocupada()) return void setTimeout(recarregar, 4000, ir);
  if (v.aba !== 'inicio') history.replaceState(history.state, '', '#' + v.aba);
  ir();
}
if ('serviceWorker' in navigator && window.isSecureContext) {
  const sw = navigator.serviceWorker; let tinha = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (tinha) recarregar(); tinha = true; });
  sw.register('sw.js', { updateViaCache: 'none' }).then(r => {
    let vez = Date.now(); const ver = () => { if (!document.hidden && Date.now() - vez > 60000) { vez = Date.now(); r.update().catch(() => {}); } };
    document.addEventListener('visibilitychange', ver); setInterval(ver, 600000);
  }).catch(e => console.warn(e));
}
