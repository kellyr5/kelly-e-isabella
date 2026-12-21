-- Fotos, vídeos, áudios e ligações no chat. Rode DEPOIS do 3-chat.sql.
-- Os arquivos ficam no mesmo espaço privado dos documentos, na pasta chat/.
alter table public.mensagens add column if not exists anexo jsonb;
alter table public.mensagens drop constraint if exists mensagens_texto_check;
alter table public.mensagens add constraint mensagens_texto_check check (char_length(texto) <= 2000 and (char_length(texto) > 0 or anexo is not null));
alter table public.mensagens drop constraint if exists mensagens_anexo_check;
alter table public.mensagens add constraint mensagens_anexo_check check (anexo is null or (jsonb_typeof(anexo) = 'object' and char_length(anexo::text) < 40000
  and coalesce(anexo->>'tipo', '') in ('imagem', 'video', 'audio', 'arquivo') and coalesce(anexo->>'caminho', '') ~ '^chat/[A-Za-z0-9-]+$'));
grant insert (anexo) on public.mensagens to authenticated;

create or replace function privado.ao_escrever() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform privado.avisar(privado.outra(new.autor), privado.nome(new.autor),
    concat_ws(' ', case new.anexo->>'tipo' when 'imagem' then '📷 Foto' when 'video' then '🎥 Vídeo' when 'audio' then '🎤 Áudio' when 'arquivo' then '📎 Arquivo' end, nullif(left(new.texto, 140), '')), 'chat', 'chat');
  return null;
exception when others then raise warning 'chat: %', sqlerrm; return null; end $$;

-- Ligações: a tabela só apresenta um celular ao outro. O som e a imagem vão direto entre eles.
create table if not exists public.chamadas (
  id text primary key, autor uuid not null default auth.uid() references public.membros on delete cascade, de text not null,
  video boolean not null default false, oferta text check (char_length(oferta) < 60000), resposta text check (char_length(resposta) < 60000),
  estado text not null default 'tocando' check (estado in ('tocando', 'atendida', 'recusada', 'perdida', 'fim')), em timestamptz not null default now());
alter table public.chamadas enable row level security;
revoke all on public.chamadas from anon, authenticated;
grant select, insert (id, video, oferta), update (resposta, estado) on public.chamadas to authenticated;
drop policy if exists casal on public.chamadas;
create policy casal on public.chamadas for all to authenticated using (public.eh_do_casal()) with check (public.eh_do_casal());

create or replace function privado.ao_ligar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.autor := auth.uid(); new.em := now(); new.de := (select quem from public.membros where user_id = auth.uid());
    delete from public.chamadas where em < now() - interval '1 day';
  else
    if old.estado in ('recusada', 'perdida', 'fim') then return null; end if;                     -- encerrada não volta
    if new.estado = 'atendida' and old.estado = 'atendida' then new.resposta := old.resposta; end if;
    if new.estado = 'perdida' and old.estado <> 'tocando' then new.estado := 'fim'; end if;
    if new.estado in ('recusada', 'perdida', 'fim') then new.oferta := null; new.resposta := null; end if;  -- não guarda endereços de rede
  end if;
  return new;
end $$;
drop trigger if exists chamada_regra on public.chamadas;
create trigger chamada_regra before insert or update on public.chamadas for each row execute function privado.ao_ligar();
create or replace function privado.avisa_ligacao() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform privado.avisar(privado.outra(new.autor), privado.nome(new.autor) || ' está ligando', case when new.video then '🎥 Chamada de vídeo' else '📞 Chamada de voz' end || ' · toque para atender', 'chamada', 'chat');
  elsif new.estado = 'perdida' and old.estado = 'tocando' then
    perform privado.avisar(privado.outra(new.autor), 'Chamada perdida', privado.nome(new.autor) || ' ligou', 'chamada', 'chat');
  end if;
  return null;
exception when others then raise warning 'chamada: %', sqlerrm; return null; end $$;
drop trigger if exists chamada_aviso on public.chamadas;
create trigger chamada_aviso after insert or update on public.chamadas for each row execute function privado.avisa_ligacao();
create or replace function public.chamada_tocando() returns json language plpgsql stable security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin return (select json_build_object('id', id, 'de', de, 'video', video, 'oferta', oferta) from public.chamadas
  where estado = 'tocando' and autor <> u and em > now() - interval '60 seconds' order by em desc limit 1); end $$;
revoke execute on function privado.ao_ligar(), privado.avisa_ligacao(), privado.ao_escrever() from public, anon, authenticated;
revoke execute on function public.chamada_tocando() from public, anon;
grant execute on function public.chamada_tocando() to authenticated;
notify pgrst, 'reload schema';
