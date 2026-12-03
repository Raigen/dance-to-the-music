import type { AnalyzerResult } from './types';

/**
 * Results with a confidence below this are uncertain: the UI flags them and
 * does not store them as a measurement. Starting value, tuned in T-809.
 */
export const LOW_CONFIDENCE = 0.5;

/** Whether the analyzer was too unsure about `result` to trust it. */
export function isUncertain(result: Pick<AnalyzerResult, 'confidence'>): boolean {
  return result.confidence < LOW_CONFIDENCE;
}
