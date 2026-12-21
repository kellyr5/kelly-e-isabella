-- Confirmação de leitura do chat. Rode DEPOIS do 3-chat.sql. Guarda só até que hora cada uma leu.
create table if not exists privado.leituras (user_id uuid primary key references public.membros on delete cascade, ate timestamptz not null);
alter table privado.leituras enable row level security;
-- Com um horário, marca que li até ali. Sempre devolve até onde a outra leu.
create or replace function public.chat_li(ate timestamptz default null) returns timestamptz language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige();
begin
  if $1 is not null then
    insert into privado.leituras as l values (u, least($1, now())) on conflict (user_id) do update set ate = greatest(l.ate, excluded.ate);
  end if;
  return (select max(l.ate) from privado.leituras l where l.user_id <> u);
end $$;
revoke execute on function public.chat_li(timestamptz) from public, anon;
grant execute on function public.chat_li(timestamptz) to authenticated;
notify pgrst, 'reload schema';
