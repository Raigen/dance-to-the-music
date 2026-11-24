begin;
select plan(25);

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

-- #102: length and sanity limits.
create function pg_temp.insert_row(
  title text default 'Testlied',
  artist text default 'Testband',
  version_label text default null,
  fingerprint text default null,
  duration_ms int default null
)
returns void
language sql
as $$
  insert into public.recordings (title, artist, version_label, fingerprint, duration_ms)
  values (title, artist, version_label, fingerprint, duration_ms);
$$;

select lives_ok(
  $$select pg_temp.insert_row(title => repeat('ä', 200), artist => repeat('ö', 200))$$,
  'title and artist of 200 characters are accepted'
);

select throws_ok(
  $$select pg_temp.insert_row(title => repeat('a', 201))$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_title_check"',
  'a title over 200 characters is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(artist => repeat('a', 201))$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_artist_check"',
  'an artist over 200 characters is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(title => 'Testlied' || repeat(' ', 200))$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_title_check"',
  'trailing spaces count toward the title limit'
);

select throws_ok(
  $$select pg_temp.insert_row(title => ' ')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_title_check"',
  'a blank title is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(artist => '')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_artist_check"',
  'an empty artist is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(title => E'\t\n ')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_title_check"',
  'a title of only tabs and line breaks is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(version_label => E'\t')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_version_label_check"',
  'a version label of only a tab is rejected'
);

select lives_ok(
  $$select pg_temp.insert_row(version_label => repeat('v', 100))$$,
  'a version label of 100 characters is accepted'
);

select throws_ok(
  $$select pg_temp.insert_row(version_label => repeat('v', 101))$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_version_label_check"',
  'a version label over 100 characters is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(version_label => '  ')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_version_label_check"',
  'a blank version label is rejected (no version is null)'
);

select lives_ok(
  $$select pg_temp.insert_row(fingerprint => repeat('f', 10000))$$,
  'a fingerprint of 10000 characters is accepted'
);

select throws_ok(
  $$select pg_temp.insert_row(fingerprint => repeat('f', 10001))$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_fingerprint_check"',
  'a fingerprint over 10000 characters is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(fingerprint => '')$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_fingerprint_check"',
  'an empty fingerprint is rejected'
);

select lives_ok(
  $$select pg_temp.insert_row(duration_ms => 1); select pg_temp.insert_row(duration_ms => 3600000)$$,
  'durations from 1 ms to one hour are accepted'
);

select throws_ok(
  $$select pg_temp.insert_row(duration_ms => 0)$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_duration_ms_check"',
  'a duration of 0 is rejected'
);

select throws_ok(
  $$select pg_temp.insert_row(duration_ms => 3600001)$$,
  '23514',
  'new row for relation "recordings" violates check constraint "recordings_duration_ms_check"',
  'a duration over one hour is rejected'
);

select lives_ok(
  $$select pg_temp.insert_row(version_label => null, fingerprint => null, duration_ms => null)$$,
  'version label, fingerprint and duration stay optional'
);

select * from finish();
rollback;
