import { DANCES, type Dance } from './dances';
import { rankDances } from './rankDances';
import { MAX_PLAUSIBLE_BPM, MIN_PLAUSIBLE_BPM } from './tempo';

const slugs = (bpm: number, meter: 'triple' | 'duple' | 'unknown') =>
  rankDances({ bpm, meter }).map((candidate) => candidate.slug);

describe('rankDances', () => {
  it.each([
    [87, 'triple', 'slow-waltz'],
    [177, 'triple', 'viennese-waltz'],
    [120, 'duple', 'slow-foxtrot'],
  ] as const)('ranks first for %d BPM in %s meter: %s', (bpm, meter, slug) => {
    expect(slugs(bpm, meter)[0]).toBe(slug);
  });

  it('finds Viennese Waltz when the analyzer measured half the tempo (88 instead of 176 BPM)', () => {
    const viennese = rankDances({ bpm: 88, meter: 'triple' }).find(
      (candidate) => candidate.slug === 'viennese-waltz',
    );
    expect(viennese).toMatchObject({ octave: 2, matchedBpm: 176 });
  });

  it('ranks Tango and Cha-Cha both in the top 3 for 128 BPM duple (intentional tie)', () => {
    const [first, second] = rankDances({ bpm: 128, meter: 'duple' });
    expect([first?.slug, second?.slug]).toEqual(expect.arrayContaining(['tango', 'cha-cha']));
    expect(first?.score).toBe(second?.score);
  });

  it('penalizes a dance whose meter differs from the measured meter', () => {
    const jiveScore = (meter: 'triple' | 'unknown') =>
      rankDances({ bpm: 87, meter }).find((candidate) => candidate.slug === 'jive')?.score;
    // 87 BPM doubled is 174 BPM = 43.5 TPM, inside the Jive range, at the octave factor 0.6.
    expect(jiveScore('unknown')).toBeCloseTo(0.6);
    expect(jiveScore('triple')).toBeCloseTo(0.12);
  });

  it('scores tempi just outside a range lower, falling to zero 4 TPM away', () => {
    const rumbaOnly = DANCES.filter((dance) => dance.slug === 'rumba');
    // Rumba is 25–27 TPM at 4 beats per bar: 112 BPM = 28 TPM is 1 TPM above the range.
    expect(rankDances({ bpm: 112, meter: 'duple' }, rumbaOnly)[0]?.score).toBeCloseTo(0.75);
    // 124 BPM = 31 TPM is exactly 4 TPM above the range; half and double are far off.
    expect(rankDances({ bpm: 124, meter: 'duple' }, rumbaOnly)).toEqual([]);
  });

  it('returns an empty result for 300 BPM', () => {
    expect(rankDances({ bpm: 300, meter: 'duple' })).toEqual([]);
    expect(rankDances({ bpm: 300, meter: 'triple' })).toEqual([]);
  });

  it('never ranks social dances', () => {
    const social = new Set(DANCES.filter((d) => d.category === 'social').map((d) => d.slug));
    for (let bpm = MIN_PLAUSIBLE_BPM; bpm <= MAX_PLAUSIBLE_BPM; bpm += 1) {
      for (const candidate of rankDances({ bpm, meter: 'unknown' }, DANCES, DANCES.length)) {
        expect(social.has(candidate.slug)).toBe(false);
      }
    }
  });

  it('suggests at least one dance for every plausible tempo, thanks to the octave search', () => {
    for (let bpm = MIN_PLAUSIBLE_BPM; bpm <= MAX_PLAUSIBLE_BPM; bpm += 0.5) {
      expect(rankDances({ bpm, meter: 'unknown' }).length).toBeGreaterThan(0);
    }
  });

  it('returns the top 3 by default, sorted by score, and honors `limit`', () => {
    // At 128 BPM four dances are in reach: Tango, Cha-Cha (1.0), Slow Foxtrot, Paso Doble (0.5).
    const candidates = rankDances({ bpm: 128, meter: 'unknown' });
    expect(candidates.map((candidate) => candidate.score)).toEqual([1, 1, 0.5]);
    expect(rankDances({ bpm: 128, meter: 'unknown' }, DANCES, 1)).toHaveLength(1);
  });

  it('ignores dances without a tempo range', () => {
    const noTempo: Dance = { ...DANCES[0]!, slug: 'no-tempo', tpmMin: null, tpmMax: null };
    expect(rankDances({ bpm: 87, meter: 'triple' }, [noTempo])).toEqual([]);
  });
});
