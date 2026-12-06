-- Arquivo Sombrio: luta de cartas do Lookism RPG (Card Battle dentro do site).
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run. É seguro rodar mais de uma vez.
-- Requer o schema.sql já executado (usa is_member e is_master).
-- Quatro linhas por campanha: "estado" e "pedido" só o mestre grava; "intent" (jogada) e "resp" (reação) qualquer jogador da mesa grava.

create table if not exists public.look_cartas (
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  kind text not null check (kind in ('estado', 'intent', 'pedido', 'resp')),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (campaign_id, kind)
);
alter table public.look_cartas enable row level security;

drop policy if exists lkx_select on public.look_cartas;
create policy lkx_select on public.look_cartas for select to authenticated using (public.is_member(campaign_id));
drop policy if exists lkx_insert on public.look_cartas;
create policy lkx_insert on public.look_cartas for insert to authenticated
  with check (public.is_member(campaign_id) and (kind in ('intent', 'resp') or public.is_master(campaign_id)));
drop policy if exists lkx_update on public.look_cartas;
create policy lkx_update on public.look_cartas for update to authenticated
  using (public.is_member(campaign_id) and (kind in ('intent', 'resp') or public.is_master(campaign_id)))
  with check (public.is_member(campaign_id) and (kind in ('intent', 'resp') or public.is_master(campaign_id)));
drop policy if exists lkx_delete on public.look_cartas;
create policy lkx_delete on public.look_cartas for delete to authenticated
  using (public.is_master(campaign_id) or (public.is_member(campaign_id) and kind in ('intent', 'resp')));

do $$ begin
  alter publication supabase_realtime add table public.look_cartas;
exception when duplicate_object then null;
end $$;
