import { rankDances } from '@/domain/rankDances';

import { createMockAnalyzer, MOCK_RESULTS } from './mockAnalyzer';
import type { AnalyzerResult } from './types';

const A: AnalyzerResult = { bpm: 87, meter: 'triple', confidence: 0.8 };
const B: AnalyzerResult = { bpm: 120, meter: 'duple', confidence: 0.6 };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function analyzeNow(analyzer: ReturnType<typeof createMockAnalyzer>) {
  const promise = analyzer.analyze({ durationMs: 1_000 });
  jest.advanceTimersByTime(1_000);
  return promise;
}

describe('createMockAnalyzer', () => {
  it('resolves only after durationMs', async () => {
    const onResult = jest.fn();
    const promise = createMockAnalyzer([A]).analyze({ durationMs: 5_000 }).then(onResult);

    await jest.advanceTimersByTimeAsync(4_999);
    expect(onResult).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    await promise;
    expect(onResult).toHaveBeenCalledWith(A);
  });

  it('rotates through the results and starts over', async () => {
    const analyzer = createMockAnalyzer([A, B]);

    await expect(analyzeNow(analyzer)).resolves.toEqual(A);
    await expect(analyzeNow(analyzer)).resolves.toEqual(B);
    await expect(analyzeNow(analyzer)).resolves.toEqual(A);
  });

  it('rejects with the signal reason when aborted while listening', async () => {
    const controller = new AbortController();
    const promise = createMockAnalyzer([A]).analyze({
      durationMs: 5_000,
      signal: controller.signal,
    });

    jest.advanceTimersByTime(1_000);
    controller.abort('left screen');

    await expect(promise).rejects.toBe('left screen');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('rejects at once when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort('cancelled');

    await expect(
      createMockAnalyzer([A]).analyze({ durationMs: 5_000, signal: controller.signal }),
    ).rejects.toBe('cancelled');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('falls back to an AbortError when the signal has no reason', async () => {
    // Older AbortController polyfills (as on some React Native engines) leave `reason` undefined,
    // which a real controller in Node never does.
    const signal = { aborted: true, reason: undefined } as unknown as AbortSignal;

    await expect(createMockAnalyzer([A]).analyze({ durationMs: 5_000, signal })).rejects.toThrow(
      expect.objectContaining({ name: 'AbortError' }),
    );
  });

  it('does not advance the rotation when an analysis is aborted', async () => {
    const analyzer = createMockAnalyzer([A, B]);
    const controller = new AbortController();
    const aborted = analyzer.analyze({ durationMs: 1_000, signal: controller.signal });
    controller.abort();
    await expect(aborted).rejects.toBeDefined();

    await expect(analyzeNow(analyzer)).resolves.toEqual(A);
  });

  it('stops listening for abort once the result is in', async () => {
    const controller = new AbortController();
    const removeListener = jest.spyOn(controller.signal, 'removeEventListener');
    const promise = createMockAnalyzer([A]).analyze({
      durationMs: 1_000,
      signal: controller.signal,
    });
    jest.advanceTimersByTime(1_000);

    await expect(promise).resolves.toEqual(A);
    expect(removeListener).toHaveBeenCalledWith('abort', expect.any(Function));
  });

  it('hands out copies, so callers cannot change the canned results', async () => {
    const analyzer = createMockAnalyzer([A]);
    const first = await analyzeNow(analyzer);
    first.bpm = 1;

    await expect(analyzeNow(analyzer)).resolves.toEqual(A);
  });

  it('refuses an empty result list', () => {
    expect(() => createMockAnalyzer([])).toThrow(/at least one result/);
  });
});

describe('MOCK_RESULTS', () => {
  it('only contains results that rankDances can place', () => {
    for (const result of MOCK_RESULTS) {
      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(1);
      expect(rankDances(result).length).toBeGreaterThan(0);
    }
  });

  it('includes an octave-error case', () => {
    const octaveErrors = MOCK_RESULTS.filter((result) => rankDances(result)[0]?.octave !== 1);
    expect(octaveErrors.length).toBeGreaterThan(0);
  });
});
