import { act, renderHook } from '@testing-library/react-native';

import { MicrophonePermissionError, NoMusicError } from './errors';
import { createMockAnalyzer } from './mockAnalyzer';
import type { Analyzer, AnalyzeOptions, AnalyzerResult } from './types';
import {
  LISTEN_DURATION_MS,
  useListenSession,
  type ListenSessionOptions,
} from './useListenSession';

const RESULT: AnalyzerResult = { bpm: 87, meter: 'triple', confidence: 0.85 };

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function renderSession(options: ListenSessionOptions) {
  return renderHook(() => useListenSession(options));
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

/** An analyzer whose calls the test can inspect and settle by hand. */
function controllableAnalyzer() {
  const calls: AnalyzeOptions[] = [];
  let reject: (error: unknown) => void = () => {};
  const analyzer: Analyzer = {
    analyze: (opts) => {
      calls.push(opts);
      return new Promise((_, rej) => {
        reject = rej;
      });
    },
  };
  return { analyzer, calls, reject: (error: unknown) => reject(error) };
}

describe('useListenSession', () => {
  it('starts idle', async () => {
    const { result } = await renderSession({ analyzer: createMockAnalyzer([RESULT]) });
    expect(result.current.state).toEqual({ status: 'idle' });
  });

  it('counts the elapsed seconds while listening, then finishes with the result', async () => {
    const onResult = jest.fn();
    const { result } = await renderSession({ analyzer: createMockAnalyzer([RESULT]), onResult });

    await act(() => result.current.start());
    expect(result.current.state).toEqual({
      status: 'listening',
      elapsedSeconds: 0,
      totalSeconds: 15,
    });

    await advance(6_000);
    expect(result.current.state).toMatchObject({ status: 'listening', elapsedSeconds: 6 });
    expect(onResult).not.toHaveBeenCalled();

    await advance(LISTEN_DURATION_MS - 6_000);
    expect(result.current.state).toEqual({ status: 'done', result: RESULT });
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(RESULT);
  });

  it('passes the duration and an abort signal to the analyzer', async () => {
    const { analyzer, calls } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer, durationMs: 3_000 });

    await act(() => result.current.start());

    expect(calls).toHaveLength(1);
    expect(calls[0].durationMs).toBe(3_000);
    expect(calls[0].signal?.aborted).toBe(false);
    expect(result.current.state).toMatchObject({ totalSeconds: 3 });
  });

  it('ignores start while already listening', async () => {
    const { analyzer, calls } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await advance(2_000);
    await act(() => result.current.start());

    expect(calls).toHaveLength(1);
    expect(result.current.state).toMatchObject({ status: 'listening', elapsedSeconds: 2 });
  });

  it('cancel aborts the analysis and returns to idle', async () => {
    const { analyzer, calls } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await advance(5_000);
    await act(() => result.current.cancel());

    expect(calls[0].signal?.aborted).toBe(true);
    expect(result.current.state).toEqual({ status: 'idle' });
  });

  it('stays idle after a cancel and never reports a result', async () => {
    const onResult = jest.fn();
    const { result } = await renderSession({ analyzer: createMockAnalyzer([RESULT]), onResult });

    await act(() => result.current.start());
    await advance(5_000);
    await act(() => result.current.cancel());
    await advance(LISTEN_DURATION_MS);

    expect(result.current.state).toEqual({ status: 'idle' });
    expect(onResult).not.toHaveBeenCalled();
  });

  it('can listen again after a cancel', async () => {
    const onResult = jest.fn();
    const { result } = await renderSession({ analyzer: createMockAnalyzer([RESULT]), onResult });

    await act(() => result.current.start());
    await act(() => result.current.cancel());
    await act(() => result.current.start());
    await advance(LISTEN_DURATION_MS);

    expect(result.current.state).toEqual({ status: 'done', result: RESULT });
    expect(onResult).toHaveBeenCalledTimes(1);
  });

  it('goes to error when the analyzer fails', async () => {
    const error = new Error('no signal');
    const { analyzer, reject } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await act(async () => reject(error));

    expect(result.current.state).toEqual({ status: 'error', error });
  });

  it.each([
    ['NoMusicError', new NoMusicError()],
    ['MicrophonePermissionError', new MicrophonePermissionError()],
  ])('keeps the %s instance in the error state', async (_name, error) => {
    const onResult = jest.fn();
    const analyzer: Analyzer = { analyze: () => Promise.reject(error) };
    const { result } = await renderSession({ analyzer, onResult });

    await act(async () => result.current.start());

    expect(result.current.state.status).toBe('error');
    expect((result.current.state as { error: unknown }).error).toBe(error);
    expect(onResult).not.toHaveBeenCalled();
  });

  it('goes to error when the analyzer throws synchronously', async () => {
    const error = new Error('not implemented');
    const analyzer: Analyzer = {
      analyze: () => {
        throw error;
      },
    };
    const { result } = await renderSession({ analyzer });

    await act(async () => result.current.start());

    expect(result.current.state).toEqual({ status: 'error', error });
  });

  it('stops counting after an error', async () => {
    const { analyzer, reject } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await act(async () => reject(new Error('no signal')));
    await advance(5_000);

    expect(result.current.state.status).toBe('error');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('can retry after an error', async () => {
    const { analyzer, calls, reject } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await act(async () => reject(new Error('no signal')));
    await act(() => result.current.start());

    expect(calls).toHaveLength(2);
    expect(result.current.state).toMatchObject({ status: 'listening', elapsedSeconds: 0 });
  });

  it('aborts a running analysis on unmount and never reports a result', async () => {
    const onResult = jest.fn();
    const analyze = jest.fn(createMockAnalyzer([RESULT]).analyze);
    const { result, unmount } = await renderSession({ analyzer: { analyze }, onResult });

    await act(() => result.current.start());
    await act(() => unmount());
    await advance(LISTEN_DURATION_MS);

    expect(analyze.mock.calls[0][0].signal?.aborted).toBe(true);
    expect(onResult).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('ignores an analyzer that rejects after a cancel', async () => {
    const { analyzer, reject } = controllableAnalyzer();
    const { result } = await renderSession({ analyzer });

    await act(() => result.current.start());
    await act(() => result.current.cancel());
    await act(async () => reject(new Error('late failure')));

    expect(result.current.state).toEqual({ status: 'idle' });
  });
});
