-- Tempo summary per recording, built from all of its measurements.
-- median_bpm: the median is robust against single octave errors (e.g. 88, 88, 89, 176 → 88.5).
-- meter: the most frequent non-null meter; null when no measurement knows it or when the top values tie.
-- Recordings without measurements have no row.
create view public.recording_tempo_summary
with (security_invoker = true)
as
with meter_ranks as (
  select
    recording_id,
    meter,
    rank() over (partition by recording_id order by count(*) desc) as rnk
  from public.measurements
  where recording_id is not null
    and meter is not null
  group by recording_id, meter
),
majority_meters as (
  select recording_id, min(meter) as meter
  from meter_ranks
  where rnk = 1
  group by recording_id
  having count(*) = 1
)
select
  m.recording_id,
  percentile_cont(0.5) within group (order by m.bpm) as median_bpm,
  mm.meter,
  count(*) as measurement_count
from public.measurements m
left join majority_meters mm on mm.recording_id = m.recording_id
where m.recording_id is not null
group by m.recording_id, mm.meter;
