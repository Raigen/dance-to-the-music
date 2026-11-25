const MS_PER_MINUTE = 60_000;
/** Fewest taps (within one series) needed for a tempo. */
export const MIN_TAPS = 4;
/** A gap longer than this starts a new tap series. */
export const MAX_INTERVAL_MS = 2_000;
/** Intervals further than this share away from the median are outliers. */
const MAX_OUTLIER_DEVIATION = 0.25;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

/** The taps since the last gap longer than MAX_INTERVAL_MS. */
function lastSeries(timestampsMs: number[]): number[] {
  let start = 0;
  for (let index = 1; index < timestampsMs.length; index++) {
    if (timestampsMs[index] - timestampsMs[index - 1] > MAX_INTERVAL_MS) start = index;
  }
  return timestampsMs.slice(start);
}

/**
 * Tempo in BPM from tap timestamps (ascending, in ms), or null with fewer than
 * four taps in the last series. A gap over two seconds restarts the series;
 * intervals more than 25 % off the median are discarded, and at least three
 * must remain (else null) before the BPM is taken from their median.
 */
export function bpmFromTaps(timestampsMs: number[]): number | null {
  const series = lastSeries(timestampsMs);
  if (series.length < MIN_TAPS) return null;
  const intervals = series.slice(1).map((timestamp, index) => timestamp - series[index]);
  const typical = median(intervals);
  const kept = intervals.filter(
    (interval) => Math.abs(interval - typical) <= typical * MAX_OUTLIER_DEVIATION,
  );
  if (typical <= 0 || kept.length < MIN_TAPS - 1) return null;
  return MS_PER_MINUTE / median(kept);
}
