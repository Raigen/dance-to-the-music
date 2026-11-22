create table public.dance_votes (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid not null references public.recordings on delete cascade,
  dance_slug text not null references public.dances,
  user_id uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now(),
  constraint dance_votes_recording_user_dance_key unique (recording_id, user_id, dance_slug)
);
