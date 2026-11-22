create extension if not exists pg_trgm with schema extensions;

create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  isrc text check (isrc ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'),
  fingerprint text,
  title text not null,
  artist text not null,
  version_label text,
  duration_ms int,
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create unique index recordings_isrc_key on public.recordings (isrc) where isrc is not null;

create index recordings_title_artist_trgm_idx on public.recordings
  using gin (lower(title || ' ' || artist) extensions.gin_trgm_ops);
