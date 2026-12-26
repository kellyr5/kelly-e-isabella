-- Aviso de documento perto de vencer. Rode DEPOIS do 11. Pode rodar de novo.
-- O nome do documento não vai na notificação, para não aparecer na tela bloqueada.
create or replace function privado.validades(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare i record; l timestamp := agora at time zone 'America/Sao_Paulo'; n int; ch text;
begin
  if l::time not between '09:00' and '20:00' then return; end if;
  for i in select id, dados d from public.itens where tipo = 'documento' and not apagado and coalesce(dados->>'vence', '') <> '' loop
    begin
      n := (i.d->>'vence')::date - l::date;
      if i.d->'lembrar' @> to_jsonb(n) then
        ch := i.id || '|' || (i.d->>'vence') || '|' || n;
        insert into privado.enviados (chave) values (ch) on conflict do nothing;
        if found then perform privado.avisar(privado.destino(i.d->>'quem'), case n when 0 then 'Um documento vence hoje' else 'Documento perto de vencer' end,
          case n when 0 then '' else 'Vence em ' || n || ' dias, ' || to_char((i.d->>'vence')::date, 'DD/MM/YYYY') || '. ' end || 'Toque para ver qual.', ch, 'documentos'); end if;
      end if;
    exception when others then raise warning 'validade %: %', i.id, sqlerrm;
    end;
  end loop;
end $$;
revoke execute on all functions in schema privado from public, anon, authenticated;
select cron.schedule('casal-validade', '*/15 * * * *', 'select privado.validades()');
select count(*) as avisos_prontos from cron.job where jobname in ('casal-lembretes', 'casal-dia', 'casal-validade') and active;
