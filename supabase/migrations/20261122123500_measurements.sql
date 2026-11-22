create table public.measurements (
  id uuid primary key default gen_random_uuid(),
  recording_id uuid references public.recordings on delete cascade,
  bpm numeric(5, 1) not null check (bpm between 40 and 260),
  meter public.meter_type,
  confidence numeric(3, 2) check (confidence between 0 and 1),
  source public.measurement_source not null,
  user_id uuid not null default auth.uid() references auth.users,
  created_at timestamptz not null default now()
);

create index measurements_recording_id_idx on public.measurements (recording_id);
