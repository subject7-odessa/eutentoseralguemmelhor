-- Arquivo Sombrio: combate em tempo real por cartas (Lookism RPG).
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run. É seguro rodar mais de uma vez.
-- Requer o schema.sql já executado (usa is_member e is_master). Todos da mesa jogam as próprias cartas, então todos podem atualizar o estado.

create table if not exists public.look_combate (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create unique index if not exists look_combate_campanha on public.look_combate (campaign_id);
alter table public.look_combate enable row level security;

drop policy if exists lkc_select on public.look_combate;
create policy lkc_select on public.look_combate for select to authenticated using (public.is_member(campaign_id));
drop policy if exists lkc_insert on public.look_combate;
create policy lkc_insert on public.look_combate for insert to authenticated with check (public.is_master(campaign_id));
drop policy if exists lkc_update on public.look_combate;
create policy lkc_update on public.look_combate for update to authenticated
  using (public.is_member(campaign_id)) with check (public.is_member(campaign_id));
drop policy if exists lkc_delete on public.look_combate;
create policy lkc_delete on public.look_combate for delete to authenticated using (public.is_master(campaign_id));

do $$ begin
  alter publication supabase_realtime add table public.look_combate;
exception when duplicate_object then null;
end $$;
