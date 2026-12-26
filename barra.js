'use strict';
/* Barra lateral: gaveta no celular; em telas largas fica fixa e encolhe para só os ícones. */
const barra = $('#barra'), telaLarga = matchMedia('(min-width:900px)');
document.body.classList.toggle('barra-curta', !!ler('barraCurta', false));
ACOES.barra = () => {
  if (telaLarga.matches) gravar('barraCurta', document.body.classList.toggle('barra-curta')), desenhar();
  else if (!barra.open) barra.showModal();
};
barra.addEventListener('click', e => { if (barra.open && (e.target === barra || e.target.closest('button'))) barra.close(); });
telaLarga.addEventListener('change', () => barra.close());
let arrasto = null;   // arrastar para a esquerda fecha
barra.addEventListener('touchstart', e => { arrasto = e.touches[0].clientX; }, { passive: true });
barra.addEventListener('touchmove', e => { if (barra.open && arrasto !== null && arrasto - e.touches[0].clientX > 50) { arrasto = null; barra.close(); } }, { passive: true });
desenhar(); pintarAbas();
