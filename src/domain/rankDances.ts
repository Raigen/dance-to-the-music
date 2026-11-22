import { DANCES, type Dance, type Meter } from './dances';
import { bpmToTpm } from './tempo';

/** Score factor for a match found at half or double the measured tempo (octave error). */
export const OCTAVE_ERROR_FACTOR = 0.6;
/** Distance in TPM outside a dance's range at which its score drops to 0. */
export const TPM_FALLOFF = 4;
/** Score factor when the measured meter differs from the dance's meter. */
export const METER_MISMATCH_FACTOR = 0.2;

export interface TempoInput {
  bpm: number;
  meter: Meter | 'unknown';
}

export interface DanceCandidate {
  slug: string;
  score: number;
  /** The tempo the dance matched: the measured BPM, or half or double of it. */
  matchedBpm: number;
  /** How matchedBpm relates to the measured BPM. */
  octave: 1 | 0.5 | 2;
}

const OCTAVES = [
  { octave: 1, factor: 1 },
  { octave: 0.5, factor: OCTAVE_ERROR_FACTOR },
  { octave: 2, factor: OCTAVE_ERROR_FACTOR },
] as const;

function tempoFit(tpm: number, tpmMin: number, tpmMax: number): number {
  const distance = Math.max(tpmMin - tpm, tpm - tpmMax, 0);
  return Math.max(0, 1 - distance / TPM_FALLOFF);
}

function bestCandidate(input: TempoInput, dance: Dance): DanceCandidate | null {
  const { tpmMin, tpmMax } = dance;
  if (tpmMin === null || tpmMax === null) return null;

  const meterFactor =
    input.meter !== 'unknown' && input.meter !== dance.meter ? METER_MISMATCH_FACTOR : 1;

  let best: DanceCandidate | null = null;
  for (const { octave, factor } of OCTAVES) {
    const matchedBpm = input.bpm * octave;
    const tpm = bpmToTpm(matchedBpm, dance.beatsPerBar);
    const score = factor * tempoFit(tpm, tpmMin, tpmMax) * meterFactor;
    if (score > 0 && (best === null || score > best.score)) {
      best = { slug: dance.slug, score, matchedBpm, octave };
    }
  }
  return best;
}

/**
 * Ranks dances by how well their tournament tempo fits a measured tempo.
 * Also tries half and double the BPM, because beat trackers often land on the wrong octave.
 * Dances without a documented tempo range (social dances) are never ranked.
 */
export function rankDances(
  input: TempoInput,
  dances: readonly Dance[] = DANCES,
  limit = 3,
): DanceCandidate[] {
  return dances
    .map((dance) => bestCandidate(input, dance))
    .filter((candidate): candidate is DanceCandidate => candidate !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
