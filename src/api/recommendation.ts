import { useQueries, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { z } from 'zod';

import { DANCES, type Dance, type Meter } from '@/domain/dances';
import {
  mergeRecommendation,
  type DbDanceScore,
  type Recommendation,
} from '@/domain/mergeRecommendation';
import { rankDances } from '@/domain/rankDances';
import type { Tables } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

import { queryKeys } from './keys';
import { recordingIdSchema } from './recordings';

/** What all measurements of a recording say about its tempo (view `recording_tempo_summary`, T-206). */
export interface TempoSummary {
  readonly medianBpm: number;
  /** The majority meter; `null` when no measurement knows it or the top meters tie. */
  readonly meter: Meter | null;
  readonly measurementCount: number;
}

// Postgres types every view column as nullable, so the generated row types
// allow `null` everywhere. The schemas are stricter on purpose; `satisfies`
// still ties their column names and types to the generated types.
type DanceScoreRow = Pick<
  Tables<'recording_dance_scores'>,
  'dance_slug' | 'votes' | 'share' | 'verified'
>;
type TempoSummaryRow = Pick<
  Tables<'recording_tempo_summary'>,
  'median_bpm' | 'meter' | 'measurement_count'
>;

const danceScoreRowSchema = (
  z.object({
    dance_slug: z.string(),
    votes: z.number().int(),
    share: z.number(),
    verified: z.boolean(),
  }) satisfies z.ZodType<DanceScoreRow>
).transform((row): DbDanceScore => ({
  slug: row.dance_slug,
  votes: row.votes,
  share: row.share,
  verified: row.verified,
}));

const tempoSummaryRowSchema = (
  z.object({
    median_bpm: z.number(),
    meter: z.enum(['triple', 'duple']).nullable(),
    measurement_count: z.number().int(),
  }) satisfies z.ZodType<TempoSummaryRow>
).transform((row): TempoSummary => ({
  medianBpm: row.median_bpm,
  meter: row.meter,
  measurementCount: row.measurement_count,
}));

/**
 * The vote tally of a recording, one entry per voted dance (view
 * `recording_dance_scores`, T-210). Empty without votes, and for an id that
 * is not a UUID, which cannot exist.
 */
export async function getDanceScores(recordingId: string): Promise<DbDanceScore[]> {
  if (!recordingIdSchema.safeParse(recordingId).success) return [];
  const { data, error } = await supabase
    .from('recording_dance_scores')
    .select('dance_slug, votes, share, verified')
    .eq('recording_id', recordingId);
  if (error) throw error;
  return z.array(danceScoreRowSchema).parse(data);
}

/**
 * The tempo summary of a recording; `null` when it has no measurements, and
 * for an id that is not a UUID.
 */
export async function getTempoSummary(recordingId: string): Promise<TempoSummary | null> {
  if (!recordingIdSchema.safeParse(recordingId).success) return null;
  const { data, error } = await supabase
    .from('recording_tempo_summary')
    .select('median_bpm, meter, measurement_count')
    .eq('recording_id', recordingId)
    .maybeSingle();
  if (error) throw error;
  return tempoSummaryRowSchema.nullable().parse(data);
}

/**
 * Combines votes and tempo into one recommendation. Verified votes settle it,
 * so the measurements are only ranked when no dance is verified.
 */
export function recommend(
  scores: DbDanceScore[],
  tempo: TempoSummary | null,
  dances: readonly Dance[] = DANCES,
): Recommendation {
  const hasVerified = scores.some((score) => score.verified);
  const measured =
    hasVerified || tempo === null
      ? null
      : rankDances({ bpm: tempo.medianBpm, meter: tempo.meter ?? 'unknown' }, dances);
  return mergeRecommendation(scores, measured);
}

export interface RecommendationResult {
  /** `undefined` until both votes and tempo have loaded. */
  readonly data: Recommendation | undefined;
  /** The vote tally behind `data`, e.g. for the "Bestätigt" badge; `undefined` while loading. */
  readonly scores: DbDanceScore[] | undefined;
  /** The tempo summary behind `data`; `null` without measurements, `undefined` while loading. */
  readonly tempo: TempoSummary | null | undefined;
  readonly isPending: boolean;
  readonly isError: boolean;
  /** The first error of the two queries. */
  readonly error: Error | null;
  /** Refetches both votes and tempo. Stable across renders of the same recording. */
  readonly refetch: () => Promise<unknown>;
}

function combineResults([scores, tempo]: [
  UseQueryResult<DbDanceScore[]>,
  UseQueryResult<TempoSummary | null>,
]): Omit<RecommendationResult, 'refetch'> {
  return {
    data:
      scores.data !== undefined && tempo.data !== undefined
        ? recommend(scores.data, tempo.data)
        : undefined,
    scores: scores.data,
    tempo: tempo.data,
    isPending: scores.isPending || tempo.isPending,
    isError: scores.isError || tempo.isError,
    error: scores.error ?? tempo.error,
  };
}

/**
 * The dance recommendation for a recording, from its votes and its
 * measurements. Votes and tempo are cached separately (`queryKeys.recordings
 * .scores` and `.tempo`), so saving a vote or a measurement only needs to
 * invalidate the part it changed.
 */
export function useRecommendation(recordingId: string): RecommendationResult {
  const queryClient = useQueryClient();
  // `combine` keeps its result stable while the queries are unchanged; a
  // refetch closure built inside it would be new on every call.
  const refetch = useCallback(
    () =>
      Promise.all([
        queryClient.refetchQueries({
          queryKey: queryKeys.recordings.scores(recordingId),
          exact: true,
        }),
        queryClient.refetchQueries({
          queryKey: queryKeys.recordings.tempo(recordingId),
          exact: true,
        }),
      ]),
    [queryClient, recordingId],
  );
  const combined = useQueries({
    queries: [
      {
        queryKey: queryKeys.recordings.scores(recordingId),
        queryFn: () => getDanceScores(recordingId),
      },
      {
        queryKey: queryKeys.recordings.tempo(recordingId),
        queryFn: () => getTempoSummary(recordingId),
      },
    ],
    combine: combineResults,
  });
  return useMemo(() => ({ ...combined, refetch }), [combined, refetch]);
}
