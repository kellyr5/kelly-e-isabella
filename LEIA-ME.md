# App Kelly e Isabella

App do casal: agenda, documentos, lista de mercado e finanças.

**Para experimentar agora:** abra o `index.html` com dois cliques. Sem configurar nada, ele salva só no próprio aparelho.

## Colocar nos dois celulares

### 1. Criar a nuvem (Supabase)

1. Crie um projeto em <https://supabase.com/dashboard>, só para este app.
2. Em **Authentication > Users > Add user**, crie uma conta para cada uma (e-mail e senha, com *Auto Confirm User* marcado).
3. Em **Authentication > Sign In / Providers**, desligue a opção de novos cadastros (*Allow new users to sign up*).
4. Abra o **SQL Editor**, cole o `supabase.sql`, troque os dois e-mails no final e rode. O resultado precisa ser **2**.
5. Copie a URL do projeto e a chave **publishable** (ou *anon*) para o `config.js`.

A chave publishable pode ficar visível no site: quem protege os dados é o login junto com as regras do `supabase.sql`.
**Nunca** coloque a chave *secret* ou *service_role* no `config.js`.

### 2. Publicar

O app precisa de um endereço `https`. Qualquer hospedagem de site estático serve (GitHub Pages, Netlify, Hostinger): basta enviar esta pasta. Não há nada para compilar.

### 3. Instalar no celular

- **iPhone:** abra o endereço no Safari > Compartilhar > **Adicionar à Tela de Início**.
- **Android:** abra no Chrome > menu ⋮ > **Adicionar à tela inicial**.

Abra pelo ícone, entre com a sua conta e escolha quem está usando.

## Bom saber

- A foto do topo muda tocando nela e aparece nos dois celulares.
- O ícone é "K&I". Para usar uma foto, substitua os três PNG da pasta `icones` (mesmos nomes, imagens quadradas) antes de instalar.
- As mudanças chegam ao outro celular em até 15 segundos com o app aberto, ou assim que ele for aberto.
- Sem internet, o app abre e guarda o que você fizer para enviar depois. Um documento abre sem internet se já foi aberto antes naquele aparelho.
- Se as duas editarem o mesmo item ao mesmo tempo, vale a última alteração enviada.
- Quem pegar o celular desbloqueado consegue abrir os documentos: o app não pede senha a cada uso. Mantenha o bloqueio de tela ligado.
- O app não envia notificações.
- Apagar é definitivo. Guarde os documentos originais em outro lugar também.
