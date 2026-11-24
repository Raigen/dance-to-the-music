begin;
select plan(29);

-- Start from empty tables: the counts below must not see the seed's demo data
-- (T-211). Deleting recordings also deletes their votes (on delete cascade).
-- Rolled back with the rest of the test.
delete from public.measurements;
delete from public.recordings;

select has_function('public', 'search_recordings', array['text', 'integer'], 'search_recordings exists');
select has_function(
  'public', 'upsert_recording', array['text', 'text', 'text', 'text'], 'upsert_recording exists'
);
select ok(
  not (select prosecdef from pg_proc where oid = 'public.search_recordings(text, int)'::regprocedure)
  and not (select prosecdef from pg_proc where oid = 'public.upsert_recording(text, text, text, text)'::regprocedure),
  'both RPCs run as security invoker'
);
select ok(
  not has_function_privilege('anon', 'public.search_recordings(text, int)', 'execute')
  and not has_function_privilege('anon', 'public.upsert_recording(text, text, text, text)', 'execute'),
  'anon cannot call the RPCs'
);

-- Fixtures, created as the table owner before switching roles.
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a');

insert into public.recordings (id, isrc, title, artist, version_label) values
  ('00000000-0000-0000-0000-0000000000f1', 'DEAB12600001', 'Mondscheinwalzer', 'Testorchester', null),
  ('00000000-0000-0000-0000-0000000000f2', null, 'Mondschein Walzer', 'Andere Band', null),
  ('00000000-0000-0000-0000-0000000000f3', null, 'Sonnenschein Samba', 'Testorchester', null),
  ('00000000-0000-0000-0000-0000000000f4', 'DEAB12600004', 'Gleiches Lied', 'Testband', null);

insert into public.recordings (title, artist)
select 'Füllwalzer ' || i, 'Füllband' from generate_series(1, 60) i;

set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated", "is_anonymous": true}';

-- search_recordings ----------------------------------------------------------

select results_eq(
  $$select id from public.search_recordings('mondschein walzr')$$,
  $$values ('00000000-0000-0000-0000-0000000000f2'::uuid), ('00000000-0000-0000-0000-0000000000f1'::uuid)$$,
  'a search with a typo finds both Mondschein waltzes, the closer one first'
);

select is(
  (select count(*)::int from public.search_recordings('MONDSCHEIN')),
  2,
  'search ignores case'
);

select is(
  (select count(*)::int from public.search_recordings('testorchester')),
  2,
  'search matches the artist'
);

select is_empty(
  $$select * from public.search_recordings('   ')$$,
  'a blank query finds nothing'
);

select is_empty(
  $$select * from public.search_recordings('xyzzy quux')$$,
  'an unrelated query finds nothing'
);

select is(
  (select count(*)::int from public.search_recordings('füllwalzer', 5)),
  5,
  'max limits the number of results'
);

select is(
  (select count(*)::int from public.search_recordings('füllwalzer')),
  20,
  'max defaults to 20'
);

select is(
  (select count(*)::int from public.search_recordings('füllwalzer', 100000)),
  50,
  'max is capped at 50'
);

select is(
  (select count(*)::int from public.search_recordings('füllwalzer', 0)),
  1,
  'max below 1 returns one result'
);

select is(
  (select count(*)::int from public.search_recordings('mondschein walzr' || repeat(' x', 5000))),
  2,
  'a very long query is cut to its first 100 characters'
);

-- upsert_recording -----------------------------------------------------------

select is(
  public.upsert_recording('Ganz anderer Titel', 'Andere Band', 'DEAB12600001'),
  '00000000-0000-0000-0000-0000000000f1'::uuid,
  'an existing ISRC returns its recording'
);

select is(
  public.upsert_recording('  mondscheinWALZER ', 'testorchester'),
  '00000000-0000-0000-0000-0000000000f1'::uuid,
  'same title and artist (any case, trimmed) return the existing recording'
);

select is(
  public.upsert_recording('Mondscheinwalzer', 'Testorchester', null, '  '),
  '00000000-0000-0000-0000-0000000000f1'::uuid,
  'a blank version label counts as no version label'
);

create temp table remix on commit drop as
select public.upsert_recording('Mondscheinwalzer', 'Testorchester', null, 'Remix') as id;

select isnt(
  (select id from remix),
  '00000000-0000-0000-0000-0000000000f1'::uuid,
  'the same title with a different version label creates a new recording'
);

select results_eq(
  $$select title, artist, isrc, version_label, created_by
    from public.recordings where id = (select id from remix)$$,
  $$values ('Mondscheinwalzer', 'Testorchester', null::text, 'Remix',
            '00000000-0000-0000-0000-00000000000a'::uuid)$$,
  'the new recording is created by the caller with the given fields'
);

select is(
  public.upsert_recording('Mondscheinwalzer', 'Testorchester', null, 'Remix'),
  (select id from remix),
  'upserting the new recording again returns the same id'
);

select isnt(
  public.upsert_recording('Gleiches Lied', 'Testband', 'DEAB12600099'),
  '00000000-0000-0000-0000-0000000000f4'::uuid,
  'same title and artist with a different ISRC is a different recording'
);

select is(
  public.upsert_recording('Mondschein Walzer', 'Andere Band', 'DEAB12600002'),
  '00000000-0000-0000-0000-0000000000f2'::uuid,
  'a new ISRC matches an existing recording without an ISRC by title and artist'
);

select is(
  (select isrc from public.recordings where id = '00000000-0000-0000-0000-0000000000f2'),
  null,
  'a title/artist match does not add the given ISRC to the existing row'
);

select is(
  public.upsert_recording('Irgendwas', 'Irgendwer', ' deab12600001 '),
  '00000000-0000-0000-0000-0000000000f1'::uuid,
  'the ISRC is trimmed and upper-cased before matching'
);

select throws_ok(
  $$select public.upsert_recording('   ', 'Testband')$$,
  '22023', 'title and artist must not be blank',
  'a blank title is rejected'
);

select throws_ok(
  $$select public.upsert_recording('Testlied', null)$$,
  '22023', 'title and artist must not be blank',
  'a missing artist is rejected'
);

select throws_ok(
  $$select public.upsert_recording(repeat('a', 201), 'Testband')$$,
  '22023', 'title and artist must be at most 200 characters',
  'a title over 200 characters is rejected'
);

select throws_ok(
  $$select public.upsert_recording('Testlied', 'Testband', null, repeat('a', 101))$$,
  '22023', 'version label must be at most 100 characters',
  'a version label over 100 characters is rejected'
);

select throws_ok(
  $$select public.upsert_recording('Testlied', 'Testband', 'DE-AB1-26-00001')$$,
  '23514', null,
  'a malformed ISRC is rejected'
);

select * from finish();
rollback;
