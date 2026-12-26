-- Avisos de presença e de tarefas, e a escolha de cada uma em Ajustes. Rode DEPOIS do 8. Pode rodar de novo.
-- A escolha fica em itens: 'avisos-kelly' e 'avisos-isabella'. Sem escolha, tudo ligado.
create or replace function privado.quer(q text, k text) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select dados->>k from public.itens where id = 'avisos-' || q and not apagado), 'true') <> 'false' $$;
-- Quem não é a dona do compromisso, mas quer saber dele
create or replace function privado.interessadas(q text) returns uuid[] language sql stable security definer set search_path = '' as
$$ select coalesce(array_agg(user_id), '{}') from public.membros where q in ('kelly', 'isabella') and quem <> q and privado.quer(quem, 'outra') $$;

create or replace function privado.ao_adicionar() returns trigger language plpgsql security definer set search_path = '' as $$
declare n text; d jsonb := new.dados; t text; c text; a text; para uuid[] := privado.outra(auth.uid());
begin
  if new.apagado or auth.uid() is null then return null; end if;
  n := privado.nome(auth.uid());
  -- compromisso só de quem marcou: a outra escolhe em Ajustes se quer saber
  if new.tipo = 'evento' and d->>'quem' = lower(n) then para := privado.interessadas(d->>'quem'); end if;
  case new.tipo
    when 'evento' then t := n || ' marcou um compromisso'; a := 'agenda';
      c := (d->>'titulo') || ' · ' || to_char((d->>'data')::date, 'DD/MM') || case when coalesce(d->>'hora', '') <> '' then ' às ' || (d->>'hora') else '' end;
    when 'compra' then t := n || ' adicionou no mercado'; c := d->>'nome'; a := 'mercado';
    when 'boleto' then t := n || ' adicionou uma conta'; c := (d->>'nome') || case when coalesce((d->>'parcelas')::int, 1) > 1 then ' em ' || (d->>'parcelas') || 'x' else '' end || ' · vence ' || to_char((d->>'vence')::date, 'DD/MM'); a := 'financas';
    when 'documento' then t := n || ' guardou um documento'; c := 'Toque para ver'; a := 'documentos';
    else return null;
  end case;
  perform privado.avisar(para, t, c, 'novo-' || new.tipo, a);
  return null;
exception when others then
  raise warning 'aviso: %', sqlerrm; return null;  -- um aviso com problema nunca impede de salvar
end $$;

create or replace function privado.lembretes(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare i record; dia date; l timestamp := agora at time zone 'America/Sao_Paulo'; quando timestamp; ch text; h text; quando_txt text;
begin
  delete from privado.enviados where em < now() - interval '40 days';
  for i in select id, tipo, dados d from public.itens where tipo in ('evento', 'boleto') and not apagado loop
    begin
      foreach dia in array array[l::date, l::date + 1] loop
        quando_txt := case when dia = l::date then 'hoje' else 'amanhã' end;
        if i.tipo = 'evento' and privado.ocorre(i.d, dia) then
          h := coalesce(i.d->>'hora', '');
          ch := i.id || '|' || dia || '|' || h;
          if h <> '' then
            quando := dia + h::time;
            if quando > l and quando <= l + interval '60 minutes' then
              insert into privado.enviados (chave) values (ch) on conflict do nothing;
              if found then perform privado.avisar(privado.destino(i.d->>'quem'), i.d->>'titulo', quando_txt || ' às ' || h, ch, 'agenda');
                perform privado.avisar(privado.interessadas(i.d->>'quem'), initcap(i.d->>'quem') || ': ' || (i.d->>'titulo'), quando_txt || ' às ' || h, ch, 'agenda'); end if;
            end if;
          elsif dia = l::date and l::time between '08:00' and '12:00' then
            insert into privado.enviados (chave) values (ch) on conflict do nothing;
            if found then perform privado.avisar(privado.destino(i.d->>'quem'), i.d->>'titulo', 'É hoje', ch, 'agenda');
                perform privado.avisar(privado.interessadas(i.d->>'quem'), initcap(i.d->>'quem') || ': ' || (i.d->>'titulo'), 'É hoje', ch, 'agenda'); end if;
          end if;
        elsif i.tipo = 'boleto' and l::time between '09:00' and '20:00'
          and (dia = (i.d->>'vence')::date or (privado.vezes((i.d->>'vence')::date, dia, 1) and ((i.d->>'mensal')::boolean
            or dia < (i.d->>'vence')::date + make_interval(months => coalesce((i.d->>'parcelas')::int, 1)) - interval '3 days')))
          and coalesce(i.d->'pagos'->>to_char(dia, 'YYYY-MM'), 'false') in ('false', '') then
          ch := i.id || '|' || dia || '|' || quando_txt;
          insert into privado.enviados (chave) values (ch) on conflict do nothing;
          if found then perform privado.avisar(privado.destino(i.d->>'quem'), 'Conta vence ' || quando_txt, i.d->>'nome', ch, 'financas'); end if;
        end if;
      end loop;
    exception when others then raise warning 'lembrete %: %', i.id, sqlerrm;
    end;
  end loop;
end $$;

-- Feriados nacionais, como no app
create or replace function privado.feriado(dia date) returns boolean language plpgsql immutable set search_path = '' as $$
declare a int := extract(year from dia); g int := a % 19; c int := a / 100; h int; i int; l int; m int;
begin
  if to_char(dia, 'MM-DD') = any (array['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25']) then return true; end if;
  h := (c - c / 4 - (8 * c + 13) / 25 + 19 * g + 15) % 30;
  i := h - (h / 28) * (1 - (29 / (h + 1)) * ((21 - g) / 11));
  l := i - (a + a / 4 + i + 2 - c + c / 4) % 7; m := 3 + (l + 40) / 44;
  return dia = make_date(a, m, l + 28 - 31 * (m / 4)) - 2;   -- Sexta-feira Santa
end $$;

create or replace function privado.avisos_do_dia(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare l timestamp := agora at time zone 'America/Sao_Paulo'; dia date := l::date; m record; s jsonb; i record; nomes text; fim time; ch text; n int;
begin
  for m in select user_id, quem from public.membros where quem is not null loop
    begin -- presença: 10 minutos depois da última aula, nunca antes das 18h
      select dados into s from public.itens where id = 'semestre-' || m.quem and not apagado;
      if s is not null and privado.quer(m.quem, 'presenca') and dia >= (s->>'inicio')::date and dia <= coalesce(nullif(s->>'fim', ''), '9999-12-31')::date
        and not privado.feriado(dia) and not coalesce(s->'folgas', '[]') @> jsonb_build_array(jsonb_build_object('d', dia::text))
        and not (coalesce(s->>'recIni', '') <> '' and dia between (s->>'recIni')::date and (s->>'recFim')::date) then
        select max((a.dados->>'fim')::time), string_agg(distinct a.dados->>'nome', ', ') filter (where not exists (
            select 1 from public.itens p where p.id = 'p-' || a.id || '-' || dia and not p.apagado)) into fim, nomes
          from public.itens a where a.tipo = 'aula' and not a.apagado and a.dados->>'quem' = m.quem and (a.dados->>'dia')::int = extract(dow from dia);
        if nomes is not null and l >= dia + greatest(least(fim, '23:40'::time) + interval '10 minutes', '18:00'::time) then
          ch := 'presenca|' || m.quem || '|' || dia;
          insert into privado.enviados (chave) values (ch) on conflict do nothing;
          if found then perform privado.avisar(array[m.user_id], 'Marque sua presença de hoje', nomes || '. Sem marcar, conta como falta.', ch, 'aulas'); end if;
        end if;
      end if;
    exception when others then raise warning 'presença %: %', m.quem, sqlerrm;
    end;
    begin
      if privado.quer(m.quem, 'tarefas') then
        nomes := null; n := 0;
        for i in select t.id, t.dados d, case when (t.dados->>'data')::date < dia and coalesce(t.dados->>'repete', '') = '' then (t.dados->>'data')::date else dia end quando
          from public.itens t where t.tipo = 'tarefa' and not t.apagado and t.dados->>'quem' in (m.quem, 'casal') and (t.dados->>'data')::date <= dia
            and ((t.dados->>'data')::date = dia or case coalesce(t.dados->>'repete', '') when '' then true when 'diaria' then true
              when 'uteis' then extract(dow from dia) between 1 and 5 when 'semanal' then (dia - (t.dados->>'data')::date) % 7 = 0 else false end)
          order by t.dados->>'hora', t.dados->>'titulo' loop
          continue when coalesce(i.d->'feitos'->>i.quando::text, 'false') = 'true';
          n := n + 1; if n <= 4 then nomes := concat_ws(', ', nomes, i.d->>'titulo'); end if;
          if i.quando = dia and coalesce(i.d->>'hora', '') <> '' and dia + (i.d->>'hora')::time > l and dia + (i.d->>'hora')::time <= l + interval '15 minutes' then
            ch := i.id || '|' || dia || '|' || (i.d->>'hora') || '|' || m.quem;
            insert into privado.enviados (chave) values (ch) on conflict do nothing;
            if found then perform privado.avisar(array[m.user_id], i.d->>'titulo', 'Tarefa às ' || (i.d->>'hora'), ch, 'agenda'); end if;
          end if;
        end loop;
        if n > 0 and l::time between '08:00' and '12:00' then
          ch := 'tarefas|' || m.quem || '|' || dia;
          insert into privado.enviados (chave) values (ch) on conflict do nothing;
          if found then perform privado.avisar(array[m.user_id], case when n = 1 then '1 tarefa para hoje' else n || ' tarefas para hoje' end,
            nomes || case when n > 4 then ' e mais ' || (n - 4) else '' end, ch, 'agenda'); end if;
        end if;
      end if;
    exception when others then raise warning 'tarefas %: %', m.quem, sqlerrm;
    end;
  end loop;
end $$;
revoke execute on all functions in schema privado from public, anon, authenticated;
select cron.schedule('casal-dia', '*/5 * * * *', 'select privado.avisos_do_dia()');
select count(*) as avisos_prontos from cron.job where jobname in ('casal-lembretes', 'casal-dia') and active;
