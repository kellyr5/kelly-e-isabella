-- Notificações, localização e lembretes. Rode DEPOIS do 1-base.sql.
-- Tudo o que é interno fica no esquema "privado", que a API do app não enxerga.
-- Troque os e-mails e o endereço da função (procure por TROQUE).

create extension if not exists pg_net;
create extension if not exists pg_cron;
create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

alter table public.membros add column if not exists quem text unique check (quem in ('kelly', 'isabella'));
-- TROQUE: update public.membros m set quem = 'kelly' from auth.users u where u.id = m.user_id and u.email = 'email-da-kelly@exemplo.com';
-- TROQUE: update public.membros m set quem = 'isabella' from auth.users u where u.id = m.user_id and u.email = 'email-da-isabella@exemplo.com';

create table if not exists privado.segredos (nome text primary key, valor text not null);
insert into privado.segredos values ('interno', gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
insert into privado.segredos values ('funcao', 'https://SEU-PROJETO.supabase.co/functions/v1/casal') on conflict do nothing; -- TROQUE

create table if not exists privado.inscricoes (
  endpoint text primary key, user_id uuid not null references public.membros on delete cascade,
  p256dh text not null, auth text not null, criado timestamptz not null default now());
create table if not exists privado.rastreio (
  user_id uuid primary key references public.membros on delete cascade, hash text not null unique);
-- Só a última posição de cada uma. Não existe histórico.
create table if not exists privado.posicoes (
  user_id uuid primary key references public.membros on delete cascade,
  lat float8 not null check (lat between -90 and 90), lon float8 not null check (lon between -180 and 180),
  acc int, bateria int, em timestamptz not null, lugar text);
create table if not exists privado.enviados (chave text primary key, em timestamptz not null default now());

alter table privado.segredos enable row level security;
alter table privado.inscricoes enable row level security;
alter table privado.rastreio enable row level security;
alter table privado.posicoes enable row level security;
alter table privado.enviados enable row level security;

-- Entrega um aviso à função da nuvem, que manda para os celulares
create or replace function privado.avisar(para uuid[], titulo text, corpo text, tag text, aba text) returns void
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select valor from privado.segredos where nome = 'funcao') || '/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-casal', (select valor from privado.segredos where nome = 'interno')),
    body := jsonb_build_object('para', para, 'titulo', titulo, 'corpo', corpo, 'tag', tag, 'aba', aba))
  where cardinality(para) > 0
$$;
create or replace function privado.nome(u uuid) returns text language sql stable security definer set search_path = '' as
$$ select initcap(quem) from public.membros where user_id = u $$;
create or replace function privado.outra(u uuid) returns uuid[] language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(user_id), '{}') from public.membros where user_id <> u $$;
create or replace function privado.destino(q text) returns uuid[] language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(user_id), '{}') from public.membros where q is null or q = 'casal' or quem = q $$;

-- Aviso quando uma adiciona algo
create or replace function privado.ao_adicionar() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text; d jsonb := new.dados; t text; c text; a text;
begin
  if new.apagado or auth.uid() is null then return null; end if;
  n := privado.nome(auth.uid());
  case new.tipo
    when 'evento' then t := n || ' marcou um compromisso'; a := 'agenda';
      c := (d->>'titulo') || ' · ' || to_char((d->>'data')::date, 'DD/MM') || case when coalesce(d->>'hora', '') <> '' then ' às ' || (d->>'hora') else '' end;
    when 'compra' then t := n || ' adicionou no mercado'; c := d->>'nome'; a := 'mercado';
    when 'boleto' then t := n || ' adicionou uma conta'; c := (d->>'nome') || case when coalesce((d->>'parcelas')::int, 1) > 1 then ' em ' || (d->>'parcelas') || 'x' else '' end || ' · vence ' || to_char((d->>'vence')::date, 'DD/MM'); a := 'financas';
    when 'documento' then t := n || ' guardou um documento'; c := 'Toque para ver'; a := 'documentos';
    else return null;
  end case;
  perform privado.avisar(privado.outra(auth.uid()), t, c, 'novo-' || new.tipo, a);
  return null;
exception when others then
  raise warning 'aviso: %', sqlerrm; return null;  -- um aviso com problema nunca impede de salvar
end $$;
drop trigger if exists itens_aviso on public.itens;
create trigger itens_aviso after insert on public.itens for each row execute function privado.ao_adicionar();

-- Chegou / saiu dos lugares cadastrados
create or replace function privado.metros(a1 float8, o1 float8, a2 float8, o2 float8) returns float8 language sql immutable set search_path = '' as
$$ select 12742000 * asin(least(1, sqrt(power(sin(radians(a2 - a1) / 2), 2) + cos(radians(a1)) * cos(radians(a2)) * power(sin(radians(o2 - o1) / 2), 2)))) $$;
create or replace function privado.ao_mover() returns trigger language plpgsql security definer set search_path = '' as $$
declare novo text; velho text; ja boolean := tg_op = 'UPDATE';
begin
  new.em := least(new.em, now());
  if ja and new.em < old.em then return null; end if;      -- posição atrasada que chegou depois
  if ja then new.lugar := old.lugar; end if;
  if coalesce(new.acc, 0) > 300 then return new; end if;   -- imprecisa demais para decidir chegada ou saída
  begin
    -- para sair precisa passar 100 m além do raio: evita avisos repetidos na borda
    select i.id into novo from public.itens i where i.tipo = 'lugar' and not i.apagado
      and privado.metros(new.lat, new.lon, (i.dados->>'lat')::float8, (i.dados->>'lon')::float8) <= (i.dados->>'raio')::float8 + case when ja and i.id = old.lugar then 100 else 0 end
      order by (ja and i.id = old.lugar) desc, privado.metros(new.lat, new.lon, (i.dados->>'lat')::float8, (i.dados->>'lon')::float8) limit 1;
    new.lugar := novo;
    if ja and novo is distinct from old.lugar then
      if novo is not null then
        perform privado.avisar(privado.outra(new.user_id), privado.nome(new.user_id) || ' chegou', (select dados->>'nome' from public.itens where id = novo), 'lugar', 'mapa');
      else
        select dados->>'nome' into velho from public.itens where id = old.lugar and not apagado;
        if velho is not null then perform privado.avisar(privado.outra(new.user_id), privado.nome(new.user_id) || ' saiu', velho, 'lugar', 'mapa'); end if;
      end if;
    end if;
  exception when others then raise warning 'lugar: %', sqlerrm;
  end;
  return new;
end $$;
drop trigger if exists posicao_lugar on privado.posicoes;
create trigger posicao_lugar before insert or update on privado.posicoes for each row execute function privado.ao_mover();

-- Lembretes (horário de Brasília)
create or replace function privado.vezes(base date, dia date, passo int) returns boolean language sql immutable set search_path = '' as $$
  select n >= 0 and n % passo = 0 and (base + make_interval(months => n))::date = dia
  from (select ((extract(year from dia) - extract(year from base)) * 12 + extract(month from dia) - extract(month from base))::int as n) x $$;
create or replace function privado.ocorre(d jsonb, dia date) returns boolean language sql immutable set search_path = '' as $$
  select dia >= (d->>'data')::date and not coalesce(d->'excecoes', '[]') ? dia::text and case d->>'repete'
    when 'semanal' then (dia - (d->>'data')::date) % 7 = 0
    when 'mensal' then privado.vezes((d->>'data')::date, dia, 1)
    when 'anual' then privado.vezes((d->>'data')::date, dia, 12)
    else dia = (d->>'data')::date end $$;
create or replace function privado.lembretes(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare i record; dia date; l timestamp := agora at time zone 'America/Sao_Paulo'; quando timestamp; ch text; h text; quando_txt text;
begin
  delete from privado.enviados where em < now() - interval '40 days';
  for i in select id, tipo, dados d from public.itens where tipo in ('evento', 'boleto') and not apagado loop
    begin
      foreach dia in array array[l::date, l::date + 1] loop
        quando_txt := case when dia = l::date then 'hoje' else 'amanhã' end;
        if i.tipo = 'evento' and privado.ocorre(i.d, dia) then
          h := coalesce(i.d->>'hora', '');
          ch := i.id || '|' || dia || '|' || h;
          if h <> '' then
            quando := dia + h::time;
            if quando > l and quando <= l + interval '60 minutes' then
              insert into privado.enviados (chave) values (ch) on conflict do nothing;
              if found then perform privado.avisar(privado.destino(i.d->>'quem'), i.d->>'titulo', quando_txt || ' às ' || h, ch, 'agenda'); end if;
            end if;
          elsif dia = l::date and l::time between '08:00' and '12:00' then
            insert into privado.enviados (chave) values (ch) on conflict do nothing;
            if found then perform privado.avisar(privado.destino(i.d->>'quem'), i.d->>'titulo', 'É hoje', ch, 'agenda'); end if;
          end if;
        elsif i.tipo = 'boleto' and l::time between '09:00' and '20:00'
          and (dia = (i.d->>'vence')::date or (privado.vezes((i.d->>'vence')::date, dia, 1) and ((i.d->>'mensal')::boolean
            or dia < (i.d->>'vence')::date + make_interval(months => coalesce((i.d->>'parcelas')::int, 1)) - interval '3 days')))
          and coalesce(i.d->'pagos'->>to_char(dia, 'YYYY-MM'), 'false') in ('false', '') then
          ch := i.id || '|' || dia || '|' || quando_txt;
          insert into privado.enviados (chave) values (ch) on conflict do nothing;
          if found then perform privado.avisar(privado.destino(i.d->>'quem'), 'Conta vence ' || quando_txt, i.d->>'nome', ch, 'financas'); end if;
        end if;
      end loop;
    exception when others then raise warning 'lembrete %: %', i.id, sqlerrm;
    end;
  end loop;
end $$;
select cron.schedule('casal-lembretes', '*/5 * * * *', 'select privado.lembretes()');

-- O que o app pode chamar (só as duas, já logadas)
create or replace function privado.exige() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin if not public.eh_do_casal() then raise exception 'sem acesso' using errcode = '42501'; end if; return auth.uid(); end $$;

create or replace function public.avisos_ligar(endpoint text, p256dh text, auth text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin
  if $1 not like 'https://%' then raise exception 'endereço inválido'; end if;
  insert into privado.inscricoes (endpoint, user_id, p256dh, auth) values ($1, u, $2, $3)
    on conflict on constraint inscricoes_pkey do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create or replace function public.avisos_desligar(endpoint text) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); begin delete from privado.inscricoes i where i.endpoint = $1 and i.user_id = u; end $$;
create or replace function public.avisos_teste() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); begin perform privado.avisar(array[u], 'Kelly e Isabella', 'As notificações estão funcionando.', 'teste', 'inicio'); end $$;

create or replace function public.mapa() returns json language plpgsql stable security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin return (select coalesce(json_agg(json_build_object('quem', m.quem, 'eu', m.user_id = u, 'continuo', r.user_id is not null,
    'lat', p.lat, 'lon', p.lon, 'acc', p.acc, 'bateria', p.bateria, 'em', p.em, 'lugar', p.lugar) order by m.quem desc), '[]')
  from public.membros m left join privado.posicoes p using (user_id) left join privado.rastreio r using (user_id)); end $$;
create or replace function public.minha_posicao(lat float8, lon float8, acc int) returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin insert into privado.posicoes as p (user_id, lat, lon, acc, em) values (u, $1, $2, $3, now())
  on conflict (user_id) do update set lat = excluded.lat, lon = excluded.lon, acc = excluded.acc, em = excluded.em; end $$;
-- Gera a senha do OwnTracks; no banco fica só o resumo dela
create or replace function public.rastreio_ligar() returns text language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); s text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin insert into privado.rastreio values (u, encode(sha256(convert_to(s, 'UTF8')), 'hex')) on conflict (user_id) do update set hash = excluded.hash; return s; end $$;
create or replace function public.rastreio_desligar() returns void language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); begin delete from privado.rastreio where user_id = u; delete from privado.posicoes where user_id = u; end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
do $$ declare f text; begin
  foreach f in array array['avisos_ligar(text,text,text)', 'avisos_desligar(text)', 'avisos_teste()', 'mapa()', 'minha_posicao(float8,float8,int)', 'rastreio_ligar()', 'rastreio_desligar()'] loop
    execute 'revoke execute on function public.' || f || ' from public, anon';
    execute 'grant execute on function public.' || f || ' to authenticated';
  end loop; end $$;
