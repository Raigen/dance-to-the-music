begin;
select plan(12);

select has_view('public', 'recording_dance_scores', 'recording_dance_scores view exists');

select is(
  (select row(min_votes, min_share)::text from public.verification_thresholds()),
  row(3, 0.6)::text,
  'verification thresholds are 3 votes and a 0.6 share'
);

insert into auth.users (id)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid
from generate_series(1, 6) as n;

insert into public.dances (slug, name_de, category, meter, beats_per_bar, tempo_source)
values
  ('test-cha-cha', 'Test-Cha-Cha', 'latin', 'duple', 4, 'test'),
  ('test-discofox', 'Test-Discofox', 'social', 'duple', 4, 'test'),
  ('test-jive', 'Test-Jive', 'latin', 'duple', 4, 'test');

insert into public.recordings (id, title, artist)
values
  ('00000000-0000-0000-0000-0000000000f1', 'Drei von vier', 'Testband'),
  ('00000000-0000-0000-0000-0000000000f2', 'Zwei von zwei', 'Testband'),
  ('00000000-0000-0000-0000-0000000000f3', 'Drei von sechs', 'Testband'),
  ('00000000-0000-0000-0000-0000000000f4', 'Ohne Stimmen', 'Testband'),
  ('00000000-0000-0000-0000-0000000000f5', 'Drei von fünf', 'Testband');

-- Users first_user..last_user each vote for dance_slug on the recording.
create function pg_temp.votes(recording_id uuid, dance_slug text, first_user int, last_user int)
returns void
language sql
as $$
  insert into public.dance_votes (recording_id, dance_slug, user_id)
  select recording_id, dance_slug, ('00000000-0000-0000-0000-00000000000' || n)::uuid
  from generate_series(first_user, last_user) as n;
$$;

-- f1: 3 cha-cha, 1 discofox
select pg_temp.votes('00000000-0000-0000-0000-0000000000f1', 'test-cha-cha', 1, 3);
select pg_temp.votes('00000000-0000-0000-0000-0000000000f1', 'test-discofox', 4, 4);
-- f2: 2 cha-cha
select pg_temp.votes('00000000-0000-0000-0000-0000000000f2', 'test-cha-cha', 1, 2);
-- f3: 3 cha-cha, 2 discofox, 1 jive
select pg_temp.votes('00000000-0000-0000-0000-0000000000f3', 'test-cha-cha', 1, 3);
select pg_temp.votes('00000000-0000-0000-0000-0000000000f3', 'test-discofox', 4, 5);
select pg_temp.votes('00000000-0000-0000-0000-0000000000f3', 'test-jive', 6, 6);
-- f5: 3 cha-cha, 2 discofox
select pg_temp.votes('00000000-0000-0000-0000-0000000000f5', 'test-cha-cha', 1, 3);
select pg_temp.votes('00000000-0000-0000-0000-0000000000f5', 'test-discofox', 4, 5);

create function pg_temp.score(recording_id uuid, dance_slug text)
returns public.recording_dance_scores
language sql
as $$
  select * from public.recording_dance_scores s
  where s.recording_id = score.recording_id and s.dance_slug = score.dance_slug;
$$;

select results_eq(
  $$select votes, share, verified from pg_temp.score('00000000-0000-0000-0000-0000000000f1', 'test-cha-cha')$$,
  $$values (3, 0.75::numeric, true)$$,
  '3 of 4 votes is verified'
);

select results_eq(
  $$select votes, share, verified from pg_temp.score('00000000-0000-0000-0000-0000000000f1', 'test-discofox')$$,
  $$values (1, 0.25::numeric, false)$$,
  'the minority dance of a verified recording is not verified'
);

select results_eq(
  $$select votes, share, verified from pg_temp.score('00000000-0000-0000-0000-0000000000f2', 'test-cha-cha')$$,
  $$values (2, 1::numeric, false)$$,
  '2 of 2 votes is not verified (too few votes)'
);

select results_eq(
  $$select votes, share, verified from pg_temp.score('00000000-0000-0000-0000-0000000000f3', 'test-cha-cha')$$,
  $$values (3, 0.5::numeric, false)$$,
  '3 of 6 votes is not verified (share too low)'
);

select results_eq(
  $$select votes, share, verified from pg_temp.score('00000000-0000-0000-0000-0000000000f5', 'test-cha-cha')$$,
  $$values (3, 0.6::numeric, true)$$,
  '3 of 5 votes is verified (share exactly at the threshold)'
);

select is(
  (select sum(share) from public.recording_dance_scores
    where recording_id = '00000000-0000-0000-0000-0000000000f3'),
  1::numeric,
  'shares of a recording add up to 1'
);

select is(
  (select count(*)::int from public.recording_dance_scores
    where recording_id = '00000000-0000-0000-0000-0000000000f3'),
  3,
  'one row per voted dance of a recording'
);

select is(
  (select count(*)::int from public.recording_dance_scores
    where recording_id = '00000000-0000-0000-0000-0000000000f4'),
  0,
  'a recording without votes has no rows'
);

select is(
  (select count(*)::int from public.recording_dance_scores
    where recording_id = '00000000-0000-0000-0000-0000000000f1'),
  2,
  'votes of other recordings do not leak into a recording'
);

select ok(
  (select 'security_invoker=true' = any(reloptions)
    from pg_class where oid = 'public.recording_dance_scores'::regclass),
  'the view runs with the caller''s rights, so row level security applies'
);

select * from finish();
rollback;
