-- Reforço de segurança. Pode rodar de novo quando quiser: o resultado é uma conferência.
revoke execute on function public.eh_do_casal(), public.marca_hora() from public, anon;
grant execute on function public.eh_do_casal() to authenticated;
revoke all on public.itens, public.membros from anon;
-- Esperado: contas_liberadas 2 e o resto 0. contas_a_mais = cadastros de fora (não enxergam nada; apague em Authentication > Users).
select (select count(*) from public.membros) as contas_liberadas,
  (select count(*) from auth.users u where not exists (select 1 from public.membros m where m.user_id = u.id)) as contas_a_mais,
  (select count(*) from pg_class where relnamespace in ('public'::regnamespace, 'privado'::regnamespace) and relkind in ('r', 'p') and not relrowsecurity) as tabelas_sem_protecao,
  (select count(*) from storage.buckets where public) as pastas_publicas,
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')) as funcoes_abertas;
