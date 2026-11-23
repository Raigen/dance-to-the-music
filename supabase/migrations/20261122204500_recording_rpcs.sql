-- RPCs for finding and creating recordings (T-209).
-- Both run as security invoker, so the caller's RLS policies apply (T-208):
-- authenticated users read all recordings and insert rows they created.
-- search_path is empty, so every object is schema-qualified.

-- Fuzzy search over "title artist". A recording matches when some part of it
-- is similar to the whole query (word similarity), which tolerates typos
-- ("mondschein walzr") and partial input. Best match first.
-- Limits (#102), so a client cannot ask for unbounded rows or send a huge
-- trigram query: `q` is trimmed and cut to 100 characters, `max` is clamped
-- to 1..50. A blank query finds nothing.
create function public.search_recordings(q text, max int default 20)
returns setof public.recordings
language sql
stable
security invoker
set search_path = ''
set pg_trgm.word_similarity_threshold = 0.5
as $$
  with params as (
    select
      lower(left(btrim(q), 100)) as query,
      least(greatest(coalesce(max, 20), 1), 50) as row_limit
  )
  select r.*
  from public.recordings r, params p
  where p.query <> ''
    and p.query operator(extensions.<%) lower(r.title || ' ' || r.artist)
  order by
    extensions.word_similarity(p.query, lower(r.title || ' ' || r.artist)) desc,
    r.title,
    r.artist,
    r.id
  limit (select row_limit from params);
$$;

-- Returns the id of the recording described by the arguments, creating it if
-- there is none. Matching, in this order:
--   1. a recording with the same ISRC;
--   2. a recording with the same lower(title), lower(artist) and version_label
--      (null equals null) whose ISRC is unknown or equal, so two recordings
--      with different ISRCs are never merged;
--   3. otherwise a new recording, created by the caller.
-- Input (#102): title, artist and version label are trimmed, a blank version
-- label is null and the ISRC is upper-cased. A blank title or artist, a title
-- or artist over 200 characters or a version label over 100 characters raises
-- invalid_parameter_value (22023). A malformed ISRC fails the table's CHECK.
-- A title/artist match does not add the given ISRC to the existing row
-- (updates are not allowed, T-208).
create function public.upsert_recording(
  p_title text,
  p_artist text,
  p_isrc text default null,
  p_version_label text default null
)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_title text := btrim(p_title);
  v_artist text := btrim(p_artist);
  v_isrc text := upper(nullif(btrim(p_isrc), ''));
  v_version_label text := nullif(btrim(p_version_label), '');
  v_id uuid;
begin
  if coalesce(v_title, '') = '' or coalesce(v_artist, '') = '' then
    raise exception 'title and artist must not be blank' using errcode = '22023';
  end if;
  if char_length(v_title) > 200 or char_length(v_artist) > 200 then
    raise exception 'title and artist must be at most 200 characters' using errcode = '22023';
  end if;
  if char_length(v_version_label) > 100 then
    raise exception 'version label must be at most 100 characters' using errcode = '22023';
  end if;

  if v_isrc is not null then
    select id into v_id from public.recordings where isrc = v_isrc;
    if found then
      return v_id;
    end if;
  end if;

  select id into v_id
  from public.recordings
  where lower(title) = lower(v_title)
    and lower(artist) = lower(v_artist)
    and version_label is not distinct from v_version_label
    and (isrc is null or v_isrc is null or isrc = v_isrc)
  order by created_at, id
  limit 1;
  if found then
    return v_id;
  end if;

  begin
    insert into public.recordings (isrc, title, artist, version_label, created_by)
    values (v_isrc, v_title, v_artist, v_version_label, (select auth.uid()))
    returning id into v_id;
  exception when unique_violation then
    -- Another caller created the same ISRC concurrently: use that row.
    -- Without an ISRC there is no unique key, so two concurrent calls with
    -- the same title, artist and version can still create two rows. The
    -- ticket accepts this; duplicates can be merged later.
    select id into v_id from public.recordings where isrc = v_isrc;
  end;

  return v_id;
end;
$$;

-- Only signed-in users (including anonymous sign-ins) may call these;
-- for anon they could only fail or return nothing anyway.
revoke execute on function public.search_recordings(text, int) from public, anon;
revoke execute on function public.upsert_recording(text, text, text, text) from public, anon;
grant execute on function public.search_recordings(text, int) to authenticated;
grant execute on function public.upsert_recording(text, text, text, text) to authenticated;
