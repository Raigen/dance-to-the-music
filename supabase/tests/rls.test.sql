begin;
select plan(37);

-- Start from empty tables: the counts below must not see the seed's demo data
-- (T-211). Deleting recordings also deletes their votes (on delete cascade).
-- Rolled back with the rest of the test.
delete from public.measurements;
delete from public.recordings;

-- Fixtures, created as the table owner before switching roles.
insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

insert into public.dances (slug, name_de, category, meter, beats_per_bar, tempo_source)
values
  ('test-cha-cha', 'Test-Cha-Cha', 'latin', 'duple', 4, 'test'),
  ('test-discofox', 'Test-Discofox', 'social', 'duple', 4, 'test');

insert into public.recordings (id, title, artist, created_by)
values ('00000000-0000-0000-0000-0000000000f1', 'Testlied', 'Testband', '00000000-0000-0000-0000-00000000000a');

insert into public.dance_votes (id, recording_id, dance_slug, user_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 'test-cha-cha', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'test-cha-cha', '00000000-0000-0000-0000-00000000000b');

insert into public.measurements (id, recording_id, bpm, source, user_id) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000f1', 120, 'device', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000f1', 121, 'tap', '00000000-0000-0000-0000-00000000000b');

select ok(
  (select bool_and(relrowsecurity) from pg_class
    where oid in ('public.dances'::regclass, 'public.recordings'::regclass,
                  'public.measurements'::regclass, 'public.dance_votes'::regclass)),
  'RLS is enabled on all tables'
);

-- anon: may only read dances -------------------------------------------------
set local role anon;
set local request.jwt.claims to '{"role": "anon"}';

select isnt_empty('select * from public.dances', 'anon can read dances');
select is_empty('select * from public.recordings', 'anon cannot read recordings');
select is_empty('select * from public.measurements', 'anon cannot read measurements');
select is_empty('select * from public.dance_votes', 'anon cannot read dance_votes');

select throws_ok(
  $$insert into public.dances (slug, name_de, category, meter, beats_per_bar, tempo_source)
    values ('anon-dance', 'X', 'social', 'duple', 4, 'test')$$,
  '42501', null, 'anon cannot insert dances'
);
select throws_ok(
  $$insert into public.recordings (title, artist) values ('Anon', 'Anon')$$,
  '42501', null, 'anon cannot insert recordings'
);
select throws_ok(
  $$insert into public.dance_votes (recording_id, dance_slug, user_id)
    values ('00000000-0000-0000-0000-0000000000f1', 'test-cha-cha', '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'anon cannot insert dance_votes'
);
select throws_ok(
  $$insert into public.measurements (recording_id, bpm, source, user_id)
    values ('00000000-0000-0000-0000-0000000000f1', 100, 'tap', '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'anon cannot insert measurements'
);

select throws_ok(
  $$update public.dances set name_de = 'Anon'$$,
  '42501', null, 'anon cannot update dances'
);
select throws_ok(
  $$delete from public.dances$$,
  '42501', null, 'anon cannot delete dances'
);
delete from public.dance_votes;
delete from public.measurements;

-- user A (authenticated, e.g. an anonymous sign-in) -------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "is_anonymous": true}';

select isnt_empty('select * from public.dances', 'a user can read dances');
select is(
  (select count(*)::int from public.recordings), 1, 'a user can read all recordings'
);
select is(
  (select count(*)::int from public.dance_votes), 2, 'a user can read all votes, including other users'''
);
select is(
  (select count(*)::int from public.measurements), 2, 'a user can read all measurements, including other users'''
);

-- dances: no writes
select throws_ok(
  $$insert into public.dances (slug, name_de, category, meter, beats_per_bar, tempo_source)
    values ('user-dance', 'X', 'social', 'duple', 4, 'test')$$,
  '42501', null, 'a user cannot insert dances'
);
select throws_ok(
  $$update public.dances set name_de = 'Changed' where slug = 'test-cha-cha'$$,
  '42501', null, 'a user cannot update dances'
);
select throws_ok(
  $$delete from public.dances where slug = 'test-cha-cha'$$,
  '42501', null, 'a user cannot delete dances'
);
select throws_ok(
  $$truncate public.dances cascade$$,
  '42501', null, 'a user cannot truncate dances'
);

-- recordings: insert own only, no update/delete
select lives_ok(
  $$insert into public.recordings (title, artist, created_by)
    values ('Neu', 'Band', '00000000-0000-0000-0000-00000000000a')$$,
  'a user can create a recording as themselves'
);
select throws_ok(
  $$insert into public.recordings (title, artist, created_by)
    values ('Fremd', 'Band', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'a user cannot create a recording in another user''s name'
);
select throws_ok(
  $$insert into public.recordings (title, artist) values ('Ohne', 'Band')$$,
  '42501', null, 'a user cannot create a recording without created_by'
);
select throws_ok(
  $$update public.recordings set title = 'Changed'
    where created_by = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a user cannot update their own recordings'
);
select throws_ok(
  $$delete from public.recordings where created_by = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'a user cannot delete their own recordings'
);

-- dance_votes / measurements: insert own only
select lives_ok(
  $$insert into public.dance_votes (recording_id, dance_slug)
    values ((select id from public.recordings where title = 'Neu'), 'test-cha-cha')$$,
  'a user can vote as themselves (user_id defaults to auth.uid())'
);
select throws_ok(
  $$insert into public.dance_votes (recording_id, dance_slug, user_id)
    values ((select id from public.recordings where title = 'Neu'), 'test-cha-cha', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'a user cannot vote with another user''s user_id'
);
select lives_ok(
  $$insert into public.measurements (recording_id, bpm, source)
    values ('00000000-0000-0000-0000-0000000000f1', 99, 'tap')$$,
  'a user can add a measurement as themselves'
);
select throws_ok(
  $$insert into public.measurements (recording_id, bpm, source, user_id)
    values ('00000000-0000-0000-0000-0000000000f1', 99, 'tap', '00000000-0000-0000-0000-00000000000b')$$,
  '42501', null, 'a user cannot add a measurement with another user''s user_id'
);

-- no updates, not even on own rows
select throws_ok(
  $$update public.dance_votes set dance_slug = 'test-discofox'
    where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'a user cannot update their own vote'
);
select throws_ok(
  $$update public.measurements set bpm = 200
    where id = '00000000-0000-0000-0000-0000000000a2'$$,
  '42501', null, 'a user cannot update their own measurement'
);

-- delete only own rows
delete from public.dance_votes where id = '00000000-0000-0000-0000-0000000000b1';
delete from public.measurements where id = '00000000-0000-0000-0000-0000000000b2';
delete from public.dance_votes where id = '00000000-0000-0000-0000-0000000000a1';
delete from public.measurements where id = '00000000-0000-0000-0000-0000000000a2';

-- authenticated session without a user id: auth.uid() is null
set local request.jwt.claims to '{"role": "authenticated"}';

select throws_ok(
  $$insert into public.recordings (title, artist) values ('Ohne Nutzer', 'Band')$$,
  '42501', null, 'without a user id no recording can be created'
);
delete from public.dance_votes;
delete from public.measurements;

-- verify as the table owner, bypassing RLS
reset role;

select is(
  (select name_de from public.dances where slug = 'test-cha-cha'),
  'Test-Cha-Cha',
  'nobody could change or delete dances'
);
select is(
  (select title from public.recordings where id = '00000000-0000-0000-0000-0000000000f1'),
  'Testlied',
  'nobody could change or delete recordings'
);
select is(
  (select count(*)::int from public.dance_votes where user_id = '00000000-0000-0000-0000-00000000000b'),
  1,
  'nobody could change or delete another user''s vote'
);
select is(
  (select count(*)::int from public.measurements where user_id = '00000000-0000-0000-0000-00000000000b' and bpm = 121),
  1,
  'nobody could change or delete another user''s measurement'
);
select is(
  (select count(*)::int from public.dance_votes where id = '00000000-0000-0000-0000-0000000000a1'),
  0,
  'a user can delete their own vote'
);
select is(
  (select count(*)::int from public.measurements where id = '00000000-0000-0000-0000-0000000000a2'),
  0,
  'a user can delete their own measurement'
);

select * from finish();
rollback;
