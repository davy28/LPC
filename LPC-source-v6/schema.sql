-- Run once in a new Supabase project. Add administrator after creating Auth user.
create table public.admins(user_id uuid primary key references auth.users(id));
create table public.event_state(id text primary key check(id='lpc'),payload jsonb not null default '{}',revision integer not null default 0);
insert into public.event_state(id) values ('lpc');
alter table public.admins enable row level security;
alter table public.event_state enable row level security;
create policy admin_self on public.admins for select to authenticated using(user_id=auth.uid());
create policy state_read on public.event_state for select to anon,authenticated using(true);
create policy state_write on public.event_state for update to authenticated using(exists(select 1 from public.admins where user_id=auth.uid())) with check(exists(select 1 from public.admins where user_id=auth.uid()));
grant select on public.event_state to anon,authenticated;
grant update on public.event_state to authenticated;
grant select on public.admins to authenticated;
