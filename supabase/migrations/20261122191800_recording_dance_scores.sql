-- A dance counts as verified for a recording when at least min_votes users
-- voted for it and it holds at least min_share of all votes of the recording.
-- Must stay identical to the thresholds in src/domain (T-105).
create function public.verification_thresholds(out min_votes int, out min_share numeric)
language sql
immutable
as $$
  select 3, 0.6;
$$;

-- security_invoker so the caller's RLS applies. This assumes callers may read
-- all rows of dance_votes (T-208: select for authenticated); if they could only
-- see their own votes, votes and share would be computed from those alone.
create view public.recording_dance_scores
with (security_invoker = true)
as
with counts as (
  select recording_id, dance_slug, count(*)::int as votes
  from public.dance_votes
  group by recording_id, dance_slug
),
shares as (
  select
    recording_id,
    dance_slug,
    votes,
    votes::numeric / sum(votes) over (partition by recording_id) as share
  from counts
)
select
  s.recording_id,
  s.dance_slug,
  s.votes,
  s.share,
  s.votes >= t.min_votes and s.share >= t.min_share as verified
from shares s
cross join public.verification_thresholds() t;
