-- LPC prediction game v4: the tournament now starts at 10:00 MYT, so the backup cutoff moves
-- from Sat 12 Dec 2026 09:00 to 10:00 MYT. Predictions still close as soon as the official group draw is done.
-- Run once in the Supabase SQL Editor after predictions-v3.sql (safe to re-run).
create or replace function public.lpc_picks_closed()
returns boolean language sql stable security definer set search_path = public as $$
  select now() >= timestamptz '2026-12-12 10:00:00+08'
    or exists (
      select 1 from event_state where id = 'lpc' and (
        coalesce((payload->>'locked')::boolean, false)
        or coalesce((payload->>'drawn')::boolean, false)
        or jsonb_array_length(coalesce(payload->'groups', '[]'::jsonb)) > 0));
$$;

revoke all on function public.lpc_picks_closed() from public;
grant execute on function public.lpc_picks_closed() to anon, authenticated;
notify pgrst, 'reload schema';
