begin;
select plan(8);

select has_table('public', 'dances', 'dances table exists');

create function pg_temp.insert_dance(beats smallint, tpm_min numeric, tpm_max numeric)
returns void
language sql
as $$
  insert into public.dances (slug, name_de, category, meter, beats_per_bar, tpm_min, tpm_max, tempo_source)
  values ('test-dance', 'Testtanz', 'social', 'duple', beats, tpm_min, tpm_max, 'test');
$$;

select throws_ok(
  $$select pg_temp.insert_dance(5::smallint, 30, 32)$$,
  '23514',
  null,
  'beats_per_bar outside 2, 3, 4 is rejected'
);

select throws_ok(
  $$select pg_temp.insert_dance(4::smallint, 33, 31)$$,
  '23514',
  null,
  'tpm_min greater than tpm_max is rejected'
);

select throws_ok(
  $$select pg_temp.insert_dance(4::smallint, 31, null)$$,
  '23514',
  null,
  'tpm_min without tpm_max is rejected'
);

select throws_ok(
  $$select pg_temp.insert_dance(4::smallint, null, 33)$$,
  '23514',
  null,
  'tpm_max without tpm_min is rejected'
);

select throws_ok(
  $$select pg_temp.insert_dance(4::smallint, 0, 30)$$,
  '23514',
  null,
  'a tempo of zero or below is rejected'
);

savepoint valid_rows;

select lives_ok(
  $$select pg_temp.insert_dance(4::smallint, null, null)$$,
  'a dance without a documented tempo is accepted'
);

rollback to savepoint valid_rows;

select lives_ok(
  $$select pg_temp.insert_dance(3::smallint, 30, 30)$$,
  'a single-value tempo (tpm_min = tpm_max) is accepted'
);

select * from finish();
rollback;
