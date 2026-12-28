-- Notificações: mais tempo para a função responder e um teste que mostra onde o aviso parou. Rode DEPOIS do 14. Pode rodar de novo.
create or replace function privado.mandar(para uuid[], titulo text, corpo text, tag text, aba text) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url := (select valor from privado.segredos where nome = 'funcao') || '/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-casal', (select valor from privado.segredos where nome = 'interno')),
    body := jsonb_build_object('para', para, 'titulo', titulo, 'corpo', corpo, 'tag', tag, 'aba', aba), timeout_milliseconds := 15000)
  where cardinality(para) > 0
$$;
create or replace function privado.avisar(para uuid[], titulo text, corpo text, tag text, aba text) returns void
language sql security definer set search_path = '' as $$ select privado.mandar($1, $2, $3, $4, $5) $$;

create or replace function public.avisos_conferir() returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.exige(); begin return privado.mandar(array[u], 'Kelly e Isabella', 'As notificações estão funcionando.', 'teste', 'inicio'); end $$;
create or replace function public.avisos_resposta(id bigint) returns json language plpgsql security definer set search_path = '' as $$
declare r record; e json; begin
  perform privado.exige(); select h.status_code, h.content::text as c, h.error_msg into r from net._http_response h where h.id = $1; if not found then return null; end if;
  begin e := r.c::json->'enviados'; exception when others then e := null; end;
  return json_build_object('status', r.status_code, 'erro', left(r.error_msg, 120), 'enviados', e);
end $$;

revoke execute on all functions in schema privado from public, anon, authenticated;
revoke execute on function public.avisos_conferir(), public.avisos_resposta(bigint) from public, anon;
grant execute on function public.avisos_conferir(), public.avisos_resposta(bigint) to authenticated;
notify pgrst, 'reload schema';
select coalesce((select string_agg(m.quem || ': ' || n || ' celular(es)', ', ') from (select user_id, count(*) n from privado.inscricoes group by 1) i join public.membros m using (user_id)), 'nenhum celular ligado') as celulares_com_aviso,
  coalesce((select string_agg(x.r, ' | ') from (select coalesce(status_code::text, left(error_msg, 60)) || ' ' || coalesce(left(content::text, 60), '') as r from net._http_response order by id desc limit 5) x), 'nenhum envio recente') as ultimos_envios;
