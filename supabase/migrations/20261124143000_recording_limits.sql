-- #102: the database is the only place every write path passes through (the
-- app's zod schema runs on the client, and `recordings_insert_own` allows a
-- direct REST insert), so it bounds what a recording may hold. The limits
-- match `upsert_recording` and `recordingInputSchema` in src/api/recordings.ts.
-- `char_length` counts characters; whitespace counts too, so padding cannot
-- smuggle a longer value past the check. "Not blank" means at least one
-- non-whitespace character (`btrim` would only strip spaces, not tabs or
-- line breaks, which zod's `.trim()` does strip).
alter table public.recordings
  add constraint recordings_title_check
    check (title ~ '\S' and char_length(title) <= 200),
  add constraint recordings_artist_check
    check (artist ~ '\S' and char_length(artist) <= 200),
  -- Blank means "no version" and is stored as null (as `upsert_recording` does).
  add constraint recordings_version_label_check
    check (version_label ~ '\S' and char_length(version_label) <= 100),
  -- Room for a Chromaprint fingerprint of a full track, base64 encoded.
  add constraint recordings_fingerprint_check
    check (char_length(fingerprint) between 1 and 10000),
  -- At most one hour.
  add constraint recordings_duration_ms_check
    check (duration_ms between 1 and 3600000);
