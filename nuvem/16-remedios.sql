-- Remédios: aviso na hora, mais um depois de 30 minutos se não marcar, e o botão de lembrar a outra. Rode DEPOIS do 15. Pode rodar de novo.
-- Não apaga nem muda nada do que já está guardado.

-- Remédio marcado como "só eu vejo" não sai do banco para a outra conta
create or replace function public.meu_quem() returns text language sql stable security definer set search_path = '' as
$$ select quem from public.membros where user_id = auth.uid() $$;
drop policy if exists remedio_privado on public.itens;
create policy remedio_privado on public.itens as restrictive for all to authenticated
  using (tipo not in ('remedio', 'doses') or coalesce(dados->>'privado', 'false') <> 'true' or dados->>'quem' = (select public.meu_quem()))
  with check (tipo not in ('remedio', 'doses') or coalesce(dados->>'privado', 'false') <> 'true' or dados->>'quem' = (select public.meu_quem()));

create or replace function privado.remedios(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare l timestamp := agora at time zone 'America/Sao_Paulo'; g record; ch text; vez int; t text;
begin
  for g in
    select m.user_id, m.quem, x.dia, x.hora, count(*) n, count(*) filter (where x.mostrar) visiveis, string_agg(x.nome, ', ' order by x.nome) filter (where x.mostrar) nomes
    from public.membros m join lateral (
      select d.dia::date dia, h.hora, coalesce(i.dados->>'mostrar', 'false') = 'true' mostrar, (i.dados->>'nome') || case when coalesce(i.dados->>'dose', '') <> '' then ' (' || (i.dados->>'dose') || ')' else '' end nome
      from public.itens i
      cross join lateral (values (l::date), (l::date - 1)) d(dia)
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(i.dados->'horas') = 'array' then i.dados->'horas' else '[]' end) h(hora)
      where i.tipo = 'remedio' and not i.apagado and i.dados->>'quem' = m.quem and h.hora ~ '^([01]\d|2[0-3]):[0-5]\d$'
        and d.dia::text >= i.dados->>'inicio' and (coalesce(i.dados->>'fim', '') = '' or d.dia::text <= i.dados->>'fim')
        and (coalesce(jsonb_array_length(case when jsonb_typeof(i.dados->'dias') = 'array' then i.dados->'dias' end), 0) = 0 or i.dados->'dias' @> to_jsonb(extract(dow from d.dia)::int))
        and not exists (select 1 from public.itens f where f.id = 'rm-' || i.id || '-' || to_char(d.dia, 'YYYY-MM') and not f.apagado and coalesce(f.dados->'feitos'->>(d.dia::text || '|' || h.hora), '') <> '')
    ) x on true
    where m.quem is not null and privado.quer(m.quem, 'remedios')
    group by 1, 2, 3, 4
  loop
    begin
      vez := case when l >= g.dia + g.hora::time and l < g.dia + g.hora::time + interval '25 minutes' then 1
        when l >= g.dia + g.hora::time + interval '30 minutes' and l < g.dia + g.hora::time + interval '55 minutes' then 2 end;
      continue when vez is null;
      ch := 'remedio|' || g.quem || '|' || g.dia || '|' || g.hora || '|' || vez;
      insert into privado.enviados (chave) values (ch) on conflict do nothing;
      if found then
        t := case when vez = 2 then 'Você ainda não marcou o das ' || g.hora when g.n = 1 then 'Hora do seu remédio' else 'Hora dos seus ' || g.n || ' remédios' end;
        perform privado.avisar(array[g.user_id], t, coalesce(g.nomes || case when g.n > g.visiveis then ' e mais ' || (g.n - g.visiveis) else '' end, 'Toque para marcar quando tomar.'), 'remedio-' || g.hora, 'remedios');
      end if;
    exception when others then raise warning 'remédio %: %', g.quem, sqlerrm;
    end;
  end loop;
end $$;

-- O botão "Lembrar": no máximo um a cada 5 minutos
create or replace function public.remedio_lembrar() returns json language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); para uuid[] := privado.outra(u); ch text := 'lembrar-remedio|' || u; falta int;
begin
  if not exists (select 1 from privado.inscricoes where user_id = any (para)) then return json_build_object('sem', true); end if;
  insert into privado.enviados as e (chave, em) values (ch, now()) on conflict (chave) do update set em = now() where e.em <= now() - interval '5 minutes';
  if not found then select greatest(1, ceil(extract(epoch from em + interval '5 minutes' - now())))::int into falta from privado.enviados where chave = ch; return json_build_object('espere', falta); end if;
  perform privado.avisar(para, privado.nome(u) || ' está te lembrando', 'Hora de tomar o remédio.', 'remedio-lembrar', 'remedios');
  return json_build_object('enviado', true);
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.remedio_lembrar(), public.meu_quem() from public, anon;
grant execute on function public.remedio_lembrar(), public.meu_quem() to authenticated;
select cron.schedule('casal-remedios', '*/5 * * * *', 'select privado.remedios()');
notify pgrst, 'reload schema';
select exists (select 1 from cron.job where jobname = 'casal-remedios' and active) and exists (select 1 from pg_policies where tablename = 'itens' and policyname = 'remedio_privado') as remedios_prontos;
