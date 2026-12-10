-- LPC prediction game. Run once in the Supabase SQL Editor (safe to re-run).
-- Picks close at first serve: Saturday 12 Dec 2026, 09:00 Malaysia time (enforced here, not only in the app).
create table if not exists public.lpc_picks(
  device uuid primary key,
  name text not null check (char_length(name) between 1 and 40),
  champion int not null check (champion between 0 and 7),
  runner_up int not null check (runner_up between 0 and 7),
  third int not null check (third between 0 and 7),
  updated_at timestamptz not null default now(),
  check (champion <> runner_up and champion <> third and runner_up <> third)
);
create unique index if not exists lpc_picks_name_key on public.lpc_picks (lower(name));
alter table public.lpc_picks enable row level security;
revoke all on public.lpc_picks from anon, authenticated;
grant select, delete on public.lpc_picks to authenticated;
drop policy if exists lpc_picks_admin_read on public.lpc_picks;
drop policy if exists lpc_picks_admin_delete on public.lpc_picks;
create policy lpc_picks_admin_read on public.lpc_picks for select to authenticated using (exists (select 1 from public.admins where user_id = auth.uid()));
create policy lpc_picks_admin_delete on public.lpc_picks for delete to authenticated using (exists (select 1 from public.admins where user_id = auth.uid()));

-- Submit or update this device's pick before the deadline.
create or replace function public.lpc_submit_pick(p_device uuid, p_name text, p_champion int, p_runner_up int, p_third int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if now() >= timestamptz '2026-12-12 09:00:00+08' then raise exception 'Predictions are closed'; end if;
  if (select count(*) from lpc_picks) >= 300 and not exists (select 1 from lpc_picks where device = p_device) then
    raise exception 'Prediction limit reached';
  end if;
  insert into lpc_picks (device, name, champion, runner_up, third, updated_at)
  values (p_device, trim(p_name), p_champion, p_runner_up, p_third, now())
  on conflict (device) do update set name = excluded.name, champion = excluded.champion,
    runner_up = excluded.runner_up, third = excluded.third, updated_at = now();
end $$;

-- Everyone's picks; the teams stay hidden until the deadline. Device ids are never returned.
create or replace function public.lpc_public_picks()
returns table (name text, champion int, runner_up int, third int, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select name,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then champion end,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then runner_up end,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then third end,
    updated_at
  from lpc_picks order by updated_at;
$$;

-- The calling device's own pick, so it can be shown and edited.
create or replace function public.lpc_my_pick(p_device uuid)
returns table (name text, champion int, runner_up int, third int)
language sql stable security definer set search_path = public as $$
  select name, champion, runner_up, third from lpc_picks where device = p_device;
$$;

revoke all on function public.lpc_submit_pick(uuid, text, int, int, int) from public;
revoke all on function public.lpc_public_picks() from public;
revoke all on function public.lpc_my_pick(uuid) from public;
grant execute on function public.lpc_submit_pick(uuid, text, int, int, int) to anon, authenticated;
grant execute on function public.lpc_public_picks() to anon, authenticated;
grant execute on function public.lpc_my_pick(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
