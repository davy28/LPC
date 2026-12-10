-- LPC prediction game v2: rank all 8 teams. Run once in the Supabase SQL Editor after predictions.sql (safe to re-run).
-- Existing top-3 picks are kept: their 1st-3rd are copied into the new ranking; players can fill in 4th-8th before the deadline.
alter table public.lpc_picks add column if not exists ranking int[];
update public.lpc_picks set ranking = array[champion, runner_up, third, null, null, null, null, null]::int[] where ranking is null;

-- Submit or update this device's full 1st-8th ranking before the deadline.
create or replace function public.lpc_submit_ranking(p_device uuid, p_name text, p_ranking int[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if now() >= timestamptz '2026-12-12 09:00:00+08' then raise exception 'Predictions are closed'; end if;
  if array_length(p_ranking, 1) is distinct from 8
     or exists (select 1 from unnest(p_ranking) v where v is null or v < 0 or v > 7)
     or (select count(distinct v) from unnest(p_ranking) v) <> 8 then
    raise exception 'Rank all 8 teams, each once';
  end if;
  if (select count(*) from lpc_picks) >= 300 and not exists (select 1 from lpc_picks where device = p_device) then
    raise exception 'Prediction limit reached';
  end if;
  insert into lpc_picks (device, name, champion, runner_up, third, ranking, updated_at)
  values (p_device, trim(p_name), p_ranking[1], p_ranking[2], p_ranking[3], p_ranking, now())
  on conflict (device) do update set name = excluded.name, champion = excluded.champion, runner_up = excluded.runner_up,
    third = excluded.third, ranking = excluded.ranking, updated_at = now();
end $$;

drop function if exists public.lpc_public_picks();
create function public.lpc_public_picks()
returns table (name text, champion int, runner_up int, third int, ranking int[], updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select name,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then champion end,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then runner_up end,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then third end,
    case when now() >= timestamptz '2026-12-12 09:00:00+08' then ranking end,
    updated_at
  from lpc_picks order by updated_at;
$$;

drop function if exists public.lpc_my_pick(uuid);
create function public.lpc_my_pick(p_device uuid)
returns table (name text, champion int, runner_up int, third int, ranking int[])
language sql stable security definer set search_path = public as $$
  select name, champion, runner_up, third, ranking from lpc_picks where device = p_device;
$$;

revoke all on function public.lpc_submit_ranking(uuid, text, int[]) from public;
revoke all on function public.lpc_public_picks() from public;
revoke all on function public.lpc_my_pick(uuid) from public;
grant execute on function public.lpc_submit_ranking(uuid, text, int[]) to anon, authenticated;
grant execute on function public.lpc_public_picks() to anon, authenticated;
grant execute on function public.lpc_my_pick(uuid) to anon, authenticated;
notify pgrst, 'reload schema';
