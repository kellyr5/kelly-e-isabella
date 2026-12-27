// Leitor de PDF: o Chrome do Android não mostra PDF dentro da página, então cada página é desenhada aqui mesmo no celular (PDF.js 5.4.530, pasta pdf/).
const ZOOMS = [1, 1.5, 2, 3, 4], PIXELS = 8e6;   // limite de pontos por página, para não faltar memória no celular
const noPdf = c => new URL('pdf/' + c, document.baseURI).href;
let pdfAberto = null;
const fecharPdf = () => { pdfAberto?.olho?.disconnect(); pdfAberto?.tarefa.destroy(); pdfAberto = null; };
folha.addEventListener('close', () => { if (!folha.open) fecharPdf(); });
const visorPdf = nome => `<div class="visor pdf" id="visor-pdf" tabindex="0" role="group" aria-label="${esc(nome)}"><p class="vazio">Abrindo…</p></div>
  <div class="pdf-barra" id="pdf-barra" hidden><small id="pdf-paginas" aria-live="polite"></small><button class="ico" data-acao="pdf-zoom" data-n="-1" aria-label="Diminuir">${ic('menos')}</button><button class="ico" data-acao="pdf-zoom" data-n="1" aria-label="Aumentar">${ic('mais')}</button></div>`;
async function mostrarPdf(blob) {
  fecharPdf(); const visor = $('#visor-pdf', folha); let eu_ = null;
  try {
    const lib = await import(noPdf('pdf.js')); lib.GlobalWorkerOptions.workerSrc = noPdf('pdf.worker.js');
    const data = new Uint8Array(await blob.arrayBuffer()); if (!visor.isConnected) return;
    const tarefa = lib.getDocument({ data, isEvalSupported: false, useWasm: false, wasmUrl: noPdf('imagens/'), standardFontDataUrl: noPdf('fontes/') });
    eu_ = pdfAberto = { tarefa, visor, z: 0 };
    const doc = await tarefa.promise, primeira = (await doc.getPage(1)).getViewport({ scale: 1 }); if (pdfAberto !== eu_ || !visor.isConnected) return;
    visor.innerHTML = Array.from({ length: doc.numPages }, (_, i) => `<div class="pagina" data-n="${i + 1}" role="img" aria-label="Página ${i + 1} de ${doc.numPages}" style="aspect-ratio:${primeira.width}/${primeira.height}"></div>`).join('');
    eu_.doc = doc; $('#pdf-barra', folha).hidden = false; medirPdf();
    // só desenha as páginas perto da tela, e solta as que ficaram longe
    eu_.olho = new IntersectionObserver(l => l.forEach(e => { e.target.perto = e.isIntersecting; if (e.isIntersecting) desenharPagina(eu_, e.target); else e.target.replaceChildren(); }), { root: visor, rootMargin: '600px' });
    visor.querySelectorAll('.pagina').forEach(p => eu_.olho.observe(p));
    visor.addEventListener('scroll', contarPagina, { passive: true }); contarPagina();
  } catch (e) {
    if (!visor.isConnected || eu_ && pdfAberto !== eu_) return;
    console.warn(e);
    visor.innerHTML = `<p class="vazio">${e.name === 'PasswordException' ? 'Este PDF tem senha e não abre aqui. Toque em Salvar no celular para abrir em outro aplicativo.' : e.name === 'InvalidPDFException' ? 'Este arquivo está danificado ou não é um PDF. Anexe o documento de novo.' : 'Não foi possível mostrar o PDF. Verifique a internet e tente de novo, ou toque em Salvar no celular.'}</p>`;
  }
}
async function desenharPagina(p, no) {
  const vez = no.vez = (no.vez || 0) + 1, vale = () => pdfAberto === p && no.isConnected && no.vez === vez && no.perto;
  try {
    const pag = await p.doc.getPage(+no.dataset.n); if (!vale()) return;
    const um = pag.getViewport({ scale: 1 }); no.style.aspectRatio = `${um.width}/${um.height}`;
    const escala = Math.min(no.clientWidth / um.width * Math.min(devicePixelRatio || 1, 3), Math.sqrt(PIXELS / (um.width * um.height))), vp = pag.getViewport({ scale: escala });
    const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await pag.render({ canvas: c, viewport: vp }).promise; if (vale()) no.replaceChildren(c);
  } catch (e) { if (vale()) { console.warn(e); no.innerHTML = '<p class="vazio">Não foi possível mostrar esta página.</p>'; } }
}
function medirPdf() { const { visor, z } = pdfAberto; visor.style.setProperty('--z', ZOOMS[z]); $('[data-n="-1"]', $('#pdf-barra', folha)).disabled = !z; $('[data-n="1"]', $('#pdf-barra', folha)).disabled = z === ZOOMS.length - 1; }
function contarPagina() {
  const p = pdfAberto; if (!p?.doc) return; const meio = p.visor.getBoundingClientRect().top + p.visor.clientHeight / 2;
  const n = [...p.visor.querySelectorAll('.pagina')].filter(x => x.getBoundingClientRect().top <= meio).length || 1, t = `Página ${n} de ${p.doc.numPages}`, r = $('#pdf-paginas', folha); if (r.textContent !== t) r.textContent = t;
}
ACOES['pdf-zoom'] = b => {
  const p = pdfAberto; if (!p?.doc) return; const nova = Math.max(0, Math.min(ZOOMS.length - 1, p.z + +b.dataset.n)); if (nova === p.z) return;
  const o = p.visor, x = (o.scrollLeft + o.clientWidth / 2) / o.scrollWidth, y = (o.scrollTop + o.clientHeight / 2) / o.scrollHeight; p.z = nova; medirPdf();
  o.scrollLeft = x * o.scrollWidth - o.clientWidth / 2; o.scrollTop = y * o.scrollHeight - o.clientHeight / 2;   // continua no mesmo ponto
  o.querySelectorAll('.pagina').forEach(no => { if (no.perto) desenharPagina(p, no); });
};
