-- Arquivo Sombrio: sistema Lookism RPG (terceiro sistema de jogo, ao lado de Supernatural e Cyberpunk RED).
-- Como usar: Supabase > SQL Editor > New query > cole tudo > Run. É seguro rodar mais de uma vez.
-- Requer o 05_red.sql já executado (usa a coluna campaigns.system e a função create_campaign).

alter table public.campaigns drop constraint if exists campaigns_system_check;
alter table public.campaigns add constraint campaigns_system_check check (system in ('supernatural', 'red', 'lookism'));

create or replace function public.create_campaign(p_name text, p_system text default 'supernatural') returns uuid
language plpgsql security definer set search_path = public as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'Faça login para continuar'; end if;
  if p_system not in ('supernatural', 'red', 'lookism') then raise exception 'Sistema inválido'; end if;
  insert into campaigns(name, master, system) values (p_name, auth.uid(), p_system) returning id into cid;
  insert into members values (cid, auth.uid());
  return cid;
end $$;

revoke all on function public.create_campaign(text, text) from public;
grant execute on function public.create_campaign(text, text) to authenticated;
