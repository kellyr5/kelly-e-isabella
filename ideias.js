'use strict';
/* Ideias prontas, para quando não tiver ideia. O sorteio funciona sem internet; o Google só abre se tocar no botão. */
const IDEIAS = {
  lugar: ['Monte Verde, em Minas', 'Tiradentes, em Minas', 'Ouro Preto, em Minas', 'Parque do Ibitipoca, em Minas', 'Capitólio, em Minas', 'Inhotim, em Minas', 'Passeio de balão em São Lourenço', 'Campos do Jordão', 'Santo Antônio do Pinhal', 'Paraty', 'Ilhabela', 'Petrópolis', 'Gramado', 'Chapada dos Veadeiros', 'Lençóis Maranhenses', 'Jericoacoara', 'Passeio de trem Maria Fumaça', 'Uma cachoeira que vocês não conhecem', 'Um chalé com lareira', 'Um museu perto de vocês', 'Um mirante para ver o pôr do sol', 'Um jardim botânico'],
  filme: ['Retrato de uma Jovem em Chamas', 'Você Nem Imagina', 'Alguém Avisa?', 'Imagine Eu e Você', 'Carol', 'Rafiki', 'Flores Raras', 'Feel Good', 'Dickinson', 'Gentleman Jack', 'Manhãs de Setembro', 'Sense8', 'Heartstopper', 'A Maldição da Mansão Bly', 'Questão de Tempo', 'Antes do Amanhecer', 'O Fabuloso Destino de Amélie Poulain', 'O Castelo Animado', 'La La Land', 'Como Se Fosse a Primeira Vez', 'Orgulho e Preconceito', 'O Auto da Compadecida'],
  comer: ['Risoto de palmito', 'Fettuccine à carbonara', 'Massa fresca feita em casa', 'Pizza com a massa de vocês', 'Fondue de queijo', 'Fondue de chocolate', 'Noite japonesa com temaki', 'Noite mexicana com tacos', 'Hambúrguer artesanal', 'Nhoque de batata', 'Bife Wellington', 'Peras ao vinho', 'Petit gâteau', 'Tábua de queijos e frios', 'Pão de queijo do zero', 'Cookies para comer com filme', 'Panquecas no café da manhã', 'Brigadeiro de sabores diferentes', 'Rodízio de comida que nunca provaram', 'Uma cafeteria nova'],
  fazer: ['Piquenique no parque', 'Ver o nascer do sol', 'Noite de jogos de tabuleiro', 'Pintar um quadro juntas', 'Ensaio de fotos uma da outra', 'Painel de sonhos do casal', 'Caça ao tesouro pela casa', 'Competição de sobremesas', 'Spa em casa, com velas e massagem', 'Montar a playlist do casal', 'Escrever cartas para abrir daqui a um ano', 'Fazer uma aula de dança', 'Karaokê', 'Boliche', 'Acampar, nem que seja na sala', 'Ver as estrelas', 'Trilha leve', 'Andar de bicicleta', 'Montar um quebra-cabeça grande', 'Fazer cerâmica', 'Plantar alguma coisa juntas', 'Montar um álbum de fotos impresso', 'Voluntariado em um abrigo de animais', 'Um dia inteiro sem celular', 'Ler o mesmo livro', 'Geocaching'],
};
const BUSCAS = { lugar: n => `${n} o que fazer em casal`, filme: n => `${n} onde assistir`, comer: n => `${n} receita`, fazer: n => `${n} ideias para casal` };
const noGoogle = (nome, tipo) => `<a class="botao leve" target="_blank" rel="noopener noreferrer" href="https://www.google.com/search?q=${encodeURIComponent((BUSCAS[tipo] || BUSCAS.fazer)(nome))}">Pesquisar no Google</a>`;
let jaSaiu = [];   // não repete até acabar
function sortearIdeia(tipo) {
  const temos = lista('desejo').map(i => semAcento(i.dados.nome)), todas = (IDEIAS[tipo] ? [tipo] : Object.keys(IDEIAS)).flatMap(k => IDEIAS[k].map(nome => ({ nome, k }))).filter(x => !temos.includes(semAcento(x.nome)));
  let l = todas.filter(x => !jaSaiu.includes(x.nome)); if (!l.length) { jaSaiu = jaSaiu.slice(-1); l = todas.filter(x => !jaSaiu.includes(x.nome)); }
  if (!l.length) return avisar('Todas as ideias daqui já estão na lista de vocês.');
  const grupos = [...new Set(l.map(x => x.k))], g = grupos[Math.floor(Math.random() * grupos.length)], deste = l.filter(x => x.k === g), x = deste[Math.floor(Math.random() * deste.length)];
  jaSaiu.push(x.nome);
  abrir('Que tal…', `<p class="dica">${DESEJOS[x.k][0]}</p><p class="sorteio">${esc(x.nome)}</p><button class="botao" data-acao="ideia-guardar" data-nome="${esc(x.nome)}" data-k="${x.k}">Colocar na nossa lista</button>${noGoogle(x.nome, x.k)}<button class="botao leve" data-acao="ideia">Outra ideia</button>`);
}
Object.assign(ACOES, {
  ideia: () => sortearIdeia(v.desejo),
  'ideia-guardar': b => { salvar('desejo', { nome: b.dataset.nome, lista: b.dataset.k, obs: '', por: eu, criado: Date.now(), feito: null }); folha.close(); avisar('Está na lista de desejos.'); },
});
