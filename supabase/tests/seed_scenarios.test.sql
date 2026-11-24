-- Checks the demo data of supabase/seed.sql section 2 (T-211), one block per
-- scenario. Needs a seeded database (`npm run db:reset`).
-- The rule engine itself is covered by src/domain/rankDances.test.ts; here we
-- only check that the data each scenario needs is there.
begin;
select plan(19);

-- Demo recording id by ISRC suffix, e.g. pg_temp.demo(8) for DEDEM2600008.
create function pg_temp.demo(nn int)
returns uuid
language sql
stable
as $$
  select id from public.recordings where isrc = 'DEDEM26000' || lpad(nn::text, 2, '0');
$$;

-- Rules for all demo data -------------------------------------------------

select is_empty(
  $$select 1 from public.recordings
    where (title like 'Demo: %') <> (artist like 'Demo: %')$$,
  'demo recordings mark both title and artist as "Demo:"'
);

select is_empty(
  $$select 1 from public.recordings
    where title like 'Demo: %' and isrc is not null and isrc !~ '^DEDEM26000[0-9]{2}$'$$,
  'every demo ISRC follows DEDEM26000NN'
);

-- A: clearly verified ------------------------------------------------------

select set_eq(
  $$select recording_id, dance_slug from public.recording_dance_scores where verified$$
  || $$ and recording_id in (select pg_temp.demo(n) from generate_series(1, 5) n)$$,
  $$values (pg_temp.demo(1), 'slow-waltz'), (pg_temp.demo(2), 'viennese-waltz'),
           (pg_temp.demo(3), 'cha-cha'), (pg_temp.demo(4), 'jive'), (pg_temp.demo(5), 'discofox')$$,
  'A: each recording has exactly its one verified dance'
);

-- B: two dances fit --------------------------------------------------------

select set_eq(
  $$select recording_id, dance_slug from public.recording_dance_scores
    where recording_id in (pg_temp.demo(6), pg_temp.demo(7))$$,
  $$values (pg_temp.demo(6), 'cha-cha'), (pg_temp.demo(6), 'discofox'),
           (pg_temp.demo(7), 'cha-cha'), (pg_temp.demo(7), 'discofox')$$,
  'B: Cha-Cha and Discofox are both listed for each recording'
);

select is_empty(
  $$select 1 from public.recording_dance_scores
    where recording_id in (pg_temp.demo(6), pg_temp.demo(7))
      and (votes < (select min_votes from public.verification_thresholds()) or verified)$$,
  'B: both dances have enough votes, yet neither is verified'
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
  $$select r.n, count(distinct v.user_id)::int between 1 and 2
    from generate_series(10, 12) r(n)
    left join public.dance_votes v on v.recording_id = pg_temp.demo(r.n)
    group by r.n order by r.n$$,
  $$values (10, true), (11, true), (12, true)$$,
  'D: each recording has votes from 1-2 users'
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

select results_eq(
  $$select r.n, s.median_bpm is not null
    from generate_series(13, 15) r(n)
    left join public.recording_tempo_summary s on s.recording_id = pg_temp.demo(r.n)
    order by r.n$$,
  $$values (13, true), (14, true), (15, true)$$,
  'E: each recording has a median tempo for the rule engine'
);

-- F: new, no data ----------------------------------------------------------

select ok(
  pg_temp.demo(16) is not null and pg_temp.demo(17) is not null,
  'F: the recordings exist'
);

select is_empty(
  $$select 1 from public.dance_votes where recording_id in (pg_temp.demo(16), pg_temp.demo(17))
    union all
    select 1 from public.measurements where recording_id in (pg_temp.demo(16), pg_temp.demo(17))$$,
  'F: the recordings have no votes and no measurements'
);

-- G: original and remix ----------------------------------------------------

select ok(
  (select o.title = r.title and o.artist = r.artist
      and o.isrc <> r.isrc
      and o.version_label is distinct from r.version_label
    from public.recordings o, public.recordings r
    where o.id = pg_temp.demo(18) and r.id = pg_temp.demo(19)),
  'G: original and remix share title and artist but differ in ISRC and version label'
);

select ok(
  (select abs(o.median_bpm - r.median_bpm) >= 10
    from public.recording_tempo_summary o, public.recording_tempo_summary r
    where o.recording_id = pg_temp.demo(18) and r.recording_id = pg_temp.demo(19)),
  'G: original and remix have clearly different tempos, so they get separate recommendations'
);

-- H: without ISRC ----------------------------------------------------------

select ok(
  (select count(*) >= 2 from public.recordings where title like 'Demo: %' and isrc is null),
  'H: at least two demo recordings have no ISRC'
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

select is_empty(
  $$select 1 from public.recordings r
    where r.title like 'Demo: %' and r.isrc is null
      and not exists (select 1 from public.search_recordings(r.title) s where s.id = r.id)$$,
  'H: every demo recording without ISRC is found by its title'
);

select * from finish();
rollback;
