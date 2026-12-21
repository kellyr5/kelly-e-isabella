-- Chat. Rode DEPOIS do 2-avisos-e-mapa.sql.
create table if not exists public.mensagens (
  id text primary key, autor uuid not null default auth.uid() references public.membros on delete cascade,
  de text not null, texto text not null check (char_length(texto) between 1 and 2000),
  em timestamptz not null default now());
create index if not exists mensagens_em on public.mensagens (em desc);
alter table public.mensagens enable row level security;
revoke all on public.mensagens from anon, authenticated;
grant select, delete, insert (id, texto) on public.mensagens to authenticated;
drop policy if exists le on public.mensagens;
create policy le on public.mensagens for select to authenticated using (public.eh_do_casal());
drop policy if exists escreve on public.mensagens;
create policy escreve on public.mensagens for insert to authenticated with check (public.eh_do_casal() and autor = auth.uid());
drop policy if exists apaga on public.mensagens;
create policy apaga on public.mensagens for delete to authenticated using (public.eh_do_casal() and autor = auth.uid());

-- Quem escreveu e a hora são definidos aqui, não pelo celular
create or replace function privado.assina() returns trigger language plpgsql security definer set search_path = '' as $$
begin new.autor := auth.uid(); new.em := clock_timestamp(); new.de := (select quem from public.membros where user_id = auth.uid()); return new; end $$;
drop trigger if exists mensagem_assina on public.mensagens;
create trigger mensagem_assina before insert on public.mensagens for each row execute function privado.assina();
create or replace function privado.ao_escrever() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform privado.avisar(privado.outra(new.autor), privado.nome(new.autor), left(new.texto, 140), 'chat', 'chat'); return null;
exception when others then raise warning 'chat: %', sqlerrm; return null; end $$;
drop trigger if exists mensagem_aviso on public.mensagens;
create trigger mensagem_aviso after insert on public.mensagens for each row execute function privado.ao_escrever();
revoke execute on function privado.assina(), privado.ao_escrever() from public, anon, authenticated;
notify pgrst, 'reload schema';
