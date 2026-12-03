-- Seed data, loaded by `supabase db reset` (see [db.seed] in config.toml).

-- ---------------------------------------------------------------------------
-- Section 1: dances (T-210)
-- Mirrors DANCES in src/domain/dances.ts, same order and values.
-- src/domain/dances.seed.test.ts fails when the two drift apart.
-- Tempo values are TPM (bars per minute); null when no tempo is documented.
-- ---------------------------------------------------------------------------

insert into public.dances (slug, name_de, category, meter, beats_per_bar, tpm_min, tpm_max, tempo_source)
values
  ('slow-waltz', 'Langsamer Walzer', 'standard', 'triple', 3, 28, 30, 'WDSF (via Wikipedia)'),
  ('viennese-waltz', 'Wiener Walzer', 'standard', 'triple', 3, 58, 60, 'WDSF (via Wikipedia)'),
  ('tango', 'Tango', 'standard', 'duple', 4, 31, 33, 'WDSF (via Wikipedia)'),
  ('slow-foxtrot', 'Slowfox', 'standard', 'duple', 4, 28, 30, 'WDSF (via Wikipedia)'),
  ('quickstep', 'Quickstep', 'standard', 'duple', 4, 50, 52, 'WDSF (via Wikipedia)'),
  ('samba', 'Samba', 'latin', 'duple', 2, 50, 52, 'WDSF (via Wikipedia)'),
  ('cha-cha', 'Cha-Cha-Cha', 'latin', 'duple', 4, 30, 32, 'WDSF (via Wikipedia)'),
  ('rumba', 'Rumba', 'latin', 'duple', 4, 25, 27, 'WDSF (via Wikipedia)'),
  ('paso-doble', 'Paso Doble', 'latin', 'duple', 2, 60, 62, 'WDSF (via Wikipedia)'),
  ('jive', 'Jive', 'latin', 'duple', 4, 42, 44, 'WDSF (via Wikipedia)'),
  ('discofox', 'Discofox', 'social', 'duple', 4, null, null, 'not documented'),
  ('salsa', 'Salsa', 'social', 'duple', 4, null, null, 'not documented'),
  ('bachata', 'Bachata', 'social', 'duple', 4, null, null, 'not documented'),
  ('west-coast-swing', 'West Coast Swing', 'social', 'duple', 4, null, null, 'not documented')
on conflict (slug) do update set
  name_de = excluded.name_de,
  category = excluded.category,
  meter = excluded.meter,
  beats_per_bar = excluded.beats_per_bar,
  tpm_min = excluded.tpm_min,
  tpm_max = excluded.tpm_max,
  tempo_source = excluded.tempo_source;

-- ---------------------------------------------------------------------------
-- Section 2: demo data (T-211), for local development and the hosted E2E
-- test project (T-604). Never apply it to production.
-- All titles and artists are fictional and start with "Demo:"; ISRCs follow
-- DEDEM26000NN. Fixed ids (prefix de000000-) so the scenarios are easy to
-- reference and the section can run twice without duplicates.
-- supabase/tests/seed_scenarios.test.sql checks every scenario.
--
-- Scenarios (recordings by ISRC suffix):
--   A  01-05  clearly verified (3+ votes and a 0.6+ share for one dance)
--   B  06-07  two dances fit, neither verified
--   C  08-09  one octave error among the measurements, the median ignores it
--   D  10-12  still uncertain (1-2 votes)
--   E  13-15  measurements only, no votes: the rule engine recommends
--   F  16-17  new, no data at all: empty state
--   G  18-19  original and remix, same title, different ISRC and tempo
--   H  20-21  created manually without ISRC, findable via search
-- ---------------------------------------------------------------------------

-- Six demo voters. Rows in auth.users only exist in the local database and
-- the E2E test project.
insert into auth.users (id, aud, role, email, created_at, updated_at)
select
  ('de000000-0000-0000-0000-00000000000' || n)::uuid,
  'authenticated',
  'authenticated',
  'demo' || n || '@example.invalid',
  now(),
  now()
from generate_series(1, 6) as n
on conflict (id) do nothing;

insert into public.recordings (id, isrc, title, artist, version_label, duration_ms, created_by)
values
  -- A: clearly verified
  ('de000000-0000-0000-0001-000000000001', 'DEDEM2600001', 'Demo: Walzer im Morgenlicht', 'Demo: Salonorchester Abendrot', null, 192000, 'de000000-0000-0000-0000-000000000001'),
  ('de000000-0000-0000-0001-000000000002', 'DEDEM2600002', 'Demo: Kaiserball', 'Demo: Salonorchester Abendrot', null, 168000, 'de000000-0000-0000-0000-000000000001'),
  ('de000000-0000-0000-0001-000000000003', 'DEDEM2600003', 'Demo: Limonade am Pool', 'Demo: Los Ficticios', null, 201000, 'de000000-0000-0000-0000-000000000002'),
  ('de000000-0000-0000-0001-000000000004', 'DEDEM2600004', 'Demo: Rakete im Petticoat', 'Demo: The Imaginary Five', null, 154000, 'de000000-0000-0000-0000-000000000002'),
  ('de000000-0000-0000-0001-000000000005', 'DEDEM2600005', 'Demo: Lichter der Nacht', 'Demo: Discokugel', null, 215000, 'de000000-0000-0000-0000-000000000003'),
  -- B: two dances fit
  ('de000000-0000-0000-0001-000000000006', 'DEDEM2600006', 'Demo: Zwischen zwei Stühlen', 'Demo: Discokugel', null, 198000, 'de000000-0000-0000-0000-000000000003'),
  ('de000000-0000-0000-0001-000000000007', 'DEDEM2600007', 'Demo: Halb und halb', 'Demo: Los Ficticios', null, 187000, 'de000000-0000-0000-0000-000000000003'),
  -- C: octave error in the measurements
  ('de000000-0000-0000-0001-000000000008', 'DEDEM2600008', 'Demo: Doppelt gezählt', 'Demo: Salonorchester Abendrot', null, 205000, 'de000000-0000-0000-0000-000000000004'),
  ('de000000-0000-0000-0001-000000000009', 'DEDEM2600009', 'Demo: Halbe Sachen', 'Demo: Discokugel', null, 222000, 'de000000-0000-0000-0000-000000000004'),
  -- D: still uncertain
  ('de000000-0000-0000-0001-000000000010', 'DEDEM2600010', 'Demo: Vielleicht Rumba', 'Demo: Los Ficticios', null, 233000, 'de000000-0000-0000-0000-000000000004'),
  ('de000000-0000-0000-0001-000000000011', 'DEDEM2600011', 'Demo: Fast entschieden', 'Demo: Tangoquartett Nebel', null, 176000, 'de000000-0000-0000-0000-000000000005'),
  ('de000000-0000-0000-0001-000000000012', 'DEDEM2600012', 'Demo: Wer weiß', 'Demo: The Imaginary Five', null, 149000, 'de000000-0000-0000-0000-000000000005'),
  -- E: measurements only
  ('de000000-0000-0000-0001-000000000013', 'DEDEM2600013', 'Demo: Nur gemessen', 'Demo: Discokugel', null, 210000, 'de000000-0000-0000-0000-000000000005'),
  ('de000000-0000-0000-0001-000000000014', 'DEDEM2600014', 'Demo: Wirbelwind', 'Demo: Salonorchester Abendrot', null, 161000, 'de000000-0000-0000-0000-000000000006'),
  ('de000000-0000-0000-0001-000000000015', 'DEDEM2600015', 'Demo: Getippt statt gezählt', 'Demo: Tangoquartett Nebel', null, 189000, 'de000000-0000-0000-0000-000000000006'),
  -- F: new, no data
  ('de000000-0000-0000-0001-000000000016', 'DEDEM2600016', 'Demo: Ganz neu', 'Demo: Unbekannte Größe', null, 180000, 'de000000-0000-0000-0000-000000000006'),
  ('de000000-0000-0000-0001-000000000017', 'DEDEM2600017', 'Demo: Noch niemand getanzt', 'Demo: Unbekannte Größe', null, 240000, 'de000000-0000-0000-0000-000000000006'),
  -- G: original and remix
  ('de000000-0000-0000-0001-000000000018', 'DEDEM2600018', 'Demo: Sommerregen', 'Demo: Wolkenband', null, 226000, 'de000000-0000-0000-0000-000000000001'),
  ('de000000-0000-0000-0001-000000000019', 'DEDEM2600019', 'Demo: Sommerregen', 'Demo: Wolkenband', 'Club Remix', 264000, 'de000000-0000-0000-0000-000000000001'),
  -- H: created manually, without ISRC
  ('de000000-0000-0000-0001-000000000020', null, 'Demo: Omas Lieblingslied', 'Demo: Hauskapelle Sonnenschein', null, null, 'de000000-0000-0000-0000-000000000002'),
  ('de000000-0000-0000-0001-000000000021', null, 'Demo: Probenraum Aufnahme', 'Demo: Garagenkombo', 'Live', null, 'de000000-0000-0000-0000-000000000005')
on conflict (id) do nothing;

-- Votes: users first_user..last_user each vote for dance_slug on recording NN.
-- A temporary helper, dropped with the seed session.
create function pg_temp.demo_votes(nn int, dance_slug text, first_user int, last_user int)
returns void
language sql
as $$
  insert into public.dance_votes (recording_id, dance_slug, user_id)
  select
    ('de000000-0000-0000-0001-0000000000' || lpad(nn::text, 2, '0'))::uuid,
    dance_slug,
    ('de000000-0000-0000-0000-00000000000' || u)::uuid
  from generate_series(first_user, last_user) as u
  on conflict on constraint dance_votes_recording_user_dance_key do nothing;
$$;

-- A: one dance with at least 3 votes and a share of at least 0.6
select pg_temp.demo_votes(1, 'slow-waltz', 1, 4);
select pg_temp.demo_votes(2, 'viennese-waltz', 1, 5);
select pg_temp.demo_votes(3, 'cha-cha', 1, 3);
select pg_temp.demo_votes(3, 'rumba', 4, 4);
select pg_temp.demo_votes(4, 'jive', 2, 6);
select pg_temp.demo_votes(5, 'discofox', 1, 6);
-- B: both dances have enough votes, but neither reaches a 0.6 share.
-- 06 ties 3/3; on 07 users 3 and 4 vote for both dances (4/7 and 3/7).
select pg_temp.demo_votes(6, 'cha-cha', 1, 3);
select pg_temp.demo_votes(6, 'discofox', 4, 6);
select pg_temp.demo_votes(7, 'cha-cha', 1, 4);
select pg_temp.demo_votes(7, 'discofox', 3, 5);
-- D: too few votes
select pg_temp.demo_votes(10, 'rumba', 1, 1);
select pg_temp.demo_votes(11, 'tango', 2, 3);
select pg_temp.demo_votes(12, 'quickstep', 4, 4);
select pg_temp.demo_votes(12, 'jive', 5, 5);

-- Measurements: id suffix MMNN = measurement MM of recording NN.
insert into public.measurements (id, recording_id, bpm, meter, confidence, source, user_id)
select
  ('de000000-0000-0000-0002-0000' || lpad(mm::text, 2, '0') || lpad(nn::text, 2, '0') || '0000')::uuid,
  ('de000000-0000-0000-0001-0000000000' || lpad(nn::text, 2, '0'))::uuid,
  bpm,
  meter::public.meter_type,
  confidence,
  source::public.measurement_source,
  ('de000000-0000-0000-0000-00000000000' || u)::uuid
from (values
  -- A
  (1, 1, 87.0, 'triple', 0.91, 'device', 1),
  (2, 1, 88.0, 'triple', 0.88, 'device', 2),
  (1, 2, 177.0, 'triple', 0.86, 'device', 1),
  (1, 3, 124.0, 'duple', 0.93, 'device', 2),
  (2, 3, 123.0, null, null, 'tap', 3),
  (1, 4, 172.0, 'duple', 0.84, 'device', 2),
  (1, 5, 126.0, 'duple', 0.95, 'device', 3),
  -- B: a tempo that fits both Cha-Cha and Discofox
  (1, 6, 124.0, 'duple', 0.90, 'device', 3),
  (1, 7, 125.0, 'duple', 0.82, 'device', 4),
  -- C: one measurement counted double (or half) the tempo
  (1, 8, 88.0, 'triple', 0.90, 'device', 1),
  (2, 8, 89.0, 'triple', 0.85, 'device', 2),
  (3, 8, 88.0, null, null, 'tap', 3),
  (4, 8, 176.0, 'triple', 0.55, 'device', 4),
  (1, 9, 120.0, 'duple', 0.92, 'device', 1),
  (2, 9, 121.0, 'duple', 0.87, 'device', 2),
  (3, 9, 60.0, 'duple', 0.48, 'device', 3),
  (4, 9, 120.0, null, null, 'tap', 4),
  -- E
  (1, 13, 122.0, 'duple', 0.89, 'device', 5),
  (2, 13, 123.0, 'duple', 0.91, 'device', 6),
  (1, 14, 176.0, 'triple', 0.83, 'device', 5),
  (1, 15, 104.0, null, null, 'tap', 6),
  -- G: the remix is faster than the original
  (1, 18, 96.0, 'duple', 0.90, 'device', 1),
  (2, 18, 97.0, 'duple', 0.86, 'device', 2),
  (1, 19, 128.0, 'duple', 0.92, 'device', 1),
  (2, 19, 128.0, null, null, 'tap', 3)
) as m (mm, nn, bpm, meter, confidence, source, u)
on conflict (id) do nothing;
