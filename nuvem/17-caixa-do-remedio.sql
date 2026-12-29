-- Caixa do remédio: avisa quando está na hora de comprar, na véspera de acabar e quando convém marcar o médico. Rode DEPOIS do 16. Pode rodar de novo.
-- Não apaga nem muda nada do que já está guardado. As datas são calculadas pelo app.
create or replace function privado.caixas(agora timestamptz default now()) returns void language plpgsql security definer set search_path = '' as $$
declare l timestamp := agora at time zone 'America/Sao_Paulo'; h text := l::date::text; i record; ch text; t text; c text; tipo_aviso text;
begin
  if l::time not between '09:00' and '20:00' then return; end if;
  for i in select a.id, a.dados d, m.user_id from public.itens a join public.membros m on m.quem = a.dados->>'quem'
    where a.tipo = 'remedio' and not a.apagado and jsonb_typeof(a.dados->'caixa') = 'object' and jsonb_typeof(a.dados->'datas') = 'object'
      and (coalesce(a.dados->>'fim', '') = '' or a.dados->>'fim' >= h) and privado.quer(m.quem, 'remedios') loop
    begin
      foreach tipo_aviso in array array['acaba', 'compra', 'medico'] loop
        c := i.d->'datas'->>tipo_aviso; continue when coalesce(c, '') !~ '^\d{4}-\d\d-\d\d$';
        if tipo_aviso = 'acaba' then continue when c > (l::date + 1)::text; t := 'Seu remédio está acabando'; ch := i.d->'caixa'->>'lote';
        elsif tipo_aviso = 'compra' then continue when c > h or coalesce(nullif(i.d->'datas'->>'acaba', ''), '9999') <= (l::date + 1)::text; t := 'Está na hora de comprar remédio'; ch := i.d->'caixa'->>'lote';
        else continue when c > h or jsonb_typeof(i.d->'receita') is distinct from 'object' or coalesce(i.d->'receita'->>'marcado', '') <> ''; t := 'Hora de marcar o médico'; ch := i.d->'receita'->>'lote'; end if;
        ch := 'caixa|' || i.id || '|' || tipo_aviso || '|' || coalesce(ch, '');
        insert into privado.enviados (chave) values (ch) on conflict do nothing;
        if found then
          perform privado.avisar(array[i.user_id], t, case when tipo_aviso = 'medico' then 'Para renovar a receita antes de ficar sem' else 'Toque para ver qual' end
            || case when coalesce(i.d->>'mostrar', 'false') = 'true' then ': ' || (i.d->>'nome') else '' end || '.', 'caixa-' || i.id, 'remedios');
        end if;
      end loop;
    exception when others then raise warning 'caixa %: %', i.id, sqlerrm;
    end;
  end loop;
end $$;
revoke execute on all functions in schema privado from public, anon, authenticated;
select cron.schedule('casal-caixas', '*/30 * * * *', 'select privado.caixas()');
select exists (select 1 from cron.job where jobname = 'casal-caixas' and active) and exists (select 1 from cron.job where jobname = 'casal-remedios' and active) as caixa_pronta;
