begin;
select plan(7);

select has_table('public', 'recordings', 'recordings table exists');

select has_index(
  'public',
  'recordings',
  'recordings_title_artist_trgm_idx',
  'trigram index over title and artist exists'
);

create function pg_temp.insert_recording(isrc text, title text default 'Testlied')
returns void
language sql
as $$
  insert into public.recordings (isrc, title, artist)
  values (isrc, title, 'Testband');
$$;

select throws_ok(
  $$select pg_temp.insert_recording('DE-AB1-26-00001')$$,
  '23514',
  null,
  'an ISRC with hyphens is rejected'
);

select throws_ok(
  $$select pg_temp.insert_recording('deab12600001')$$,
  '23514',
  null,
  'a lowercase ISRC is rejected'
);

select lives_ok(
  $$select pg_temp.insert_recording('DEAB12600001')$$,
  'a valid ISRC is accepted'
);

select throws_ok(
  $$select pg_temp.insert_recording('DEAB12600001', 'Anderes Lied')$$,
  '23505',
  null,
  'a duplicate ISRC is rejected'
);

select lives_ok(
  $$select pg_temp.insert_recording(null); select pg_temp.insert_recording(null)$$,
  'two recordings without an ISRC are accepted'
);

select * from finish();
rollback;
