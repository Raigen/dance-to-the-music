import { bpmToTpm, isPlausibleBpm, roundBpm, tpmToBpm } from './tempo';

describe('bpmToTpm', () => {
  it.each([
    [87, 3, 29],
    [128, 4, 32],
    [104, 2, 52],
    [100, 4, 25],
  ] as const)('converts %d BPM with %d beats per bar to %d TPM', (bpm, beatsPerBar, tpm) => {
    expect(bpmToTpm(bpm, beatsPerBar)).toBe(tpm);
  });

  it('keeps fractional bars per minute', () => {
    expect(bpmToTpm(90, 4)).toBe(22.5);
  });
});

describe('tpmToBpm', () => {
  it.each([
    [29, 3, 87],
    [32, 4, 128],
    [52, 2, 104],
  ] as const)('converts %d TPM with %d beats per bar to %d BPM', (tpm, beatsPerBar, bpm) => {
    expect(tpmToBpm(tpm, beatsPerBar)).toBe(bpm);
  });

  it('is the inverse of bpmToTpm', () => {
    for (const beatsPerBar of [2, 3, 4] as const) {
      expect(tpmToBpm(bpmToTpm(123.4, beatsPerBar), beatsPerBar)).toBeCloseTo(123.4);
    }
  });
});

describe('isPlausibleBpm', () => {
  it.each([
    [39.9, false],
    [40, true],
    [120, true],
    [260, true],
    [260.1, false],
    [0, false],
    [-120, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
  ])('treats %d BPM as plausible: %s', (bpm, expected) => {
    expect(isPlausibleBpm(bpm)).toBe(expected);
  });
});

describe('roundBpm', () => {
  it.each([
    [127.96, 128],
    [127.94, 127.9],
    [87.25, 87.3],
    [120, 120],
    [99.99, 100],
  ])('rounds %d to %d', (bpm, expected) => {
    expect(roundBpm(bpm)).toBe(expected);
  });

  it('passes non-finite values through unchanged', () => {
    expect(roundBpm(Number.NaN)).toBeNaN();
    expect(roundBpm(Number.POSITIVE_INFINITY)).toBe(Number.POSITIVE_INFINITY);
  });
});
