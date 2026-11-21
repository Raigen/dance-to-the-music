create type public.meter_type as enum ('triple', 'duple');

create type public.dance_category as enum ('standard', 'latin', 'social');

create type public.measurement_source as enum ('device', 'tap', 'import');

create table public.dances (
  slug text primary key,
  name_de text not null,
  category public.dance_category not null,
  meter public.meter_type not null,
  beats_per_bar smallint not null check (beats_per_bar in (2, 3, 4)),
  tpm_min numeric,
  tpm_max numeric,
  tempo_source text not null,
  constraint dances_meter_beats_check check (
    (meter = 'triple' and beats_per_bar = 3)
    or (meter = 'duple' and beats_per_bar in (2, 4))
  ),
  constraint dances_tpm_range_check check (
    (tpm_min is null and tpm_max is null)
    or (tpm_min is not null and tpm_max is not null and tpm_min > 0 and tpm_min <= tpm_max)
  )
);
