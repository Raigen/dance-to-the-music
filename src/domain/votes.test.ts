import type { DbDanceScore } from './mergeRecommendation';
import { applyVote } from './votes';

function score(slug: string, votes: number, share: number, verified = false): DbDanceScore {
  return { slug, votes, share, verified };
}

describe('applyVote', () => {
  it('adds a first vote for a dance', () => {
    expect(applyVote([], 'jive', 1)).toEqual([score('jive', 1, 1)]);
  });

  it('adds a vote to a dance that has votes and recomputes all shares', () => {
    const before = [score('tango', 1, 0.5), score('jive', 1, 0.5)];

    expect(applyVote(before, 'tango', 1)).toEqual([
      score('tango', 2, 2 / 3),
      score('jive', 1, 1 / 3),
    ]);
  });

  it('appends a dance that had no votes', () => {
    const after = applyVote([score('tango', 2, 1)], 'jive', 1);

    expect(after.map((s) => s.slug)).toEqual(['tango', 'jive']);
    expect(after[1]).toEqual(score('jive', 1, 1 / 3));
  });

  it('drops a dance whose last vote is withdrawn', () => {
    const before = [score('tango', 2, 2 / 3), score('jive', 1, 1 / 3)];

    expect(applyVote(before, 'jive', -1)).toEqual([score('tango', 2, 1)]);
  });

  it('marks a dance verified once it reaches the thresholds', () => {
    const after = applyVote([score('tango', 2, 1)], 'tango', 1);

    expect(after).toEqual([score('tango', 3, 1, true)]);
  });

  it('takes the verified flag away when a withdrawal drops below the thresholds', () => {
    const after = applyVote([score('tango', 3, 1, true)], 'tango', -1);

    expect(after).toEqual([score('tango', 2, 1)]);
  });

  it('ignores withdrawing a vote for a dance without votes', () => {
    const before = [score('tango', 1, 1)];

    expect(applyVote(before, 'jive', -1)).toEqual(before);
  });

  it('does not change the input', () => {
    const before = [score('tango', 1, 1)];
    applyVote(before, 'tango', 1);

    expect(before).toEqual([score('tango', 1, 1)]);
  });
});
