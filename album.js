'use strict';
/* Fotos de um álbum do Google Fotos no início, em ordem aleatória. */
let album = ler('album', null), buscandoAlbum = null, ultimoToque = 0;   // { link, fotos, em }
const linkAlbum = () => itens.album && !itens.album.apagado ? itens.album.dados.link || '' : '';
const fotoValida = u => /^https:\/\/lh3\.googleusercontent\.com\/pw\/[\w-]+$/.test(u);
const carrossel = { no: null, link: '', ordem: [], i: 0, x: 0 };
function embaralhar(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
function porFotos(n) { // vai pondo aos poucos, conforme desliza
  for (const u of carrossel.ordem.slice(carrossel.i, carrossel.i += n)) {
    const f = document.createElement('img'); f.alt = 'Foto do álbum de vocês'; f.referrerPolicy = 'no-referrer'; f.draggable = false; f.onerror = () => { f.remove(); if (!carrossel.no.children.length) semFotos(); }; f.src = `${u}=w900`; carrossel.no.append(f);
  }
}
function semFotos() { carrossel.link = ''; carrossel.falhou = Date.now(); if (v.aba === 'inicio') desenhar(); }
function montarCarrossel() {
  const link = linkAlbum(); if (!link || album?.link !== link || !album.fotos?.length || Date.now() - (carrossel.falhou || 0) < 60000) return false;
  if (carrossel.link === link && carrossel.no) return true;
  const no = document.createElement('div'); no.className = 'carrossel'; no.tabIndex = 0; no.setAttribute('aria-label', 'Fotos de vocês. Deslize para o lado.');
  Object.assign(carrossel, { no, link, ordem: embaralhar(album.fotos.filter(fotoValida)), i: 0, x: 0 });
  if (!carrossel.ordem.length) { carrossel.link = ''; return false; }
  no.addEventListener('scroll', () => { if (!no.isConnected) return; carrossel.x = no.scrollLeft; if (no.scrollLeft + no.clientWidth * 3 > no.scrollWidth) porFotos(4); }, { passive: true });
  for (const ev of ['pointerdown', 'touchmove', 'wheel']) no.addEventListener(ev, () => { ultimoToque = Date.now(); }, { passive: true });
  porFotos(4); return true;
}
function buscarAlbum(forcar) {
  const link = linkAlbum(); if (!link || !NUVEM || !sessao) return Promise.resolve();
  if (!forcar && album?.link === link && Date.now() - album.em < 36e5) return Promise.resolve();
  return buscandoAlbum ??= rpc('album', { link }).then(fotos => {
    const nova = album?.link !== link; album = { link, fotos: (fotos || []).filter(fotoValida), em: Date.now() }; gravar('album', album); if (nova && v.aba === 'inicio') desenhar();
  }).finally(() => { buscandoAlbum = null; });
}
const inicioSemAlbum = TELAS.inicio;
TELAS.inicio = () => {
  const html = inicioSemAlbum(); if (!montarCarrossel()) return html;
  const fim = html.indexOf('</button>') + 9;   // a capa é o primeiro botão da tela
  return `<div class="capa"><div id="lugar-album"></div><span class="leg">${html.slice(html.indexOf('<span class="leg">') + 18, fim - 9)}<button class="capa-op" data-acao="foto" aria-label="Fotos do início">${ic('galeria')}</button></div>${html.slice(fim)}`;
};
const desenharSemAlbum = desenhar;
desenhar = function () {
  desenharSemAlbum(); const l = $('#lugar-album'); if (!l) return;
  const x = carrossel.x; l.replaceWith(carrossel.no); carrossel.no.scrollLeft = x;   // o mesmo carrossel continua de onde estava
};
setInterval(() => { // passa sozinho
  const no = carrossel.no; if (!no?.isConnected || document.hidden || folha.open || Date.now() - ultimoToque < 8000 || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const w = no.clientWidth, k = Math.round(no.scrollLeft / w) + 1; no.scrollTo({ left: k < no.children.length ? k * w : 0, behavior: 'smooth' });
}, 5000);
setInterval(() => { if (!document.hidden) buscarAlbum().catch(() => {}); }, 60000);
ACOES.foto = () => abrir('Fotos do início', `<form data-form="album">${campo('Link do álbum do Google Fotos', `<input name="link" type="url" inputmode="url" placeholder="https://photos.app.goo.gl/…" value="${esc(linkAlbum())}">`)}
  <p class="dica">No Google Fotos, abra o álbum, toque em compartilhar e crie um link. Qualquer pessoa com o link vê o álbum. As fotos aparecem em ordem aleatória, e as novas entram sozinhas.</p><p class="erro" role="alert"></p><button class="botao">${linkAlbum() ? 'Salvar e misturar de novo' : 'Usar este álbum'}</button></form>
  <button class="botao leve" data-acao="foto-unica">Usar uma foto só</button>`);
ACOES['foto-unica'] = () => escolher({ accept: 'image/*' }, async ([a]) => { if (linkAlbum()) apagar('album'); await trocarFoto(a); });
ENVIOS.album = async f => {
  const link = f.link.trim(); if (!link) { if (linkAlbum()) apagar('album'); return; }
  if (!/^https:\/\/photos\.app\.goo\.gl\/[A-Za-z0-9]{5,40}$/.test(link)) throw 'Cole o link que começa com https://photos.app.goo.gl/';
  let fotos; try { fotos = await rpc('album', { link }); } catch (e) { throw e.status === 404 ? 'O álbum ainda não foi ligado no banco.' : 'Não consegui ler esse álbum. Confira o link e a internet.'; }
  album = { link, fotos: fotos.filter(fotoValida), em: Date.now() }; gravar('album', album); carrossel.link = ''; carrossel.falhou = 0;
  if (link !== linkAlbum()) salvar('album', { link }, 'album'); else desenhar();
};
if (v.aba === 'inicio') desenhar();
buscarAlbum().catch(() => {});
