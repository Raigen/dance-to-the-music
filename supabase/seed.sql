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
