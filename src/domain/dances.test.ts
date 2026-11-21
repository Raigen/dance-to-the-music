import { DANCES } from './dances';

describe('DANCES', () => {
  it('contains the 14 dances of the ticket plan', () => {
    expect(DANCES.map((dance) => dance.slug)).toEqual([
      'slow-waltz',
      'viennese-waltz',
      'tango',
      'slow-foxtrot',
      'quickstep',
      'samba',
      'cha-cha',
      'rumba',
      'paso-doble',
      'jive',
      'discofox',
      'salsa',
      'bachata',
      'west-coast-swing',
    ]);
  });

  it.each([
    ['slow-waltz', 3, 28, 30],
    ['viennese-waltz', 3, 58, 60],
    ['tango', 4, 31, 33],
    ['slow-foxtrot', 4, 28, 30],
    ['quickstep', 4, 50, 52],
    ['samba', 2, 50, 52],
    ['cha-cha', 4, 30, 32],
    ['rumba', 4, 25, 27],
    ['paso-doble', 2, 60, 62],
    ['jive', 4, 42, 44],
    ['discofox', 4, null, null],
    ['salsa', 4, null, null],
    ['bachata', 4, null, null],
    ['west-coast-swing', 4, null, null],
  ])('has the ticket values for %s', (slug, beatsPerBar, tpmMin, tpmMax) => {
    expect(DANCES.find((dance) => dance.slug === slug)).toMatchObject({
      beatsPerBar,
      tpmMin,
      tpmMax,
    });
  });

  it('has unique slugs', () => {
    const slugs = DANCES.map((dance) => dance.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('uses kebab-case slugs', () => {
    for (const dance of DANCES) {
      expect(dance.slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it('sets tpmMin and tpmMax both or neither', () => {
    for (const dance of DANCES) {
      expect(dance.tpmMin === null).toBe(dance.tpmMax === null);
    }
  });

  it('has positive tempo ranges with tpmMin <= tpmMax', () => {
    for (const { tpmMin, tpmMax } of DANCES) {
      if (tpmMin === null || tpmMax === null) continue;
      expect(tpmMin).toBeGreaterThan(0);
      expect(tpmMin).toBeLessThanOrEqual(tpmMax);
    }
  });

  it('gives every competition dance a documented tempo', () => {
    const competitionDances = DANCES.filter((dance) => dance.category !== 'social');
    expect(competitionDances).toHaveLength(10);
    for (const dance of competitionDances) {
      expect(dance.tpmMin).not.toBeNull();
    }
  });

  it('matches meter to beats per bar', () => {
    for (const dance of DANCES) {
      if (dance.meter === 'triple') expect(dance.beatsPerBar).toBe(3);
      else expect(dance.beatsPerBar).not.toBe(3);
    }
  });

  it('names a tempo source and a German name for every dance', () => {
    for (const dance of DANCES) {
      expect(dance.nameDe.trim()).not.toBe('');
      expect(dance.tempoSource.trim()).not.toBe('');
    }
  });
});
