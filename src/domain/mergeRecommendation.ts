import type { DanceCandidate } from './rankDances';

/**
 * A dance counts as verified for a recording when at least this many users voted for it ...
 * Must stay identical to `public.verification_thresholds()` (migration for T-207).
 */
export const VERIFIED_MIN_VOTES = 3;
/** ... and it holds at least this share of all votes of the recording. */
export const VERIFIED_MIN_SHARE = 0.6;

/** Mirrors the `verified` column of the `recording_dance_scores` view. */
export function isVerified(votes: number, share: number): boolean {
  return votes >= VERIFIED_MIN_VOTES && share >= VERIFIED_MIN_SHARE;
}

/** One dance's votes for a recording, as the `recording_dance_scores` view returns them. */
export interface DbDanceScore {
  slug: string;
  votes: number;
  /** This dance's fraction of all votes for the recording (0–1). */
  share: number;
  verified: boolean;
}

export interface Recommendation {
  source: 'database' | 'measurement' | 'combined';
  /** Sorted by confidence, descending; confidences sum to 1 unless the list is empty. */
  candidates: { slug: string; confidence: number }[];
}

type Weights = Map<string, number>;

/**
 * Adds up the weight per dance (repeated slugs count together), drops dances without weight
 * and scales the rest to sum to 1, keeping first-seen order for ties.
 */
function normalize(entries: Iterable<[string, number]>): Weights {
  const weights: Weights = new Map();
  for (const [slug, weight] of entries) weights.set(slug, (weights.get(slug) ?? 0) + weight);
  for (const [slug, weight] of weights) if (weight <= 0) weights.delete(slug);
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
  return new Map([...weights].map(([slug, weight]) => [slug, weight / total]));
}

function toCandidates(weights: Iterable<[string, number]>): Recommendation['candidates'] {
  return [...normalize(weights)]
    .map(([slug, confidence]) => ({ slug, confidence }))
    .sort((a, b) => b.confidence - a.confidence);
}

/**
 * Combines the community votes for a recording with the dances ranked from its measured tempo.
 * A verified vote wins outright; otherwise vote share and measurement score count half each.
 */
export function mergeRecommendation(
  db: DbDanceScore[],
  measured: DanceCandidate[] | null,
): Recommendation {
  const shares = normalize(db.map((score) => [score.slug, score.share]));
  const scores = normalize((measured ?? []).map((c) => [c.slug, c.score]));

  if (db.some((score) => score.verified) || scores.size === 0) {
    return { source: 'database', candidates: toCandidates(shares) };
  }
  if (shares.size === 0) {
    return { source: 'measurement', candidates: toCandidates(scores) };
  }

  const combined = [...shares, ...scores].map(([slug, weight]): [string, number] => [
    slug,
    0.5 * weight,
  ]);
  return { source: 'combined', candidates: toCandidates(combined) };
}
