-- Fotos de um álbum compartilhado do Google Fotos. Rode DEPOIS do 2-avisos-e-mapa.sql.
-- O navegador não consegue ler a página do álbum; o banco lê e guarda só os endereços das fotos.
create extension if not exists http with schema extensions;
create table if not exists privado.album (link text primary key, fotos jsonb not null, em timestamptz not null default now());
alter table privado.album enable row level security;

create or replace function privado.album_ler(link text) returns int language plpgsql security definer set search_path = '' as $$
declare r extensions.http_response; f text[]; novas text[]; chave text[]; token text; ini timestamptz := clock_timestamp();
begin
  if link !~ '^https://photos\.app\.goo\.gl/[A-Za-z0-9]{5,40}$' then raise exception 'link inválido' using errcode = '22023'; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '5000');
  r := extensions.http(('GET', link, array[extensions.http_header('User-Agent', 'Mozilla/5.0')], null, null)::extensions.http_request);
  if r.status <> 200 then raise exception 'álbum respondeu %', r.status; end if;
  chave := regexp_match(r.content, 'photos\.google\.com/share/([A-Za-z0-9_-]+)\?key=([A-Za-z0-9_-]+)');
  loop -- a página traz as 300 primeiras; o resto vem em pedidos seguintes
    select array_agg(distinct m[1]) into novas from regexp_matches(r.content, '\[\\?"(https://lh3\.googleusercontent\.com/pw/[A-Za-z0-9_-]+)\\?",[0-9]+,[0-9]+', 'g') m;
    f := f || novas;
    token := (regexp_match(r.content, '\],\\?"([A-Za-z0-9_=+/-]{40,})\\?",\[\\?"' || chave[1]))[1];
    exit when novas is null or token is null or cardinality(f) > 3000 or clock_timestamp() - ini > interval '4 seconds';
    begin
      r := extensions.http(('POST', 'https://photos.google.com/_/PhotosUi/data/batchexecute', array[extensions.http_header('User-Agent', 'Mozilla/5.0')], 'application/x-www-form-urlencoded',
        'f.req=' || extensions.urlencode(jsonb_build_array(jsonb_build_array(jsonb_build_array('snAcKc', jsonb_build_array(chave[1], token, null, chave[2])::text, null, 'generic')))::text::varchar))::extensions.http_request);
      exit when r.status <> 200;
    exception when others then raise warning 'álbum: %', sqlerrm; exit;   -- fica com as que já vieram
    end;
  end loop;
  select array_agg(distinct x) into f from unnest(f) x;
  if f is null then raise exception 'nenhuma foto no álbum'; end if;
  insert into privado.album as a values (link, to_jsonb(f), now()) on conflict on constraint album_pkey do update set fotos = excluded.fotos, em = excluded.em;
  delete from privado.album a where a.em < now() - interval '60 days';
  return cardinality(f);
end $$;
create or replace function public.album(link text) returns json language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); a privado.album;
begin
  select * into a from privado.album x where x.link = $1;
  if a.link is null or a.em < now() - interval '1 hour' then
    begin perform privado.album_ler($1); select * into a from privado.album x where x.link = $1;
    exception when others then if a.link is null then raise; end if; end;   -- sem resposta do Google: usa a última lista
  end if;
  return a.fotos;
end $$;
revoke execute on function privado.album_ler(text) from public, anon, authenticated;
revoke execute on function public.album(text) from public, anon;
grant execute on function public.album(text) to authenticated;
notify pgrst, 'reload schema';
