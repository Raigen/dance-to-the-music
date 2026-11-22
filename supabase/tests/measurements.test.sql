begin;
select plan(14);

select has_table('public', 'measurements', 'measurements table exists');

select col_not_null('public', 'measurements', 'user_id', 'user_id is required');

select col_default_is(
  'public',
  'measurements',
  'user_id',
  'auth.uid()',
  'user_id defaults to the signed-in user'
);

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000a1');

insert into public.recordings (id, title, artist)
values ('00000000-0000-0000-0000-0000000000b1', 'Testlied', 'Testband');

create function pg_temp.insert_measurement(
  bpm numeric,
  confidence numeric default null,
  recording_id uuid default null
)
returns void
language sql
as $$
  insert into public.measurements (recording_id, bpm, confidence, source, user_id)
  values (recording_id, bpm, confidence, 'tap', '00000000-0000-0000-0000-0000000000a1');
$$;

select throws_ok(
  $$select pg_temp.insert_measurement(39.9)$$,
  '23514',
  null,
  'a BPM below 40 is rejected'
);

select throws_ok(
  $$select pg_temp.insert_measurement(260.1)$$,
  '23514',
  null,
  'a BPM above 260 is rejected'
);

select lives_ok(
  $$select pg_temp.insert_measurement(40); select pg_temp.insert_measurement(260)$$,
  'BPM of exactly 40 and 260 is accepted'
);

select throws_ok(
  $$select pg_temp.insert_measurement(null)$$,
  '23502',
  null,
  'a missing BPM is rejected'
);

select throws_ok(
  $$select pg_temp.insert_measurement(120, -0.01)$$,
  '23514',
  null,
  'a negative confidence is rejected'
);

select throws_ok(
  $$select pg_temp.insert_measurement(120, 1.01)$$,
  '23514',
  null,
  'a confidence above 1 is rejected'
);

select lives_ok(
  $$select pg_temp.insert_measurement(120, 0); select pg_temp.insert_measurement(120, 1)$$,
  'a confidence of exactly 0 and 1 is accepted'
);

select lives_ok(
  $$select pg_temp.insert_measurement(120, null, null)$$,
  'a measurement without a known recording is accepted'
);

insert into public.measurements (id, recording_id, bpm, source, user_id)
values (
  '00000000-0000-0000-0000-0000000000c1',
  '00000000-0000-0000-0000-0000000000b1',
  120,
  'tap',
  '00000000-0000-0000-0000-0000000000a1'
);

select is(
  (select count(*)::int from public.measurements
   where id = '00000000-0000-0000-0000-0000000000c1'),
  1,
  'the measurement linked to the recording exists before the delete'
);

delete from public.recordings where id = '00000000-0000-0000-0000-0000000000b1';

select is(
  (select count(*)::int from public.measurements
   where id = '00000000-0000-0000-0000-0000000000c1'),
  0,
  'deleting a recording deletes its measurements'
);

select throws_ok(
  $$insert into public.measurements (bpm, source, user_id)
    values (120, 'tap', '00000000-0000-0000-0000-0000000000ff')$$,
  '23503',
  null,
  'a measurement for an unknown user is rejected'
);

select * from finish();
rollback;
