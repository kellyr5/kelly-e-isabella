-- Chat completo: reagir, editar, apagar para as duas, entregue, online e digitando. Rode DEPOIS do 13. Pode rodar de novo.
alter table public.mensagens add column if not exists editada boolean not null default false,
  add column if not exists apagada boolean not null default false,
  add column if not exists reacoes jsonb not null default '{}',
  add column if not exists mexida timestamptz not null default now();
create index if not exists mensagens_mexida on public.mensagens (mexida);
alter table public.mensagens drop constraint if exists mensagens_texto_check;
alter table public.mensagens add constraint mensagens_texto_check check (char_length(texto) <= 2000 and (char_length(texto) > 0 or anexo is not null or apagada));

-- Até onde cada celular recebeu, quando o app esteve aberto e o que a pessoa está fazendo agora
create table if not exists privado.no_chat (user_id uuid primary key references public.membros on delete cascade,
  recebida timestamptz, visto timestamptz, fazendo text, fazendo_ate timestamptz);
alter table privado.no_chat enable row level security;

create or replace function public.chat_vivo(lida timestamptz default null, recebida timestamptz default null, fazendo text default null, aqui boolean default false)
returns json language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); o privado.no_chat; l timestamptz;
begin
  l := public.chat_li($1);
  insert into privado.no_chat as n values (u, least(coalesce($2, $1), now()), case when $4 then now() end, case when $3 in ('texto', 'audio') then $3 end, now() + interval '7 seconds')
    on conflict (user_id) do update set recebida = greatest(n.recebida, excluded.recebida), visto = coalesce(excluded.visto, n.visto), fazendo = excluded.fazendo, fazendo_ate = excluded.fazendo_ate;
  select * into o from privado.no_chat n where n.user_id <> u order by n.visto desc nulls last limit 1;
  return json_build_object('lida', l, 'recebida', o.recebida, 'visto', o.visto, 'online', coalesce(o.visto > now() - interval '20 seconds', false),
    'fazendo', case when o.fazendo_ate > now() then o.fazendo end, 'mexida', (select max(m.mexida) from public.mensagens m));
end $$;

-- Só quem escreveu edita, e até 15 minutos depois
create or replace function public.chat_editar(id text, texto text) returns boolean language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin
  if char_length(btrim($2)) not between 1 and 2000 then raise exception 'texto inválido'; end if;
  update public.mensagens m set texto = btrim($2), editada = true, mexida = clock_timestamp()
    where m.id = $1 and m.autor = u and not m.apagada and m.em > now() - interval '15 minutes';
  if not found then return false; end if;
  update public.mensagens m set resposta = jsonb_set(m.resposta, '{t}', to_jsonb(left(btrim($2), 140))), mexida = clock_timestamp() where m.resposta->>'id' = $1 and m.resposta->>'t' <> left(btrim($2), 140);
  return true;
end $$;

-- Só quem escreveu apaga para as duas. O texto some também de dentro das respostas
create or replace function public.chat_apagar(ids text[]) returns integer language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); feitas text[];
begin
  with a as (update public.mensagens m set texto = '', anexo = null, resposta = null, reacoes = '{}', editada = false, apagada = true, mexida = clock_timestamp()
    where m.id = any($1) and m.autor = u and not m.apagada returning m.id) select coalesce(array_agg(a.id), '{}') into feitas from a;
  update public.mensagens m set resposta = jsonb_set(m.resposta, '{t}', '"Mensagem apagada"'), mexida = clock_timestamp() where m.resposta->>'id' = any(feitas);
  return cardinality(feitas);
end $$;

-- Uma reação por pessoa em cada mensagem. Sem emoji, tira a reação
create or replace function public.chat_reagir(id text, emoji text default null) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); q text := (select b.quem from public.membros b where b.user_id = u); m public.mensagens;
begin
  if char_length($2) > 16 or $2 ~ '[[:alnum:][:space:]<>&"'']' and $2 !~ '^[0-9#*]\uFE0F?\u20E3$' then raise exception 'reação inválida'; end if;
  select * into m from public.mensagens x where x.id = $1 and not x.apagada for update; if not found then return; end if;
  if m.reacoes->>q is not distinct from nullif($2, '') then return; end if;
  update public.mensagens x set reacoes = case when coalesce($2, '') = '' then x.reacoes - q else x.reacoes || jsonb_build_object(q, $2) end, mexida = clock_timestamp() where x.id = $1;
  if coalesce($2, '') <> '' and m.autor <> u then
    begin perform privado.avisar(array[m.autor], privado.nome(u), 'Reagiu com ' || $2 || ' a: ' || coalesce(nullif(left(m.texto, 80), ''), 'um anexo'), 'chat', 'chat');
    exception when others then raise warning 'reação: %', sqlerrm; end;
  end if;
end $$;

-- O aviso no celular diz "Figurinha" em vez de "Foto"
create or replace function privado.ao_escrever() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform privado.avisar(privado.outra(new.autor), privado.nome(new.autor),
    concat_ws(' ', case when new.anexo->>'figurinha' = 'true' then '💟 Figurinha' else case new.anexo->>'tipo' when 'imagem' then '📷 Foto' when 'video' then '🎥 Vídeo' when 'audio' then '🎤 Áudio' when 'arquivo' then '📎 Arquivo' end end, nullif(left(new.texto, 140), '')), 'chat', 'chat');
  return null;
exception when others then raise warning 'chat: %', sqlerrm; return null; end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.chat_vivo(timestamptz, timestamptz, text, boolean), public.chat_editar(text, text), public.chat_apagar(text[]), public.chat_reagir(text, text) from public, anon;
grant execute on function public.chat_vivo(timestamptz, timestamptz, text, boolean), public.chat_editar(text, text), public.chat_apagar(text[]), public.chat_reagir(text, text) to authenticated;
notify pgrst, 'reload schema';
select count(*) = 4 as chat_pronto from pg_proc where pronamespace = 'public'::regnamespace and proname in ('chat_vivo', 'chat_editar', 'chat_apagar', 'chat_reagir');
