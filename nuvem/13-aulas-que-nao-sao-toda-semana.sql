-- Aviso de presença só nos dias em que a aula acontece mesmo (a cada 2, 3 ou 4 semanas, ou em datas marcadas). Rode DEPOIS do 12. Pode rodar de novo.
create or replace function privado.tem_aula(a jsonb, dia date) returns boolean language sql immutable set search_path = '' as $$
  select case coalesce(a->>'cada', '1') when '0' then coalesce(a->'datas', '[]') @> to_jsonb(dia::text)
    when '1' then (a->>'dia')::int = extract(dow from dia)
    else dia >= (a->>'desde')::date and (dia - (a->>'desde')::date) % (7 * (a->>'cada')::int) = 0 end
$$;
do $$ begin
  execute replace(pg_get_functiondef('privado.avisos_do_dia(timestamptz)'::regprocedure),
    '(a.dados->>''dia'')::int = extract(dow from dia)', 'privado.tem_aula(a.dados, dia)');
end $$;
revoke execute on all functions in schema privado from public, anon, authenticated;
select prosrc like '%tem_aula%' as aulas_prontas from pg_proc where oid = 'privado.avisos_do_dia(timestamptz)'::regprocedure;
