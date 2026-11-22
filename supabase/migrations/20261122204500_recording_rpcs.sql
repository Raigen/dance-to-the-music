-- RPCs for finding and creating recordings (T-209).
-- Both run as security invoker, so the caller's RLS policies apply (T-208):
-- authenticated users read all recordings and insert rows they created.
-- search_path is empty, so every object is schema-qualified.

-- Upper bounds for search_recordings (#102): a client cannot ask for an
-- unbounded number of rows or send a huge trigram query.
create function public.search_limits(out max_results int, out max_query_length int)
language sql
immutable
set search_path = ''
as $$
  select 50, 100;
$$;

-- Fuzzy search over "title artist". A recording matches when some part of it
-- is similar to the whole query (word similarity), which tolerates typos
-- ("mondschein walzr") and partial input. Best match first.
-- `q` is trimmed and cut to max_query_length; a blank query finds nothing.
-- `max` is clamped to 1..max_results.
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
      lower(left(btrim(q), l.max_query_length)) as query,
      least(greatest(coalesce(max, 20), 1), l.max_results) as row_limit
    from public.search_limits() l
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
-- Title, artist and version label are trimmed; a blank version label is null.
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
  v_isrc text := nullif(btrim(p_isrc), '');
  v_version_label text := nullif(btrim(p_version_label), '');
  v_id uuid;
begin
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
