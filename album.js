'use strict';
/* Fotos de um álbum do Google Fotos no início, em ordem aleatória: uma tira em que cada foto aparece inteira, e a tela cheia ao tocar. */
let album = ler('album', null), buscandoAlbum = null, ultimoToque = 0;   // { link, fotos, em }
const linkAlbum = () => itens.album && !itens.album.apagado ? itens.album.dados.link || '' : '';
const fotoValida = u => /^https:\/\/lh3\.googleusercontent\.com\/pw\/[\w-]+$/.test(u);
const carrossel = { no: null, link: '', ordem: [], i: 0, x: 0 };
function embaralhar(l) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }
function porFotos(n) { // vai pondo aos poucos, conforme desliza
  for (const u of carrossel.ordem.slice(carrossel.i, carrossel.i += n)) {
    const b = document.createElement('button'), f = document.createElement('img'); b.className = 'foto'; b.dataset.acao = 'ver-foto'; b.dataset.n = carrossel.ordem.indexOf(u); b.setAttribute('aria-label', `Ver a foto ${+b.dataset.n + 1} inteira`);
    f.alt = ''; f.referrerPolicy = 'no-referrer'; f.draggable = false; f.onload = () => { b.style.aspectRatio = f.naturalWidth / f.naturalHeight; };   // a largura segue a foto
    f.onerror = () => { b.remove(); if (!carrossel.no.children.length) semFotos(); }; f.src = `${u}=w900`; b.append(f); carrossel.no.append(b);
  }
}
function semFotos() { carrossel.link = ''; carrossel.falhou = Date.now(); if (v.aba === 'inicio') desenhar(); }
function montarCarrossel() {
  const link = linkAlbum(); if (!link || album?.link !== link || !album.fotos?.length || Date.now() - (carrossel.falhou || 0) < 60000) return false;
  if (carrossel.link === link && carrossel.no) return true;
  const no = document.createElement('div'); no.className = 'carrossel'; no.setAttribute('role', 'group'); no.setAttribute('aria-label', 'Fotos de vocês. Deslize para o lado.');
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
const semMovimento = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const inicioSemAlbum = TELAS.inicio;
TELAS.inicio = () => {
  const html = inicioSemAlbum(); if (!montarCarrossel()) return html;
  const fim = html.indexOf('</button>') + 9, para = ler('fotos-paradas', false);   // a capa é o primeiro botão da tela
  return `<div class="capa"><div id="lugar-album"></div>${semMovimento() ? '' : `<button id="passar-fotos" data-acao="passar-fotos" aria-label="${para ? 'Passar as fotos sozinhas' : 'Parar de passar as fotos'}"><span>${ic(para ? 'tocar' : 'pausar')}</span></button>`}</div>${html.slice(fim)}`;
};
const desenharSemAlbum = desenhar;
desenhar = function () {
  desenharSemAlbum(); const l = $('#lugar-album'); if (!l) return;
  const x = carrossel.x; l.replaceWith(carrossel.no); carrossel.no.scrollLeft = x;   // o mesmo carrossel continua de onde estava
};
setInterval(() => { // passa sozinho
  const no = carrossel.no; if (!no?.isConnected || document.hidden || folha.open || Date.now() - ultimoToque < 8000 || ler('fotos-paradas', false) || semMovimento()) return;
  const fim = no.scrollLeft + no.clientWidth >= no.scrollWidth - 4, prox = [...no.children].find(b => b.offsetLeft > no.scrollLeft + 8); no.scrollTo({ left: fim || !prox ? 0 : prox.offsetLeft, behavior: 'smooth' });
}, 5000);
setInterval(() => { if (!document.hidden) buscarAlbum().catch(() => {}); }, 60000);
ACOES.foto = () => abrir('Fotos do início', `<form data-form="album">${campo('Link do álbum do Google Fotos', `<input name="link" type="url" inputmode="url" placeholder="https://photos.app.goo.gl/…" value="${esc(linkAlbum())}">`)}
  <p class="dica">No Google Fotos, abra o álbum, toque em compartilhar e crie um link. Qualquer pessoa com o link vê o álbum. As fotos aparecem em ordem aleatória, e as novas entram sozinhas.</p><p class="erro" role="alert"></p><button class="botao">${linkAlbum() ? 'Salvar e misturar de novo' : 'Usar este álbum'}</button></form>
  <button class="botao leve" data-acao="foto-unica">Usar uma foto só</button>`);
ACOES['passar-fotos'] = () => { gravar('fotos-paradas', !ler('fotos-paradas', false)); ultimoToque = 0; desenhar(); };

/* ---------- tela cheia: a foto inteira, de lado a lado, com os botões embaixo, perto do polegar ---------- */
let vitrine = null;
function verFotos(n) {
  const doAlbum = !!$('.carrossel'), l = doAlbum ? carrossel.ordem : [itens.capa?.dados?.foto].filter(Boolean); if (!l.length) return;
  abrir('<span id="qual-foto" role="status"></span>', `<div class="vitrine" id="vitrine" tabindex="0" role="group" aria-label="Fotos em tela cheia">${l.map(() => '<div></div>').join('')}</div><div class="passa">${l.length > 1 ? `<button class="ico" data-acao="foto-passa" data-n="-1" aria-label="Foto anterior">${ic('antes')}</button><button class="ico" data-acao="foto-passa" data-n="1" aria-label="Próxima foto">${ic('depois')}</button>` : ''}<button class="trocar" data-acao="foto">${ic('galeria')}Trocar</button></div>`);
  const no = $('#vitrine'); vitrine = { no, l, n: -1, doAlbum }; no.addEventListener('scroll', () => porNaVitrine(Math.round(no.scrollLeft / no.clientWidth)), { passive: true });
  no.scrollLeft = n * no.clientWidth; porNaVitrine(n);
}
function porNaVitrine(n) { // só carrega a foto da vez e as vizinhas
  const { no, l, doAlbum } = vitrine; if (n === vitrine.n || !l[n]) return; vitrine.n = n; $('#qual-foto').textContent = l.length > 1 ? `${n + 1} de ${l.length}` : 'Foto de vocês';
  for (const k of [n, n + 1, n - 1]) {
    const d = no.children[k]; if (!d || d.firstChild) continue; const f = document.createElement('img'); f.alt = `Foto ${k + 1}`; f.referrerPolicy = 'no-referrer'; f.draggable = false; f.src = doAlbum ? `${l[k]}=w900` : l[k]; d.append(f);
    if (doAlbum) { const g = new Image(); g.referrerPolicy = 'no-referrer'; g.onload = () => { f.src = g.src; }; g.src = `${l[k]}=w1440-h2160`; }   // primeiro a que já está no celular, depois a nítida
  }
  no.querySelectorAll('img').forEach(f => { const k = [...no.children].indexOf(f.parentElement); if (Math.abs(k - n) > 6) f.remove(); });
}
ACOES['ver-foto'] = b => verFotos(+b.dataset.n);
ACOES['foto-passa'] = b => { const { no, n } = vitrine; no.scrollTo({ left: (n + +b.dataset.n) * no.clientWidth, behavior: semMovimento() ? 'auto' : 'smooth' }); };
document.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n && folha.open && $('#vitrine')) { e.preventDefault(); ACOES['foto-passa']({ dataset: { n } }); } });
folha.addEventListener('close', () => { // a tira continua da foto que estava na tela
  if (!vitrine) return; const b = vitrine.doAlbum && carrossel.no?.querySelector(`[data-n="${vitrine.n}"]`); vitrine = null; ultimoToque = Date.now(); if (b?.isConnected) carrossel.no.scrollLeft = b.offsetLeft;
});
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
