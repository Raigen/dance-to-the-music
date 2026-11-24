import { useCallback, useEffect, useRef, useState } from 'react';

import { getAnalyzer } from './index';
import type { Analyzer, AnalyzerResult } from './types';

/** How long the listen screen records, in milliseconds. */
export const LISTEN_DURATION_MS = 15_000;

/** How often the elapsed time is re-read while listening. */
const TICK_MS = 250;

export type ListenState =
  | { status: 'idle' }
  | { status: 'listening'; elapsedSeconds: number; totalSeconds: number }
  | { status: 'done'; result: AnalyzerResult }
  | { status: 'error'; error: unknown };

export type ListenSessionOptions = {
  /** Called once when an analysis succeeds, after the state is `done`. */
  onResult?: (result: AnalyzerResult) => void;
  /** Defaults to `getAnalyzer()`, resolved when listening starts. */
  analyzer?: Analyzer;
  durationMs?: number;
};

type Session = {
  controller: AbortController;
  timer: ReturnType<typeof setInterval>;
};

/**
 * State machine of the listen screen: `idle → listening → done | error`.
 * `cancel` aborts the analysis and returns to `idle`; `start` works from any
 * state except `listening`. Unmounting aborts a running analysis.
 */
export function useListenSession({
  onResult,
  analyzer,
  durationMs = LISTEN_DURATION_MS,
}: ListenSessionOptions = {}) {
  const [state, setState] = useState<ListenState>({ status: 'idle' });
  const sessionRef = useRef<Session | null>(null);
  const onResultRef = useRef(onResult);

  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  const finish = useCallback((session: Session) => {
    clearInterval(session.timer);
    if (sessionRef.current === session) sessionRef.current = null;
  }, []);

  const start = useCallback(() => {
    if (sessionRef.current) return;

    const totalSeconds = Math.round(durationMs / 1000);
    const startedAt = Date.now();
    const controller = new AbortController();
    // Reading the clock (instead of counting ticks) keeps the countdown right
    // when the JS thread is busy or timers are throttled.
    const timer = setInterval(() => {
      const elapsedSeconds = Math.min(totalSeconds, Math.floor((Date.now() - startedAt) / 1000));
      setState((current) =>
        current.status === 'listening' && current.elapsedSeconds !== elapsedSeconds
          ? { ...current, elapsedSeconds }
          : current,
      );
    }, TICK_MS);
    const session: Session = { controller, timer };
    sessionRef.current = session;
    setState({ status: 'listening', elapsedSeconds: 0, totalSeconds });

    let analysis: Promise<AnalyzerResult>;
    try {
      analysis = (analyzer ?? getAnalyzer()).analyze({ durationMs, signal: controller.signal });
    } catch (error) {
      // getAnalyzer() throws for analyzers that are not built yet.
      analysis = Promise.reject(error);
    }

    analysis.then(
      (result) => {
        if (sessionRef.current !== session) return;
        finish(session);
        setState({ status: 'done', result });
        onResultRef.current?.(result);
      },
      (error: unknown) => {
        // A cancelled or unmounted session has already been cleaned up.
        if (sessionRef.current !== session) return;
        finish(session);
        setState({ status: 'error', error });
      },
    );
  }, [analyzer, durationMs, finish]);

  const cancel = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    finish(session);
    session.controller.abort();
    setState({ status: 'idle' });
  }, [finish]);

  useEffect(
    () => () => {
      const session = sessionRef.current;
      if (!session) return;
      finish(session);
      session.controller.abort();
    },
    [finish],
  );

  return { state, start, cancel };
}
