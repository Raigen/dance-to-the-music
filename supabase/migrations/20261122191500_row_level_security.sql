-- Row Level Security for all public tables (T-208).
-- Anonymous Supabase sign-ins use the `authenticated` role, so they count as
-- logged-in users here. Any operation without a policy is denied.
-- Views over these tables must set `security_invoker = true`, otherwise they
-- run as their owner and bypass these policies.

alter table public.dances enable row level security;
alter table public.recordings enable row level security;
alter table public.measurements enable row level security;
alter table public.dance_votes enable row level security;

-- dances: readable by everyone, no writes
create policy dances_select on public.dances
  for select to anon, authenticated
  using (true);

-- recordings: authenticated users read all and create their own; no update/delete
create policy recordings_select on public.recordings
  for select to authenticated
  using (true);

create policy recordings_insert_own on public.recordings
  for insert to authenticated
  with check (created_by = (select auth.uid()));

-- measurements: authenticated users read all, insert and delete their own; no update
create policy measurements_select on public.measurements
  for select to authenticated
  using (true);

create policy measurements_insert_own on public.measurements
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy measurements_delete_own on public.measurements
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- dance_votes: authenticated users read all, insert and delete their own; no update
create policy dance_votes_select on public.dance_votes
  for select to authenticated
  using (true);

create policy dance_votes_insert_own on public.dance_votes
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy dance_votes_delete_own on public.dance_votes
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Keep table grants in line with the policies. RLS does not cover TRUNCATE,
-- and blocked updates/deletes should fail loudly instead of affecting 0 rows.
revoke truncate, trigger, references
  on public.dances, public.recordings, public.measurements, public.dance_votes
  from anon, authenticated;

revoke insert, update, delete on public.dances from anon, authenticated;
revoke update, delete on public.recordings from anon, authenticated;
revoke update on public.measurements, public.dance_votes from anon, authenticated;
