import { env, type Env } from '@/lib/env';

import { createMockAnalyzer } from './mockAnalyzer';
import type { Analyzer } from './types';

export type { Analyzer, AnalyzeOptions, AnalyzerResult } from './types';
export { MicrophonePermissionError, NoMusicError } from './errors';
export { isUncertain, LOW_CONFIDENCE } from './quality';

export type AnalyzerKind = Env['EXPO_PUBLIC_ANALYZER'];

/** Thrown for features that exist in the interface but are not built yet. */
export class NotImplementedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotImplementedError';
  }
}

let mockAnalyzer: Analyzer | undefined;

/**
 * The analyzer chosen by `EXPO_PUBLIC_ANALYZER`. The mock is shared, so its
 * results keep rotating across screens. `native` is not built yet and throws
 * a NotImplementedError.
 */
export function getAnalyzer(kind: AnalyzerKind = env.EXPO_PUBLIC_ANALYZER): Analyzer {
  switch (kind) {
    case 'mock':
      mockAnalyzer ??= createMockAnalyzer();
      return mockAnalyzer;
    case 'native':
      throw new NotImplementedError('The native analyzer is not implemented yet.');
  }
}
