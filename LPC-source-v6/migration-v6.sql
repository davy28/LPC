-- Disable legacy prediction endpoints; preserve existing tournament scores and draws.
-- Existing prediction records are retained privately.
drop function if exists public.public_predictions();
drop function if exists public.submit_prediction(text,text,integer,text);
revoke all on public.predictions from anon,authenticated;
