import type { Meter } from './dances';
import { isPlausibleBpm, roundBpm } from './tempo';

/** A tempo measurement handed to another screen via route params. */
export interface MeasurementParams {
  readonly bpm: number;
  /** `null` when the meter could not be determined. */
  readonly meter: Meter | null;
}

/**
 * Reads `measurementBpm` and `meter` route params. Returns `null` when the
 * BPM is missing or implausible; an unrecognised meter (including `unknown`)
 * counts as undetermined.
 */
export function parseMeasurementParams(
  measurementBpm: string | undefined,
  meter: string | undefined,
): MeasurementParams | null {
  if (!measurementBpm?.trim()) return null;
  const bpm = Number(measurementBpm);
  if (!Number.isFinite(bpm) || !isPlausibleBpm(bpm)) return null;
  return {
    bpm: roundBpm(bpm),
    meter: meter === 'triple' || meter === 'duple' ? meter : null,
  };
}

const METER_LABELS: Record<Meter, string> = {
  triple: '3/4-Takt',
  duple: 'gerader Takt',
};

/** German label for a meter, e.g. "3/4-Takt"; "Takt unbekannt" for `null`. */
export function meterLabel(meter: Meter | null): string {
  return meter ? METER_LABELS[meter] : 'Takt unbekannt';
}

/** Formats a BPM value the German way, e.g. "126" or "126,5". */
export function formatBpm(bpm: number): string {
  return String(roundBpm(bpm)).replace('.', ',');
}
