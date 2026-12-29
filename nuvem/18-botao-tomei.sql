-- Botão "Tomei" dentro do aviso do remédio. Rode DEPOIS do 17. Pode rodar de novo.
-- Não apaga nem muda nada do que já está guardado.

-- Cada aviso leva um código sorteado que só serve para marcar aquelas doses, uma vez, por 20 horas. Aqui fica só o resumo dele.
create table if not exists privado.tomar (resumo text primary key, user_id uuid not null, dia date not null, hora text not null, ids text[] not null, ate timestamptz not null, usado boolean not null default false);
alter table privado.tomar enable row level security;   -- sem políticas: só as funções daqui chegam nela

create or replace function privado.remedios(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare l timestamp := agora at time zone 'America/Sao_Paulo'; g record; ch text; vez int; t text; cod text;
begin
  delete from privado.tomar where ate < now() - interval '1 day';
  for g in
    select m.user_id, m.quem, x.dia, x.hora, count(*) n, count(*) filter (where x.mostrar) visiveis, string_agg(x.nome, ', ' order by x.nome) filter (where x.mostrar) nomes, array_agg(x.id) ids
    from public.membros m join lateral (
      select i.id, d.dia::date dia, h.hora, coalesce(i.dados->>'mostrar', 'false') = 'true' mostrar, (i.dados->>'nome') || case when coalesce(i.dados->>'dose', '') <> '' then ' (' || (i.dados->>'dose') || ')' else '' end nome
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
        cod := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
        insert into privado.tomar values (encode(sha256(convert_to(cod, 'UTF8')), 'hex'), g.user_id, g.dia, g.hora, g.ids, agora + interval '20 hours');
        perform privado.avisar(array[g.user_id], t, coalesce(g.nomes || case when g.n > g.visiveis then ' e mais ' || (g.n - g.visiveis) else '' end, 'Toque para marcar quando tomar.'), 'remedio-' || g.hora || '~' || g.dia || '~' || cod || '~' || g.n, 'remedios');
      end if;
    exception when others then raise warning 'remédio %: %', g.quem, sqlerrm;
    end;
  end loop;
end $$;

-- O aviso é tocado com o app fechado, sem a conta aberta: quem libera é o código, e ele não deixa ler nada
create or replace function public.remedio_tomei(codigo text) returns boolean language plpgsql security definer set search_path = '' as $$
declare c privado.tomar; i record; k text; em text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS.MS');
begin
  if length(coalesce(codigo, '')) <> 64 then return false; end if;
  select * into c from privado.tomar where resumo = encode(sha256(convert_to(codigo, 'UTF8')), 'hex') and ate > now() for update;
  if not found then return false; end if; if c.usado then return true; end if;
  update privado.tomar set usado = true where resumo = c.resumo; k := c.dia::text || '|' || c.hora;
  for i in select a.id, a.dados from public.itens a join public.membros m on m.user_id = c.user_id and m.quem = a.dados->>'quem' where a.id = any (c.ids) and a.tipo = 'remedio' and not a.apagado loop
    insert into public.itens as x (id, tipo, dados, apagado)
      values ('rm-' || i.id || '-' || to_char(c.dia, 'YYYY-MM'), 'doses', jsonb_build_object('quem', i.dados->>'quem', 'rem', i.id, 'privado', coalesce(i.dados->>'privado', 'false') = 'true', 'feitos', jsonb_build_object(k, em)), false)
      on conflict (id) do update set apagado = false, dados = x.dados || jsonb_build_object('feitos', jsonb_build_object(k, em) || case when not x.apagado and jsonb_typeof(x.dados->'feitos') = 'object' then x.dados->'feitos' else '{}' end);
  end loop;
  return true;
end $$;

revoke all on privado.tomar from public, anon, authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.remedio_tomei(text) from public;
grant execute on function public.remedio_tomei(text) to anon, authenticated;
notify pgrst, 'reload schema';
select has_function_privilege('anon', 'public.remedio_tomei(text)', 'execute') and not has_table_privilege('anon', 'privado.tomar', 'select') as botao_pronto;
