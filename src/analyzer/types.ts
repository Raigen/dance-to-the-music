import type { Meter } from '@/domain/dances';

export interface AnalyzerResult {
  bpm: number;
  meter: Meter | 'unknown';
  /** How sure the analyzer is about the result, from 0 to 1. */
  confidence: number;
}

export interface AnalyzeOptions {
  /** How long to listen, in milliseconds. */
  durationMs: number;
  /** Aborting rejects the analysis with the signal's reason. */
  signal?: AbortSignal;
}

/** Measures tempo and meter of the music currently playing. */
export interface Analyzer {
  /**
   * Listens for `durationMs` and resolves with the tempo and meter.
   *
   * `analyze` rejects with
   * - a `NoMusicError` when it hears no usable beat (silence, speech or noise),
   *   instead of returning a made-up BPM;
   * - a `MicrophonePermissionError` when the user denied microphone access;
   * - the signal's reason when `signal` aborts the analysis.
   */
  analyze(opts: AnalyzeOptions): Promise<AnalyzerResult>;
}
