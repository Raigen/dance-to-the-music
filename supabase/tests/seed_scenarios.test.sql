-- Checks the demo data of supabase/seed.sql section 2 (T-211), one block per
-- scenario. Needs a seeded database (`npm run db:reset`).
begin;
select plan(21);

-- Demo recording id by ISRC suffix, e.g. pg_temp.demo(8) for DEDEM2600008.
create function pg_temp.demo(nn int)
returns uuid
language sql
stable
as $$
  select id from public.recordings where isrc = 'DEDEM26000' || lpad(nn::text, 2, '0');
$$;

-- General ------------------------------------------------------------------

select is(
  (select count(*)::int from auth.users where email like 'demo_@example.invalid'),
  6,
  'there are 6 demo users'
);

select is(
  (select count(*)::int from public.recordings where title like 'Demo: %' and artist like 'Demo: %'),
  21,
  'there are 21 demo recordings, all titles and artists marked "Demo:"'
);

select is_empty(
  $$select 1 from public.recordings
    where title like 'Demo: %' and isrc is not null and isrc !~ '^DEDEM26000[0-9]{2}$'$$,
  'every demo ISRC follows DEDEM26000NN'
);

-- A: clearly verified ------------------------------------------------------

select results_eq(
  $$select dance_slug from public.recording_dance_scores
    where verified and recording_id in (select pg_temp.demo(n) from generate_series(1, 5) n)
    order by recording_id$$,
  $$values ('slow-waltz'), ('viennese-waltz'), ('cha-cha'), ('jive'), ('discofox')$$,
  'A: Slow Waltz, Viennese Waltz, Cha-Cha, Jive and Discofox are each verified for one recording'
);

-- B: two dances fit --------------------------------------------------------

select results_eq(
  $$select recording_id, dance_slug from public.recording_dance_scores
    where recording_id in (pg_temp.demo(6), pg_temp.demo(7))
    order by recording_id, dance_slug$$,
  $$values (pg_temp.demo(6), 'cha-cha'), (pg_temp.demo(6), 'discofox'),
           (pg_temp.demo(7), 'cha-cha'), (pg_temp.demo(7), 'discofox')$$,
  'B: Cha-Cha and Discofox are both listed for each recording'
);

select is_empty(
  $$select 1 from public.recording_dance_scores
    where verified and recording_id in (pg_temp.demo(6), pg_temp.demo(7))$$,
  'B: neither dance is verified'
);

-- C: octave error ----------------------------------------------------------

select ok(
  (select max(bpm) >= 1.9 * min(bpm) from public.measurements where recording_id = pg_temp.demo(8))
  and (select max(bpm) >= 1.9 * min(bpm) from public.measurements where recording_id = pg_temp.demo(9)),
  'C: each recording has one measurement at about double or half the tempo'
);

select results_eq(
  $$select median_bpm from public.recording_tempo_summary
    where recording_id in (pg_temp.demo(8), pg_temp.demo(9))
    order by recording_id$$,
  $$values (88.5::double precision), (120::double precision)$$,
  'C: the median ignores the octave error (88.5 and 120 BPM)'
);

-- D: still uncertain -------------------------------------------------------

select results_eq(
  $$select count(distinct user_id)::int from public.dance_votes
    where recording_id in (select pg_temp.demo(n) from generate_series(10, 12) n)
    group by recording_id order by recording_id$$,
  $$values (1), (2), (2)$$,
  'D: the recordings have 1-2 votes'
);

select is_empty(
  $$select 1 from public.recording_dance_scores
    where verified and recording_id in (select pg_temp.demo(n) from generate_series(10, 12) n)$$,
  'D: no dance is verified'
);

-- E: measurements only -----------------------------------------------------

select is_empty(
  $$select 1 from public.dance_votes
    where recording_id in (select pg_temp.demo(n) from generate_series(13, 15) n)$$,
  'E: the recordings have no votes'
);

select is(
  (select count(*)::int from public.recording_tempo_summary
    where recording_id in (select pg_temp.demo(n) from generate_series(13, 15) n)),
  3,
  'E: each recording has a tempo summary for the rule engine'
);

-- F: new, no data ----------------------------------------------------------

select is_empty(
  $$select 1 from public.dance_votes where recording_id in (pg_temp.demo(16), pg_temp.demo(17))$$,
  'F: the recordings have no votes'
);

select is_empty(
  $$select 1 from public.measurements where recording_id in (pg_temp.demo(16), pg_temp.demo(17))$$,
  'F: the recordings have no measurements'
);

-- G: original and remix ----------------------------------------------------

select is(
  (select count(distinct id)::int from public.recordings
    where id in (pg_temp.demo(18), pg_temp.demo(19))
    group by title, artist),
  2,
  'G: original and remix are two recordings with the same title and artist'
);

select is(
  (select version_label from public.recordings where id = pg_temp.demo(19)),
  'Club Remix',
  'G: the remix carries a version label'
);

select isnt(
  (select median_bpm from public.recording_tempo_summary where recording_id = pg_temp.demo(18)),
  (select median_bpm from public.recording_tempo_summary where recording_id = pg_temp.demo(19)),
  'G: original and remix have different tempos'
);

-- H: without ISRC ----------------------------------------------------------

select is(
  (select count(*)::int from public.recordings where title like 'Demo: %' and isrc is null),
  2,
  'H: two demo recordings have no ISRC'
);

-- Search as a signed-in user, like the app does.
set local role authenticated;
set local request.jwt.claims to '{"sub": "de000000-0000-0000-0000-000000000001", "role": "authenticated", "is_anonymous": true}';

select ok(
  exists (select 1 from public.search_recordings('omas lieblingslied') where isrc is null),
  'H: "Omas Lieblingslied" is found by search'
);

select ok(
  exists (select 1 from public.search_recordings('garagenkombo') where isrc is null),
  'H: "Probenraum Aufnahme" is found by its artist'
);

select ok(
  exists (select 1 from public.search_recordings('Demo: Sommerregen')),
  'search finds demo recordings by their full title'
);

select * from finish();
rollback;
