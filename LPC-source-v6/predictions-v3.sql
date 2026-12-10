-- LPC prediction game v3: predictions close as soon as the official group draw is done
-- (or at first serve, Sat 12 Dec 2026 09:00 MYT, whichever comes first). Run once after predictions-v2.sql (safe to re-run).
-- Resetting the tournament clears the draw, which reopens predictions.
create or replace function public.lpc_picks_closed()
returns boolean language sql stable security definer set search_path = public as $$
  select now() >= timestamptz '2026-12-12 09:00:00+08'
    or exists (
      select 1 from event_state where id = 'lpc' and (
        coalesce((payload->>'locked')::boolean, false)
        or coalesce((payload->>'drawn')::boolean, false)
        or jsonb_array_length(coalesce(payload->'groups', '[]'::jsonb)) > 0));
$$;

create or replace function public.lpc_submit_ranking(p_device uuid, p_name text, p_ranking int[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if lpc_picks_closed() then raise exception 'Predictions are closed'; end if;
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

-- Picks are revealed once predictions close.
create or replace function public.lpc_public_picks()
returns table (name text, champion int, runner_up int, third int, ranking int[], updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select name,
    case when lpc_picks_closed() then champion end,
    case when lpc_picks_closed() then runner_up end,
    case when lpc_picks_closed() then third end,
    case when lpc_picks_closed() then ranking end,
    updated_at
  from lpc_picks order by updated_at;
$$;

revoke all on function public.lpc_picks_closed() from public;
grant execute on function public.lpc_picks_closed() to anon, authenticated;
-- The old top-3 submit function would bypass the draw rule; the app no longer uses it.
revoke execute on function public.lpc_submit_pick(uuid, text, int, int, int) from public, anon, authenticated;
notify pgrst, 'reload schema';
