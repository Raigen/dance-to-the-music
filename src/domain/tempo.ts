import type { Dance } from './dances';

export type BeatsPerBar = Dance['beatsPerBar'];

/** Lowest BPM the app accepts as a real song tempo. */
export const MIN_PLAUSIBLE_BPM = 40;
/** Highest BPM the app accepts as a real song tempo. */
export const MAX_PLAUSIBLE_BPM = 260;

/** Converts beats per minute to bars per minute (TPM). */
export function bpmToTpm(bpm: number, beatsPerBar: BeatsPerBar): number {
  return bpm / beatsPerBar;
}

/** Converts bars per minute (TPM) to beats per minute. */
export function tpmToBpm(tpm: number, beatsPerBar: BeatsPerBar): number {
  return tpm * beatsPerBar;
}

/** True when the BPM lies within the plausible range, bounds included. */
export function isPlausibleBpm(bpm: number): boolean {
  return bpm >= MIN_PLAUSIBLE_BPM && bpm <= MAX_PLAUSIBLE_BPM;
}

/** Rounds a BPM value to one decimal place. */
export function roundBpm(bpm: number): number {
  return Math.round(bpm * 10) / 10;
}
