import type * as AnalyzerModule from './index';
import type { AnalyzerKind } from './index';

function loadWithEnv(kind: AnalyzerKind): typeof AnalyzerModule {
  let loaded: typeof AnalyzerModule | undefined;
  jest.isolateModules(() => {
    jest.doMock('@/lib/env', () => ({ env: { EXPO_PUBLIC_ANALYZER: kind } }));
    loaded = jest.requireActual<typeof AnalyzerModule>('./index');
  });
  if (!loaded) throw new Error('analyzer module did not load');
  return loaded;
}

afterEach(() => jest.dontMock('@/lib/env'));

describe('getAnalyzer', () => {
  it('returns the mock analyzer when EXPO_PUBLIC_ANALYZER is mock', async () => {
    jest.useFakeTimers();
    try {
      const promise = loadWithEnv('mock').getAnalyzer().analyze({ durationMs: 10 });
      jest.advanceTimersByTime(10);
      await expect(promise).resolves.toEqual(
        expect.objectContaining({ bpm: expect.any(Number), confidence: expect.any(Number) }),
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('shares one mock instance, so the rotation continues across callers', () => {
    const { getAnalyzer } = loadWithEnv('mock');
    expect(getAnalyzer()).toBe(getAnalyzer());
  });

  it('throws NotImplementedError when EXPO_PUBLIC_ANALYZER is native', () => {
    const { getAnalyzer, NotImplementedError } = loadWithEnv('native');
    expect(() => getAnalyzer()).toThrow(NotImplementedError);
    expect(() => getAnalyzer()).toThrow(/native analyzer/);
  });
});
