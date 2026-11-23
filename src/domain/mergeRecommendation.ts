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

/** Scales the weights so they sum to 1, keeping insertion order for ties. */
function normalize(weights: Weights): Weights {
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return new Map();
  return new Map([...weights].map(([slug, weight]) => [slug, weight / total]));
}

function toCandidates(weights: Weights): Recommendation['candidates'] {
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
  const shares = normalize(new Map(db.map((score) => [score.slug, score.share])));
  const scores = normalize(new Map((measured ?? []).map((c) => [c.slug, c.score])));

  if (db.some((score) => score.verified) || scores.size === 0) {
    return { source: 'database', candidates: toCandidates(shares) };
  }
  if (shares.size === 0) {
    return { source: 'measurement', candidates: toCandidates(scores) };
  }

  const combined: Weights = new Map();
  for (const [slug, share] of shares) combined.set(slug, 0.5 * share);
  for (const [slug, score] of scores) combined.set(slug, (combined.get(slug) ?? 0) + 0.5 * score);
  return { source: 'combined', candidates: toCandidates(combined) };
}
