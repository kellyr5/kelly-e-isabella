'use strict';
/* Barra lateral e movimentos. Em telas largas a barra fica fixa e encolhe; no celular é uma gaveta. */
const barra = $('#barra'), telaLarga = matchMedia('(min-width:760px)'), calmo = matchMedia('(prefers-reduced-motion:reduce)');
document.body.classList.toggle('barra-curta', !!ler('barraCurta', false));
ACOES.barra = () => { if (!telaLarga.matches && !barra.open) { barra.showModal(); acertar(); } };
ACOES.recolher = () => { if (telaLarga.matches) gravar('barraCurta', document.body.classList.toggle('barra-curta')); };   // no celular o toque já fecha a gaveta
barra.addEventListener('click', e => { if (barra.open && (e.target === barra || e.target.closest('button'))) barra.close(); });
telaLarga.addEventListener('change', () => barra.close());

// Troca de tela e de período: o conteúdo entra pelo lado de onde vem
function deslizar(n) { if (!calmo.matches) animar($('.agenda') ? [$('#ag-rola,.ag-mes')] : $('#tela').children, `translateX(${n * 28}px)`); }
// o botão flutuante fica parado
function animar(l, de) { for (const e of l) if (e && !e.classList.contains('flutua')) e.animate([{ opacity: .2, transform: de }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.05,.7,.1,1)' }); }
const irSemMovimento = irPara;
irPara = function (aba) {
  const antes = v.aba; irSemMovimento(aba);
  if (antes !== aba && !calmo.matches) animar($('#tela').children, 'translateY(10px)');
};
const mudarMes = ACOES.mes; ACOES.mes = b => { mudarMes(b); deslizar(+b.dataset.n); };
const diaDaAula = ACOES['aula-dia']; ACOES['aula-dia'] = b => { diaDaAula(b); deslizar(+b.dataset.n); };

// Gestos: na agenda, arrastar para o lado muda o período; nas outras telas, para a direita abre o menu
let gestoLado = null;
document.addEventListener('touchstart', e => {
  const t = e.touches[0]; gestoLado = null;
  if (e.touches.length > 1 || folha.open || barra.open || ['chat', 'mapa'].includes(v.aba) || document.body.classList.contains('sem-abas') || e.target.closest('input,select,textarea,.desliza,.paginas,.cats,.carrossel,.sub-abas,#ligacao')) return;
  if (t.clientX < 24 || t.clientX > innerWidth - 24) return;   // a borda é do gesto de voltar do celular
  gestoLado = { x: t.clientX, y: t.clientY, em: Date.now() };
}, { passive: true });
document.addEventListener('touchend', e => {
  if (!gestoLado) return; const t = e.changedTouches[0], x = t.clientX - gestoLado.x, y = t.clientY - gestoLado.y, rapido = Date.now() - gestoLado.em < 700; gestoLado = null;
  if (!rapido || Math.abs(x) < 60 || Math.abs(x) < Math.abs(y) * 2) return;
  if ($('.agenda')) andarAgenda(x < 0 ? 1 : -1);
  else if (v.aba === 'remedios' && (x < 0) === (deQuemRem() === eu)) { ACOES['rem-de']({ dataset: { q: outraDe(eu) === deQuemRem() ? eu : outraDe(eu) } }); deslizar(x < 0 ? 1 : -1); }   // Meus | a outra
  else if (x > 0) ACOES.barra();
}, { passive: true });
// Puxar a gaveta para a esquerda, ou a folha para baixo pelo topo, fecha acompanhando o dedo
function arrastaFecha(el, eixo, sinal, pode) {
  let p = null, d = 0;
  el.addEventListener('touchstart', e => { p = el.open && e.touches.length === 1 && pode(e) ? e.touches[0]['client' + eixo] : null; d = 0; }, { passive: true });
  el.addEventListener('touchmove', e => { if (p === null) return; d = Math.max(0, (e.touches[0]['client' + eixo] - p) * sinal); if (d > 8) { el.style.transition = 'none'; el.style.transform = `translate${eixo}(${d * sinal}px)`; } }, { passive: true });
  const fim = () => { if (p === null) return; p = null; el.style.transition = el.style.transform = ''; if (d > 80) el.close(); };
  el.addEventListener('touchend', fim); el.addEventListener('touchcancel', fim);
}
arrastaFecha(barra, 'X', -1, () => !telaLarga.matches);
arrastaFecha(folha, 'Y', 1, e => folha.scrollTop <= 0 && !!e.target.closest('.folha>.cab:first-child'));
desenhar(); pintarAbas();

/* ---------- atualizar a página continua onde a pessoa estava; abrir o app de novo começa no Início ---------- */
const LUGAR = ['dia', 'mes', 'visao', 'aulaVisao', 'aulasDe', 'finDe', 'fin', 'remDe', 'remDia', 'remLado', 'filtro'];
addEventListener('pagehide', () => { try { sessionStorage.setItem('lugar', JSON.stringify({ aba: v.aba, y: scrollY, em: hoje(), v: Object.fromEntries(LUGAR.filter(k => v[k] !== undefined).map(k => [k, v[k]])) })); } catch { /* sem espaço */ } });
if (performance.getEntriesByType('navigation')[0]?.type === 'reload' && eu && !(NUVEM && !sessao)) {
  let l = null; try { l = JSON.parse(sessionStorage.getItem('lugar')); } catch { /* começa no Início */ }
  if (l && l.aba in TELAS) {
    if (l.em === hoje()) Object.assign(v, l.v);
    if (l.aba !== 'inicio') irSemMovimento(l.aba); else { desenhar(); const p = $('#rem-lados'); if (p && v.remLado) p.scrollLeft = v.remLado * p.clientWidth; }
    if (l.y && l.aba !== 'chat') addEventListener('load', () => requestAnimationFrame(() => { if (v.aba === l.aba && scrollY === 0) scrollTo(0, l.y); }));
  }
}
