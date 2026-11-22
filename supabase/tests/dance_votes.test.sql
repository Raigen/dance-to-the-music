begin;
select plan(8);

select has_table('public', 'dance_votes', 'dance_votes table exists');

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

insert into public.dances (slug, name_de, category, meter, beats_per_bar, tempo_source)
values
  ('test-cha-cha', 'Test-Cha-Cha', 'latin', 'duple', 4, 'test'),
  ('test-discofox', 'Test-Discofox', 'social', 'duple', 4, 'test');

insert into public.recordings (id, title, artist)
values ('00000000-0000-0000-0000-0000000000f1', 'Testlied', 'Testband');

create function pg_temp.vote(dance_slug text, user_id uuid)
returns void
language sql
as $$
  insert into public.dance_votes (recording_id, dance_slug, user_id)
  values ('00000000-0000-0000-0000-0000000000f1', dance_slug, user_id);
$$;

select lives_ok(
  $$select pg_temp.vote('test-cha-cha', '00000000-0000-0000-0000-00000000000a')$$,
  'a user can vote for a dance'
);

select throws_ok(
  $$select pg_temp.vote('test-cha-cha', '00000000-0000-0000-0000-00000000000a')$$,
  '23505',
  null,
  'the same user voting the same dance twice is rejected'
);

select lives_ok(
  $$select pg_temp.vote('test-discofox', '00000000-0000-0000-0000-00000000000a')$$,
  'the same user can vote for several dances on one recording'
);

select lives_ok(
  $$select pg_temp.vote('test-cha-cha', '00000000-0000-0000-0000-00000000000b')$$,
  'another user can vote for the same dance'
);

select throws_ok(
  $$select pg_temp.vote('no-such-dance', '00000000-0000-0000-0000-00000000000a')$$,
  '23503',
  null,
  'a vote for an unknown dance is rejected'
);

select throws_ok(
  $$insert into public.dance_votes (recording_id, dance_slug)
    values ('00000000-0000-0000-0000-0000000000f1', 'test-cha-cha')$$,
  '23502',
  null,
  'a vote without a user (no auth.uid()) is rejected'
);

delete from public.recordings where id = '00000000-0000-0000-0000-0000000000f1';

select is(
  (select count(*)::int from public.dance_votes
    where recording_id = '00000000-0000-0000-0000-0000000000f1'),
  0,
  'deleting a recording deletes its votes'
);

select * from finish();
rollback;
