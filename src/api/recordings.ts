import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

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

// TODO(T-212): derive the row type from the generated `Database` type.
const recordingRowSchema = z
  .object({
    id: z.uuid(),
    isrc: z.string().nullable(),
    title: z.string(),
    artist: z.string(),
    version_label: z.string().nullable(),
    duration_ms: z.number().int().nullable(),
  })
  .transform((row): Recording => ({
    id: row.id,
    isrc: row.isrc,
    title: row.title,
    artist: row.artist,
    versionLabel: row.version_label,
    durationMs: row.duration_ms,
  }));

const RECORDING_COLUMNS = 'id, isrc, title, artist, version_label, duration_ms';

const searchQuerySchema = z.string().trim().min(MIN_SEARCH_LENGTH);

const recordingIdSchema = z.uuid();

/** Blank optional text counts as "not given". */
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || null);

export const recordingInputSchema = z.object({
  title: z.string().trim().min(1),
  artist: z.string().trim().min(1),
  isrc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$/)
    .optional()
    .or(z.literal('').transform(() => undefined))
    .transform((value) => value ?? null),
  versionLabel: optionalText,
});

/** What a caller passes to create or find a recording. */
export type RecordingInput = z.input<typeof recordingInputSchema>;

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

/** Loads one recording; resolves to `null` when it does not exist. */
export async function getRecording(id: string): Promise<Recording | null> {
  const recordingId = recordingIdSchema.parse(id);
  const { data, error } = await supabase
    .from('recordings')
    .select(RECORDING_COLUMNS)
    .eq('id', recordingId)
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
    p_isrc: recording.isrc,
    p_version_label: recording.versionLabel,
  });
  if (error) throw error;
  return recordingIdSchema.parse(data);
}

/** Search results for `q`; stays idle below two characters. */
export function useRecordingSearch(q: string) {
  const query = normalizeSearchQuery(q);
  return useQuery({
    queryKey: queryKeys.recordings.search(query),
    queryFn: () => searchRecordings(query),
    enabled: query.length >= MIN_SEARCH_LENGTH,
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
