-- Remédios: só a dona cadastra e marca os seus. A outra vê (o que não for "só eu vejo") e pode lembrar. Rode DEPOIS do 18. Pode rodar de novo.
-- Não apaga nem muda nada do que já está guardado.
create or replace function privado.so_a_dona() returns trigger language plpgsql security definer set search_path = '' as $$
declare q text;
begin
  if auth.uid() is null then return new; end if;   -- o próprio banco e o botão "Tomei", que confere o código
  if new.tipo not in ('remedio', 'doses') and (tg_op = 'INSERT' or old.tipo not in ('remedio', 'doses')) then return new; end if;
  select quem into q from public.membros where user_id = auth.uid(); if q is null then return new; end if;
  if new.tipo in ('remedio', 'doses') and new.dados->>'quem' is distinct from q then return null; end if;   -- pula só esta linha; o resto do envio segue
  if tg_op = 'UPDATE' and old.tipo in ('remedio', 'doses') and old.dados->>'quem' is distinct from q then return null; end if;
  return new;
end $$;
drop trigger if exists itens_so_a_dona on public.itens;
create trigger itens_so_a_dona before insert or update on public.itens for each row execute function privado.so_a_dona();
revoke execute on all functions in schema privado from public, anon, authenticated;
select exists (select 1 from pg_trigger where tgname = 'itens_so_a_dona' and tgenabled = 'O') as so_a_dona_marca;
