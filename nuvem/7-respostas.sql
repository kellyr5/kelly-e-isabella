-- Responder mensagens no chat. Rode DEPOIS do 4-midia-e-ligacoes.sql.
-- resposta = { id, de, t }: a mensagem respondida, quem escreveu e um trechinho dela.
alter table public.mensagens add column if not exists resposta jsonb;
alter table public.mensagens drop constraint if exists mensagens_resposta_check;
alter table public.mensagens add constraint mensagens_resposta_check check (resposta is null or (jsonb_typeof(resposta) = 'object'
  and char_length(resposta::text) < 2000 and coalesce(resposta->>'id', '') <> '' and coalesce(resposta->>'de', '') in ('kelly', 'isabella')));
grant insert (resposta) on public.mensagens to authenticated;
notify pgrst, 'reload schema';
