-- Avisos de provas e trabalhos: até 1 semana antes, e trabalho entregue não avisa mais. Rode DEPOIS do 10. Pode rodar de novo.
create or replace function privado.lembretes(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare i record; dia date; l timestamp := agora at time zone 'America/Sao_Paulo'; quando timestamp; ch text; h text; quando_txt text; quais int[]; m int; padrao int; corpo text;
begin
  delete from privado.enviados where em < now() - interval '40 days';
  for i in select id, tipo, dados d from public.itens where tipo in ('evento', 'boleto') and not apagado loop
    begin
      foreach dia in array array[l::date, l::date + 1, l::date + 3, l::date + 7] loop
        quando_txt := case dia - l::date when 0 then 'hoje' when 1 then 'amanhã' else 'dia ' || to_char(dia, 'DD/MM') end;
        if i.tipo = 'evento' and coalesce(i.d->>'feito', '') <> 'true' and privado.ocorre(i.d, dia) then
          h := coalesce(i.d->>'hora', '');
          -- minutos antes, escolhidos no compromisso; sem escolha, 1 hora antes ou no próprio dia
          quais := case when jsonb_typeof(i.d->'lembrar') = 'array' then array(select x::int from jsonb_array_elements_text(i.d->'lembrar') x) when h <> '' then array[60] else array[0] end;
          m := null;
          if h <> '' then -- vale só o aviso mais próximo da hora; os de 1 dia ou mais têm 1 hora de tolerância
            quando := dia + h::time;
            select min(x) into m from unnest(quais) x where x > 0 and l < quando and quando <= l + make_interval(mins => x) and (x < 1440 or quando > l + make_interval(mins => x - 60));
            corpo := quando_txt || ' às ' || h; padrao := 60;
          elsif l::time between '08:00' and '12:00' then
            select x into m from unnest(quais) x where x = (dia - l::date) * 1440 limit 1;
            corpo := case dia - l::date when 0 then 'É hoje' when 1 then 'É amanhã' when 3 then 'É daqui a 3 dias, ' || to_char(dia, 'DD/MM') else 'É daqui a uma semana, ' || to_char(dia, 'DD/MM') end; padrao := 0;
          end if;
          if m is not null then
            ch := i.id || '|' || dia || '|' || h || case when m = padrao then '' else '|' || m end;
            insert into privado.enviados (chave) values (ch) on conflict do nothing;
            if found then perform privado.avisar(privado.destino(i.d->>'quem'), i.d->>'titulo', corpo, ch, 'agenda');
              perform privado.avisar(privado.interessadas(i.d->>'quem'), initcap(i.d->>'quem') || ': ' || (i.d->>'titulo'), corpo, ch, 'agenda'); end if;
          end if;
        elsif i.tipo = 'boleto' and dia <= l::date + 1 and l::time between '09:00' and '20:00'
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

revoke execute on all functions in schema privado from public, anon, authenticated;
select prosrc like '%feito%' as provas_prontas from pg_proc where oid = 'privado.lembretes(timestamptz)'::regprocedure;
