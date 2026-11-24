import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { isPlausibleBpm, roundBpm } from '@/domain/tempo';
import { supabase } from '@/lib/supabase';

import { queryKeys } from './keys';
import { recordingIdSchema } from './recordings';

/** Postgres error code for a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/** The user already voted for this dance on this recording. */
export class AlreadyVotedError extends Error {
  constructor(
    readonly recordingId: string,
    readonly danceSlug: string,
  ) {
    super('Du hast für diesen Tanz schon abgestimmt.');
    this.name = 'AlreadyVotedError';
  }
}

export const measurementInputSchema = z.object({
  recordingId: recordingIdSchema,
  bpm: z.number().refine(isPlausibleBpm, 'Das Tempo liegt außerhalb von 40–260 BPM.'),
  /** `null` or missing when the meter could not be determined. */
  meter: z.enum(['triple', 'duple']).nullish(),
  /** How sure the analyzer is, 0–1; missing for tapped or imported tempi. */
  confidence: z.number().min(0).max(1).nullish(),
  source: z.enum(['device', 'tap', 'import']),
});

/** A tempo measurement to save for a recording. */
export type MeasurementInput = z.input<typeof measurementInputSchema>;

export const voteInputSchema = z.object({
  recordingId: recordingIdSchema,
  danceSlug: z.string().min(1),
});

/** One user's "this dance fits" for a recording. */
export type VoteInput = z.input<typeof voteInputSchema>;

/** Saves a measurement for the signed-in user (table `measurements`). */
export async function submitMeasurement(input: MeasurementInput): Promise<void> {
  const measurement = measurementInputSchema.parse(input);
  const { error } = await supabase.from('measurements').insert({
    recording_id: measurement.recordingId,
    // The column is numeric(5, 1); rounding here keeps the stored value predictable.
    bpm: roundBpm(measurement.bpm),
    meter: measurement.meter ?? null,
    confidence: measurement.confidence ?? null,
    source: measurement.source,
  });
  if (error) throw error;
}

/**
 * Saves the signed-in user's vote (table `dance_votes`). A second vote for
 * the same recording and dance rejects with `AlreadyVotedError`.
 */
export async function submitVote(input: VoteInput): Promise<void> {
  const vote = voteInputSchema.parse(input);
  const { error } = await supabase
    .from('dance_votes')
    .insert({ recording_id: vote.recordingId, dance_slug: vote.danceSlug });
  // supabase-js returns database errors as plain objects, not `PostgrestError`
  // instances, so only the code can identify them.
  if (error?.code === UNIQUE_VIOLATION) {
    throw new AlreadyVotedError(vote.recordingId, vote.danceSlug);
  }
  if (error) throw error;
}

/**
 * Withdraws the signed-in user's vote. Row Level Security limits the delete
 * to the user's own rows, so other users' votes for the same dance stay.
 * Removing a vote that does not exist succeeds.
 */
export async function removeVote(input: VoteInput): Promise<void> {
  const vote = voteInputSchema.parse(input);
  const { error } = await supabase
    .from('dance_votes')
    .delete()
    .eq('recording_id', vote.recordingId)
    .eq('dance_slug', vote.danceSlug);
  if (error) throw error;
}

/** Saves a measurement and refreshes the recording's tempo summary. */
export function useSubmitMeasurement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitMeasurement,
    onSuccess: (_, input) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.recordings.tempo(input.recordingId) }),
  });
}

/**
 * Casts a vote. The recording's dance scores are refreshed whether or not it
 * worked: after a failure (e.g. `AlreadyVotedError`) the cached scores may be
 * the ones that are out of date, and an optimistic update needs the real state.
 * The mutation stays pending until that refetch is done, so a button tied to
 * `isPending` doesn't flip back before the fresh scores are there.
 */
export function useSubmitVote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: submitVote,
    onSettled: (_data, _error, input) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.recordings.scores(input.recordingId) }),
  });
}

/** Withdraws a vote; refreshes the recording's dance scores like `useSubmitVote`. */
export function useRemoveVote() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeVote,
    onSettled: (_data, _error, input) =>
      queryClient.invalidateQueries({ queryKey: queryKeys.recordings.scores(input.recordingId) }),
  });
}
