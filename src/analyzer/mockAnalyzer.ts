import type { Analyzer, AnalyzeOptions, AnalyzerResult } from './types';

/** Canned results the mock rotates through, one per analysis. */
export const MOCK_RESULTS: readonly AnalyzerResult[] = [
  // Slow Waltz (28–30 TPM × 3).
  { bpm: 87, meter: 'triple', confidence: 0.85 },
  // Cha-Cha (30–32 TPM × 4).
  { bpm: 124, meter: 'duple', confidence: 0.9 },
  // Octave error: a Slow Foxtrot (112–120 BPM) measured at half its tempo.
  { bpm: 58, meter: 'duple', confidence: 0.55 },
  // Viennese Waltz (58–60 TPM × 3) with the meter undetermined.
  { bpm: 177, meter: 'unknown', confidence: 0.4 },
];

function abortReason(signal: AbortSignal | undefined): unknown {
  if (signal?.reason !== undefined) return signal.reason;
  // DOMException is not available on every React Native engine.
  const error = new Error('The analysis was aborted.');
  error.name = 'AbortError';
  return error;
}

/**
 * Fake analyzer for development and tests: waits `durationMs`, then returns the
 * next entry of `results`, starting over after the last. An aborted analysis
 * rejects with the signal's reason and does not advance the rotation.
 */
export function createMockAnalyzer(results: readonly AnalyzerResult[] = MOCK_RESULTS): Analyzer {
  if (results.length === 0) throw new Error('createMockAnalyzer needs at least one result.');
  let next = 0;

  return {
    analyze({ durationMs, signal }: AnalyzeOptions): Promise<AnalyzerResult> {
      return new Promise((resolve, reject) => {
        if (signal?.aborted) {
          reject(abortReason(signal));
          return;
        }

        const onAbort = () => {
          clearTimeout(timer);
          reject(abortReason(signal));
        };

        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          const result = results[next];
          next = (next + 1) % results.length;
          resolve({ ...result });
        }, durationMs);

        signal?.addEventListener('abort', onAbort, { once: true });
      });
    },
  };
}
