import { isVerified, type DbDanceScore } from './mergeRecommendation';

/**
 * The vote tally after one user adds (`+1`) or withdraws (`-1`) a vote for
 * `slug`, as the `recording_dance_scores` view would return it: shares and
 * the verified flag are recomputed, dances without votes are dropped.
 * Used for optimistic updates until the real tally is refetched.
 */
export function applyVote(
  scores: readonly DbDanceScore[],
  slug: string,
  delta: 1 | -1,
): DbDanceScore[] {
  const known = scores.some((score) => score.slug === slug);
  const counted = [
    ...scores.map((score) => (score.slug === slug ? { slug, votes: score.votes + delta } : score)),
    ...(known ? [] : [{ slug, votes: delta }]),
  ].filter((score) => score.votes > 0);
  const total = counted.reduce((sum, score) => sum + score.votes, 0);
  return counted.map(({ slug: dance, votes }) => {
    const share = votes / total;
    return { slug: dance, votes, share, verified: isVerified(votes, share) };
  });
}
