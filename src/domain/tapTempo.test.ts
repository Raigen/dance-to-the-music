import { bpmFromTaps } from './tapTempo';

/** Builds tap timestamps from a start time and the intervals between taps. */
function taps(intervalsMs: number[], startMs = 1_000): number[] {
  const result = [startMs];
  for (const interval of intervalsMs) {
    result.push(result[result.length - 1] + interval);
  }
  return result;
}

describe('bpmFromTaps', () => {
  it('measures a steady 120 BPM series', () => {
    expect(bpmFromTaps(taps([500, 500, 500, 500, 500]))).toBe(120);
  });

  it.each([[[]], [[1_000]], [taps([500])], [taps([500, 500])]])(
    'returns null for fewer than four taps (%j)',
    (timestamps) => {
      expect(bpmFromTaps(timestamps)).toBeNull();
    },
  );

  it('measures with exactly four taps', () => {
    expect(bpmFromTaps(taps([600, 600, 600]))).toBe(100);
  });

  it('takes the median interval of slightly uneven taps', () => {
    expect(bpmFromTaps(taps([520, 480, 500, 510, 490]))).toBe(120);
  });

  it('ignores a single outlier interval', () => {
    expect(bpmFromTaps(taps([480, 520, 1_000, 500]))).toBe(120);
  });

  it('only counts the series after a pause longer than two seconds', () => {
    expect(bpmFromTaps(taps([500, 500, 500, 2_001, 600, 600, 600]))).toBe(100);
  });

  it('keeps a pause of exactly two seconds in the series', () => {
    expect(bpmFromTaps(taps([2_000, 2_000, 2_000]))).toBe(30);
  });

  it('returns null when the series after a pause has fewer than four taps', () => {
    expect(bpmFromTaps(taps([500, 500, 500, 2_500, 500, 500]))).toBeNull();
  });

  it('returns null when outliers leave fewer than three intervals', () => {
    expect(bpmFromTaps(taps([400, 800, 1_200]))).toBeNull();
  });

  it('returns null when no interval is close to the median', () => {
    expect(bpmFromTaps(taps([400, 400, 1_200, 1_200]))).toBeNull();
  });

  it('returns null for taps without time between them', () => {
    expect(bpmFromTaps([1_000, 1_000, 1_000, 1_000])).toBeNull();
  });
});
