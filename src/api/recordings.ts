import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import type { Tables } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import { queryKeys } from './keys';

/** Searches only run from this many characters (after trimming). */
export const MIN_SEARCH_LENGTH = 2;

/** A song version as the app uses it. */
export interface Recording {
  readonly id: string;
  readonly isrc: string | null;
  readonly title: string;
  readonly artist: string;
  /** Distinguishes versions of the same song, e.g. "Remix". */
  readonly versionLabel: string | null;
  readonly durationMs: number | null;
}

// Postgres accepts any 8-4-4-4-12 hex string as `uuid`; `z.uuid()` would also
// demand the RFC version and variant bits, which hand-written seed ids lack.
export const recordingIdSchema = z.guid();

type RecordingRow = Pick<
  Tables<'recordings'>,
  'id' | 'isrc' | 'title' | 'artist' | 'version_label' | 'duration_ms'
>;

// `satisfies` ties the schema to the generated types: a renamed column, or
// one the schema reads more loosely than the database, fails the type check.
// A schema stricter than the database (e.g. a column that became nullable)
// still only fails the parse at runtime.
const recordingRowSchema = (
  z.object({
    id: recordingIdSchema,
    isrc: z.string().nullable(),
    title: z.string(),
    artist: z.string(),
    version_label: z.string().nullable(),
    duration_ms: z.number().int().nullable(),
  }) satisfies z.ZodType<RecordingRow>
).transform((row): Recording => ({
  id: row.id,
  isrc: row.isrc,
  title: row.title,
  artist: row.artist,
  versionLabel: row.version_label,
  durationMs: row.duration_ms,
}));

const RECORDING_COLUMNS = 'id, isrc, title, artist, version_label, duration_ms';

const searchQuerySchema = z.string().trim().min(MIN_SEARCH_LENGTH);

/** Optional text: blank or missing counts as "not given" and becomes `null`. */
function optionalText() {
  return z
    .string()
    .nullish()
    .transform((value) => value?.trim() || null);
}

/**
 * Length limits of a recording, the same as the table's CHECK constraints and
 * `upsert_recording` (#102). zod counts UTF-16 units, Postgres characters, so
 * the app is at most stricter than the database (only for e.g. emoji).
 */
export const TITLE_MAX_LENGTH = 200;
export const ARTIST_MAX_LENGTH = 200;
export const VERSION_LABEL_MAX_LENGTH = 100;

export const recordingInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Bitte gib einen Titel ein.')
    .max(TITLE_MAX_LENGTH, `Der Titel darf höchstens ${TITLE_MAX_LENGTH} Zeichen lang sein.`),
  artist: z
    .string()
    .trim()
    .min(1, 'Bitte gib einen Interpreten ein.')
    .max(ARTIST_MAX_LENGTH, `Der Interpret darf höchstens ${ARTIST_MAX_LENGTH} Zeichen lang sein.`),
  isrc: optionalText()
    .transform((value) => value?.toUpperCase() ?? null)
    .pipe(
      z
        .string()
        .regex(
          /^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/,
          'Die ISRC besteht aus 12 Zeichen, z. B. DEDEM2600001.',
        )
        .nullable(),
    ),
  versionLabel: optionalText().pipe(
    z
      .string()
      .max(
        VERSION_LABEL_MAX_LENGTH,
        `Die Version darf höchstens ${VERSION_LABEL_MAX_LENGTH} Zeichen lang sein.`,
      )
      .nullable(),
  ),
});

/** What a caller passes to create or find a recording. */
export type RecordingInput = z.input<typeof recordingInputSchema>;

function isRefinement(previous: string, next: string): boolean {
  const a = previous.toLowerCase();
  const b = next.toLowerCase();
  return a.startsWith(b) || b.startsWith(a);
}

function normalizeSearchQuery(q: string): string {
  return q.trim();
}

/** Fuzzy search over title and artist (RPC `search_recordings`, T-209). */
export async function searchRecordings(q: string): Promise<Recording[]> {
  const query = searchQuerySchema.parse(q);
  const { data, error } = await supabase.rpc('search_recordings', { q: query });
  if (error) throw error;
  return z.array(recordingRowSchema).parse(data);
}

/**
 * Loads one recording; resolves to `null` when it does not exist. An id that
 * is not a UUID (e.g. a mistyped deep link) cannot exist, so it gives `null`
 * too instead of an error that the query would retry.
 */
export async function getRecording(id: string): Promise<Recording | null> {
  if (!recordingIdSchema.safeParse(id).success) return null;
  const { data, error } = await supabase
    .from('recordings')
    .select(RECORDING_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return recordingRowSchema.nullable().parse(data);
}

/**
 * Returns the id of the matching recording, creating it when there is none
 * (RPC `upsert_recording`, T-209: same ISRC, or same title, artist and
 * version, counts as a match).
 */
export async function upsertRecording(input: RecordingInput): Promise<string> {
  const recording = recordingInputSchema.parse(input);
  const { data, error } = await supabase.rpc('upsert_recording', {
    p_title: recording.title,
    p_artist: recording.artist,
    // Omitted arguments take the function's `null` defaults.
    p_isrc: recording.isrc ?? undefined,
    p_version_label: recording.versionLabel ?? undefined,
  });
  if (error) throw error;
  return recordingIdSchema.parse(data);
}

/**
 * Search results for `q`; stays idle below two characters. While a refined
 * query loads (one extends or shortens the last query with results, e.g.
 * "Demo" → "Demo: S"), `data` keeps those results (`isPlaceholderData`).
 * An unrelated query starts empty, so old hits don't pose as new ones.
 */
export function useRecordingSearch(q: string) {
  const query = normalizeSearchQuery(q);
  return useQuery({
    queryKey: queryKeys.recordings.search(query),
    queryFn: () => searchRecordings(query),
    enabled: query.length >= MIN_SEARCH_LENGTH,
    placeholderData: (previousData, previousQuery) => {
      const previousQ = previousQuery?.queryKey.at(-1);
      return typeof previousQ === 'string' && isRefinement(previousQ, query)
        ? previousData
        : undefined;
    },
  });
}

/** One recording by id; `data` is `null` when it does not exist. */
export function useRecording(id: string) {
  return useQuery({
    queryKey: queryKeys.recordings.byId(id),
    queryFn: () => getRecording(id),
  });
}

/** Creates or finds a recording; resolves to its id. */
export function useUpsertRecording() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: upsertRecording,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.recordings.searches() }),
  });
}
