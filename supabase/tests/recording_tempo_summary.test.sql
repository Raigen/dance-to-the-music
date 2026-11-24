begin;
select plan(10);

-- Start from empty tables: the counts below must not see the seed's demo data
-- (T-211). Deleting recordings also deletes their votes (on delete cascade).
-- Rolled back with the rest of the test.
delete from public.measurements;
delete from public.recordings;

select has_view('public', 'recording_tempo_summary', 'recording_tempo_summary view exists');

select is(
  (select reloptions from pg_class
   where oid = 'public.recording_tempo_summary'::regclass),
  array['security_invoker=true'],
  'the view runs with the caller''s permissions'
);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1');

insert into public.recordings (id, title, artist) values
  ('00000000-0000-0000-0000-0000000000b1', 'Oktavfehler', 'Testband'),
  ('00000000-0000-0000-0000-0000000000b2', 'Ohne Messung', 'Testband'),
  ('00000000-0000-0000-0000-0000000000b3', 'Ohne Takt', 'Testband'),
  ('00000000-0000-0000-0000-0000000000b4', 'Unentschieden', 'Testband');

create function pg_temp.measure(recording uuid, bpm numeric, meter public.meter_type)
returns void
language sql
as $$
  insert into public.measurements (recording_id, bpm, meter, source, user_id)
  values (recording, bpm, meter, 'tap', '00000000-0000-0000-0000-0000000000a1');
$$;

-- b1: one octave error (176) and a 2:1 meter majority plus a measurement without meter
select pg_temp.measure('00000000-0000-0000-0000-0000000000b1', 88, 'triple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b1', 88, 'triple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b1', 89, 'duple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b1', 176, null);

-- b3: no measurement knows the meter
select pg_temp.measure('00000000-0000-0000-0000-0000000000b3', 120, null);

-- b4: 2:2 meter tie, plus a measurement without meter that must not break it
select pg_temp.measure('00000000-0000-0000-0000-0000000000b4', 100, 'triple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b4', 101, 'triple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b4', 102, 'duple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b4', 103, 'duple');
select pg_temp.measure('00000000-0000-0000-0000-0000000000b4', 104, null);

-- a measurement without a recording must not show up as a row
select pg_temp.measure(null, 120, 'duple');

select is(
  (select median_bpm from public.recording_tempo_summary
   where recording_id = '00000000-0000-0000-0000-0000000000b1'),
  88.5::double precision,
  'the median ignores a single octave-error outlier (88, 88, 89, 176 → 88.5)'
);

select is(
  (select measurement_count from public.recording_tempo_summary
   where recording_id = '00000000-0000-0000-0000-0000000000b1'),
  4::bigint,
  'measurement_count counts all measurements of the recording'
);

select is(
  (select meter from public.recording_tempo_summary
   where recording_id = '00000000-0000-0000-0000-0000000000b1'),
  'triple'::public.meter_type,
  'meter is the most frequent non-null value'
);

select is(
  (select meter from public.recording_tempo_summary
   where recording_id = '00000000-0000-0000-0000-0000000000b3'),
  null::public.meter_type,
  'meter is null when no measurement has a meter'
);

select is(
  (select meter from public.recording_tempo_summary
   where recording_id = '00000000-0000-0000-0000-0000000000b4'),
  null::public.meter_type,
  'meter is null when the most frequent values tie'
);

select is_empty(
  $$select 1 from public.recording_tempo_summary
    where recording_id = '00000000-0000-0000-0000-0000000000b2'$$,
  'recordings without measurements are absent'
);

select is_empty(
  $$select 1 from public.recording_tempo_summary where recording_id is null$$,
  'measurements without a recording are not summarised'
);

select is(
  (select count(*)::int from public.recording_tempo_summary),
  3,
  'there is exactly one row per measured recording'
);

select * from finish();
rollback;
