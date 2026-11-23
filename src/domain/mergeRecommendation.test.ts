import { isVerified, mergeRecommendation, type DbDanceScore } from './mergeRecommendation';
import type { DanceCandidate } from './rankDances';

const measured = (slug: string, score: number): DanceCandidate => ({
  slug,
  score,
  matchedBpm: 120,
  octave: 1,
});

describe('mergeRecommendation', () => {
  it('uses the measurement alone when there are no votes, scaling scores to sum to 1', () => {
    const result = mergeRecommendation([], [measured('tango', 0.6), measured('cha-cha', 0.2)]);

    expect(result.source).toBe('measurement');
    expect(result.candidates).toEqual([
      { slug: 'tango', confidence: expect.closeTo(0.75) },
      { slug: 'cha-cha', confidence: expect.closeTo(0.25) },
    ]);
  });

  it('trusts the database alone once a dance is verified, ignoring the measurement', () => {
    const db: DbDanceScore[] = [
      { slug: 'slow-foxtrot', votes: 1, share: 0.2, verified: false },
      { slug: 'slow-waltz', votes: 4, share: 0.8, verified: true },
    ];

    const result = mergeRecommendation(db, [measured('viennese-waltz', 1)]);

    expect(result.source).toBe('database');
    expect(result.candidates).toEqual([
      { slug: 'slow-waltz', confidence: expect.closeTo(0.8) },
      { slug: 'slow-foxtrot', confidence: expect.closeTo(0.2) },
    ]);
  });

  it('averages vote share and normalized measurement score when nothing is verified', () => {
    const db: DbDanceScore[] = [
      { slug: 'tango', votes: 1, share: 0.5, verified: false },
      { slug: 'slow-foxtrot', votes: 1, share: 0.5, verified: false },
    ];
    // Normalized measurement: tango 0.75, cha-cha 0.25.
    const result = mergeRecommendation(db, [measured('tango', 0.6), measured('cha-cha', 0.2)]);

    expect(result.source).toBe('combined');
    expect(result.candidates).toEqual([
      { slug: 'tango', confidence: expect.closeTo(0.625) },
      { slug: 'slow-foxtrot', confidence: expect.closeTo(0.25) },
      { slug: 'cha-cha', confidence: expect.closeTo(0.125) },
    ]);
  });

  it.each<[string, DanceCandidate[] | null]>([
    ['no votes and no measurement', null],
    ['no votes and an empty measurement', []],
  ])('returns no candidates for %s', (_, measurement) => {
    expect(mergeRecommendation([], measurement)).toEqual({
      source: 'database',
      candidates: [],
    });
  });

  it('uses unverified votes alone when there is no measurement', () => {
    const db: DbDanceScore[] = [
      { slug: 'jive', votes: 1, share: 1 / 3, verified: false },
      { slug: 'quickstep', votes: 2, share: 2 / 3, verified: false },
    ];

    expect(mergeRecommendation(db, null)).toEqual({
      source: 'database',
      candidates: [
        { slug: 'quickstep', confidence: expect.closeTo(2 / 3) },
        { slug: 'jive', confidence: expect.closeTo(1 / 3) },
      ],
    });
  });

  it('keeps confidences summing to 1 when the shares it gets do not', () => {
    const db: DbDanceScore[] = [{ slug: 'samba', votes: 1, share: 0.4, verified: false }];

    const { candidates } = mergeRecommendation(db, [measured('rumba', 3), measured('samba', 1)]);

    const sum = candidates.reduce((total, candidate) => total + candidate.confidence, 0);
    expect(sum).toBeCloseTo(1, 5);
  });
  it('leaves out dances with zero weight', () => {
    const db: DbDanceScore[] = [
      { slug: 'jive', votes: 2, share: 1, verified: false },
      { slug: 'samba', votes: 0, share: 0, verified: false },
    ];

    const { candidates } = mergeRecommendation(db, null);

    expect(candidates.map((candidate) => candidate.slug)).toEqual(['jive']);
  });

  it('adds up repeated entries for the same dance instead of dropping one', () => {
    const result = mergeRecommendation(
      [],
      [measured('rumba', 0.2), measured('samba', 0.3), measured('rumba', 0.2)],
    );

    expect(result.candidates).toEqual([
      { slug: 'rumba', confidence: expect.closeTo(4 / 7, 5) },
      { slug: 'samba', confidence: expect.closeTo(3 / 7, 5) },
    ]);
  });

  it('keeps votes before measured dances when confidences tie', () => {
    const db: DbDanceScore[] = [{ slug: 'tango', votes: 1, share: 1, verified: false }];

    const { candidates } = mergeRecommendation(db, [measured('cha-cha', 1)]);

    expect(candidates.map((candidate) => candidate.slug)).toEqual(['tango', 'cha-cha']);
  });
});

describe('isVerified', () => {
  it.each([
    [3, 0.6, true],
    [10, 1, true],
    [2, 1, false],
    [3, 0.59, false],
  ])('%s votes at a share of %s → %s', (votes, share, expected) => {
    expect(isVerified(votes, share)).toBe(expected);
  });
});
