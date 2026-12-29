# App Kelly e Isabella

App do casal: agenda, documentos, lista de mercado, finanças, mapa e notificações.

**Para experimentar agora:** abra o `index.html` com dois cliques. Sem configurar nada, ele salva só no próprio aparelho.

## Colocar nos dois celulares

### 1. Criar a nuvem (Supabase)

1. Crie um projeto em <https://supabase.com/dashboard>, só para este app.
2. Em **Authentication > Users > Add user**, crie uma conta para cada uma (e-mail e senha, com *Auto Confirm User* marcado).
3. Em **Authentication > Sign In / Providers**, desligue a opção de novos cadastros (*Allow new users to sign up*).
4. Abra o **SQL Editor**, cole o `nuvem/1-base.sql`, troque os dois e-mails no final e rode. O resultado precisa ser **2**.
5. Copie a URL do projeto e a chave **publishable** (ou *anon*) para o `config.js`.

A chave publishable pode ficar visível no site: quem protege os dados é o login junto com as regras do `nuvem/1-base.sql`.
**Nunca** coloque a chave *secret* ou *service_role* no `config.js`.

6. No SQL Editor, rode o `nuvem/2-avisos-e-mapa.sql` (troque o que estiver marcado com TROQUE).
7. Em **Edge Functions**, crie a função `casal` com o conteúdo de `nuvem/funcao-casal.ts` e, nas configurações dela, desligue *Verify JWT*: a própria função confere o acesso, porque o OwnTracks só envia usuário e senha.

### 2. Publicar

O app precisa de um endereço `https`. Qualquer hospedagem de site estático serve (GitHub Pages, Netlify, Hostinger): basta enviar esta pasta. Não há nada para compilar.

### 3. Instalar no celular

- **iPhone:** abra o endereço no Safari > Compartilhar > **Adicionar à Tela de Início**.
- **Android:** abra no Chrome > menu ⋮ > **Adicionar à tela inicial**.

Abra pelo ícone, entre com a sua conta e escolha quem está usando.

## Bom saber

- O topo do início pode ter uma foto só ou um álbum compartilhado do Google Fotos (rodar o `nuvem/5-album.sql`). O link fica nos dados de vocês, nunca neste repositório. Quem tiver o link do álbum consegue vê-lo.
- O ícone é "K&I". Para usar uma foto, substitua os três PNG da pasta `icones` (mesmos nomes, imagens quadradas) antes de instalar.
- As mudanças chegam ao outro celular em até 15 segundos com o app aberto, ou assim que ele for aberto.
- Sem internet, o app abre e guarda o que você fizer para enviar depois. Um documento abre sem internet se já foi aberto antes naquele aparelho.
- Se as duas editarem o mesmo item ao mesmo tempo, vale a última alteração enviada.
- Quem pegar o celular desbloqueado consegue abrir os documentos: o app não pede senha a cada uso. Mantenha o bloqueio de tela ligado.
- **Mercado:** as categorias são criadas por vocês em *+ Categoria*. A que estiver marcada recebe os próximos itens; para mudar um item, toque nos três pontos dele. Cada item mostra quem colocou.
- **Notificações:** ligue em Ajustes (bolinhas K e I). No iPhone, só com o app instalado na Tela de Início e iOS 16.4 ou mais novo.
- **Localização o tempo todo:** depende do app gratuito OwnTracks, configurado pela aba Mapa. Cada uma liga e desliga a sua. Fica guardada só a última posição, sem histórico.
- O mapa usa imagens do OpenStreetMap, que recebe a região que está na tela, mas não quem vocês são.
- **Cópia de tudo:** em Ajustes. O arquivo não tem senha.
- Apagar é definitivo. Guarde os documentos originais em outro lugar também.

## Chat

- Código em `chat.js`; tabela, permissões e aviso de mensagem em `nuvem/3-chat.sql` (rodar depois do `2-avisos-e-mapa.sql`).
- Fotos, vídeos, áudios e ligações: rodar também o `nuvem/4-midia-e-ligacoes.sql`.
- As mensagens ficam no Supabase, sem criptografia de ponta a ponta. Cada uma só apaga as próprias.
- Um risco: a mensagem chegou à nuvem. Dois riscos: a outra abriu a conversa (rodar o `nuvem/6-leitura.sql`).
- Puxar a mensagem para a direita responde; segurar seleciona (rodar o `nuvem/7-respostas.sql`).
- Limite de 50 MB por arquivo. O plano gratuito guarda 1 GB no total, somando documentos e conversa: apagar uma mensagem apaga também o arquivo.
- **Chamadas:** em `ligacao.js`, por WebRTC. Som e imagem vão direto entre os celulares. Em algumas redes de celular isso é bloqueado; para resolver, é preciso um servidor TURN, informado em `gelo` no `config.js`. O botão de minimizar abre a janela flutuante, quando o celular aceita. Com o app fechado, a chamada chega como notificação, sem toque contínuo.

## OwnTracks não abre pelo link

Desde a versão de novembro de 2026, ele bloqueia configuração por link. Ligue **Allow external configuration** em *Remote Control*, nas configurações do OwnTracks, importe e desligue de novo.

## Segurança

- Conferência do banco: rode o `nuvem/8-seguranca.sql` (esperado: 2 contas liberadas e o resto 0).
- Celular perdido: Ajustes > "Perdi um celular: sair de todos os aparelhos", e troque a senha.
- Trocou de projeto no Supabase? Atualize também o endereço na linha Content-Security-Policy do `index.html`.

## Aulas

- Cada bloco do horário vale o número de aulas dele (2 na maioria). Passou sem marcar, conta como falta.
- Feriados nacionais, recesso e "Não teve" ficam fora da conta. Mínimo: 75% por matéria.

## Finanças e agenda

- Finanças: `gasto`, `entrada`, `meta`, `aporte`, `investimento`, `divisao`, `orcamento-<quem>` e `acerto` são itens comuns, sincronizados como os outros.
- O acerto do mês compara o que cada uma pagou com a parte que cabe a ela.
- Agenda: `tarefa` guarda em `feitos` os dias em que foi feita. Tarefas não geram notificação; compromissos sim.

## Início

- `inicio.js` monta a faixa com o dia das duas, o "Hoje" e os atalhos. Livre em comum = 7h às 23h sem aula nem compromisso com horário.
- A tela de Aulas usa a mesma agenda de `agenda.js`; "Presença" guarda a frequência e a grade fixa.

- Semestre: `folgas` guarda os dias sem aula (feriado da cidade, eventos). Aula registrada muda de cor: verde fui, vermelho faltei, amarelo sem marcar, cinza não teve.
- Horário de aulas: mostra só da primeira à última aula e esconde o fim de semana quando não há aula nele.

- Cores: azul Kelly, vermelho Isabella, roxo casal, verde livre em comum. Presença só muda a cor na aba de cada uma; falta é laranja.
- Na agenda, quando as duas têm horário no dia, Kelly fica à esquerda e Isabella à direita.

- Voltar do celular: cada tela, menu, folha, seleção ou ligação aberta vale um passo no histórico (`niveis()` em `app.js`).
- Avisos de presença e tarefas: `nuvem/9-avisos-do-dia.sql`. A escolha de cada uma fica no item `avisos-kelly` ou `avisos-isabella`.
- Conta e entrada de todo mês: o valor de cada mês sai de `valorMes()`. `apartir` guarda os reajustes, `so` os meses diferentes. Conta encerrada fica com `fixa: true` e `parcelas` = quantos meses durou. A divisão antiga fica em `divisao.antes`.
- Cartão de crédito: é um `boleto` com `cartao: { fecha, vence, limite }`, por isso usa os mesmos lembretes. As compras são `gasto` com `cartao`, `fatura` (mês da primeira) e `vezes` ou `mensal`. O valor da fatura sai de `comprasDaFatura()`.
- Restaurar a cópia: `abrirCopia()` em `extras.js` lê o .zip, compara com o que há no app e só traz de volta o que for escolhido.
- Quando avisar: cada compromisso guarda `lembrar` (minutos antes); quem envia é `nuvem/10-escolher-avisos.sql`, que se roda depois do 9.
- Claro e escuro: `tema.js` põe `data-tema` na página; as cores do escuro ficam no começo do `style.css`. A escolha (Ajustes > Aparência) vale por aparelho.
- Aulas: abas Hoje, Semana, Mês, Faltas e Provas. Prova e trabalho (`provas.js`) são compromissos com o campo `prova`; os avisos deles usam `nuvem/11-provas-e-trabalhos.sql`, que se roda depois do 10.
- Validade dos documentos: `validade.js` guarda `vence` e `lembrar` (dias antes); quem avisa é `nuvem/12-validade-dos-documentos.sql`, que se roda depois do 11.
- Cantinho: `cantinho.js` (tempo juntas, datas especiais, lista de desejos) e `ideias.js` (ideias prontas para sortear). Não precisa de SQL.
- Aulas que não são toda semana (`cada`, `desde`, `datas`) e carga horária (`carga`, 1 aula = 1 hora): o aviso de presença usa `nuvem/13-aulas-que-nao-sao-toda-semana.sql`, que se roda depois do 12.
- `leitor.js` mostra os PDFs dentro do app com o PDF.js 5.4.530 (pasta `pdf/`, licença Apache 2.0). Ao trocar a versão do PDF.js, mude também `LEITOR` no `sw.js`.
- Chat completo (`conversa.js`: reações, editar, apagar para as duas, entregue, digitando, busca, fixar) usa `nuvem/14-chat-completo.sql`, que se roda depois do 13. Sem ele o chat funciona como antes.
- Figurinhas (`figurinhas.js`): vão como anexo `imagem` com `figurinha: true`; o arquivo fica em `chat/fig-<hash>` e é compartilhado entre mensagens, por isso nunca é apagado junto com uma mensagem.
- `avisos.js` refaz o registro das notificações ao abrir o app e tem o teste passo a passo (Ajustes, Notificações). O teste completo usa `nuvem/15-conferir-avisos.sql`, que se roda depois do 14.
- Sem internet: o `sw.js` abre o app pela cópia guardada, sem esperar a rede. **Ao publicar, mude o número do `CACHE`**, senão os celulares não recebem a versão nova. `rede.js` avisa no topo e guarda os documentos no celular.
- Remédios (`remedios.js`): avisos, botão de lembrar e remédio que só a dona vê usam `nuvem/16-remedios.sql`, que se roda depois do 15.
- Caixa do remédio e receita (`caixa.js`): o que resta é calculado pelas doses marcadas depois da contagem; os avisos usam `nuvem/17-caixa-do-remedio.sql`, que se roda depois do 16.
- Botão "Tomei" no aviso: `nuvem/18-botao-tomei.sql`, depois do 17 (se rodar o 16 de novo, rode o 18 em seguida). O aviso leva um código que só marca aquela dose; `sw.js` chama `remedio_tomei` com ele.
- Só a dona marca os próprios remédios: `nuvem/19-cada-uma-marca-o-seu.sql`, depois do 18.
