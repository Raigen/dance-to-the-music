/**
 * Ids of the demo data in supabase/seed.sql (T-211). Recording NN has the
 * ISRC DEDEM26000NN; the scenarios are described in the seed file.
 */
export function demoRecordingId(nn: number): string {
  return `de000000-0000-0000-0001-0000000000${String(nn).padStart(2, '0')}`;
}
