-- Rode no SQL Editor do Supabase DEPOIS de criar as duas contas em Authentication > Users.
-- Troque os dois e-mails no final antes de rodar.

create table if not exists public.membros (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.membros enable row level security;   -- sem políticas: ninguém lê nem altera pelo app

create or replace function public.eh_do_casal() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.membros where user_id = auth.uid()) $$;

create table if not exists public.itens (
  id text primary key,
  tipo text not null,
  dados jsonb not null default '{}',
  apagado boolean not null default false,
  servidor_em timestamptz not null default now()
);
create index if not exists itens_servidor_em on public.itens (servidor_em, id);

create or replace function public.marca_hora() returns trigger
language plpgsql set search_path = '' as
$$ begin new.servidor_em := clock_timestamp(); return new; end $$;
drop trigger if exists itens_hora on public.itens;
create trigger itens_hora before insert or update on public.itens for each row execute function public.marca_hora();

alter table public.itens enable row level security;
grant select, insert, update on public.itens to authenticated;
drop policy if exists casal_itens on public.itens;
create policy casal_itens on public.itens for all to authenticated
  using (public.eh_do_casal()) with check (public.eh_do_casal());

-- Arquivos dos documentos: bucket privado
insert into storage.buckets (id, name, public) values ('documentos', 'documentos', false)
  on conflict (id) do update set public = false;
drop policy if exists casal_arquivos on storage.objects;
create policy casal_arquivos on storage.objects for all to authenticated
  using (bucket_id = 'documentos' and public.eh_do_casal())
  with check (bucket_id = 'documentos' and public.eh_do_casal());

-- >>> TROQUE OS E-MAILS <<<
insert into public.membros (user_id)
  select id from auth.users where email in ('email-da-kelly@exemplo.com', 'email-da-isabella@exemplo.com')
  on conflict do nothing;

select count(*) as contas_liberadas from public.membros;  -- precisa dar 2
