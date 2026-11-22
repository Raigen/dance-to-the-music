import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { queryKeys } from '@/api/keys';
import { DANCES, type Dance } from '@/domain/dances';
import { supabase } from '@/lib/supabase';

const COLUMNS = 'slug, name_de, category, meter, beats_per_bar, tpm_min, tpm_max, tempo_source';

const danceRowSchema = z
  .object({
    slug: z.string(),
    name_de: z.string(),
    category: z.enum(['standard', 'latin', 'social']),
    meter: z.enum(['triple', 'duple']),
    beats_per_bar: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    tpm_min: z.number().nullable(),
    tpm_max: z.number().nullable(),
    tempo_source: z.string(),
  })
  .transform((row): Dance => ({
    slug: row.slug,
    nameDe: row.name_de,
    category: row.category,
    meter: row.meter,
    beatsPerBar: row.beats_per_bar,
    tpmMin: row.tpm_min,
    tpmMax: row.tpm_max,
    tempoSource: row.tempo_source,
  }));

/** The part of the Supabase client that `fetchDances` needs. */
export interface DancesClient {
  from(table: 'dances'): {
    select(columns: string): PromiseLike<{ data: unknown; error: { message: string } | null }>;
  };
}

/**
 * Reads all dances from the database, mapped to the domain type.
 *
 * The dance list is reference data the app cannot work without, so any
 * failure (query error, network error, unexpected row shape) falls back to
 * the built-in `DANCES` constant instead of throwing.
 */
export async function fetchDances(client: DancesClient): Promise<readonly Dance[]> {
  try {
    const { data, error } = await client.from('dances').select(COLUMNS);
    if (error) return DANCES;
    const parsed = z.array(danceRowSchema).safeParse(data);
    return parsed.success ? parsed.data : DANCES;
  } catch {
    return DANCES;
  }
}

/** The dance list changes only with a migration, so it stays fresh for a day. */
const DANCES_STALE_TIME_MS = 24 * 60 * 60 * 1000;

/** All dances, from the database or the built-in fallback. */
export function useDances() {
  return useQuery({
    queryKey: queryKeys.dances.all,
    queryFn: () => fetchDances(supabase),
    staleTime: DANCES_STALE_TIME_MS,
  });
}
