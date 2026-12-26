'use strict';
// Claro ou escuro. Roda antes de a página aparecer, para não piscar. A escolha vale só para este aparelho.
const noite = matchMedia('(prefers-color-scheme:dark)');
const temaEscolhido = () => { try { return JSON.parse(localStorage.getItem('tema')) || 'auto'; } catch { return 'auto'; } };
const porTema = () => { const t = temaEscolhido(); document.documentElement.dataset.tema = t === 'auto' ? (noite.matches ? 'escuro' : 'claro') : t; };
noite.addEventListener('change', porTema); porTema();
