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

const DANCE_ORDER = new Map(DANCES.map((dance, index) => [dance.slug, index]));

/** Sorts like the built-in `DANCES` list; dances it does not know come last. */
function inBuiltInOrder(dances: Dance[]): Dance[] {
  const rank = (dance: Dance) => DANCE_ORDER.get(dance.slug) ?? DANCE_ORDER.size;
  return dances.sort((a, b) => rank(a) - rank(b));
}

function fallBack(reason: unknown): readonly Dance[] {
  console.warn('Loading dances failed, using the built-in list.', reason);
  return DANCES;
}

/**
 * Reads all dances from the database, mapped to the domain type and sorted
 * like the built-in `DANCES` list.
 *
 * The dance list is reference data the app cannot work without, so any
 * failure (query error, network error, unexpected row shape, empty table)
 * falls back to the built-in `DANCES` constant instead of throwing.
 */
export async function fetchDances(client: DancesClient): Promise<readonly Dance[]> {
  try {
    const { data, error } = await client.from('dances').select(COLUMNS);
    if (error) return fallBack(error);
    const parsed = z.array(danceRowSchema).safeParse(data);
    if (!parsed.success) return fallBack(parsed.error);
    if (parsed.data.length === 0) return fallBack('The dances table is empty.');
    return inBuiltInOrder(parsed.data);
  } catch (error) {
    return fallBack(error);
  }
}

/** The dance list changes only with a migration, so it stays fresh for a day. */
const DANCES_STALE_TIME_MS = 24 * 60 * 60 * 1000;

/**
 * All dances, from the database or the built-in fallback. The fallback is
 * never fresh, so the hook tries the database again on the next mount or
 * when the app returns to the foreground.
 */
export function useDances() {
  return useQuery({
    queryKey: queryKeys.dances.all,
    queryFn: () => fetchDances(supabase),
    staleTime: (query) => (query.state.data === DANCES ? 0 : DANCES_STALE_TIME_MS),
  });
}
