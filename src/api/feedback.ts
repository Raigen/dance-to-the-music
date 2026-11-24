import { PostgrestError } from '@supabase/supabase-js';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import type { DbDanceScore } from '@/domain/mergeRecommendation';
import { isPlausibleBpm, roundBpm } from '@/domain/tempo';
import { applyVote } from '@/domain/votes';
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
  if (error instanceof PostgrestError && error.code === UNIQUE_VIOLATION) {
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

const ownVoteRowSchema = z.object({ dance_slug: z.string() });

/**
 * The slugs of the dances the signed-in user voted for on a recording.
 * Empty without a session, and for an id that is not a UUID.
 */
export async function getOwnVotes(recordingId: string): Promise<string[]> {
  if (!recordingIdSchema.safeParse(recordingId).success) return [];
  // Reads the stored session; no network request.
  const { data: auth, error: authError } = await supabase.auth.getSession();
  if (authError) throw authError;
  if (!auth.session) return [];
  const { data, error } = await supabase
    .from('dance_votes')
    .select('dance_slug')
    .eq('recording_id', recordingId)
    .eq('user_id', auth.session.user.id);
  if (error) throw error;
  return z
    .array(ownVoteRowSchema)
    .parse(data)
    .map((row) => row.dance_slug);
}

/** The dances the signed-in user voted for on a recording (see `getOwnVotes`). */
export function useOwnVotes(recordingId: string) {
  return useQuery({
    queryKey: queryKeys.recordings.ownVotes(recordingId),
    queryFn: () => getOwnVotes(recordingId),
  });
}

/** The cached state an optimistic vote change replaced, for the rollback. */
interface VoteSnapshot {
  readonly scores: DbDanceScore[] | undefined;
  readonly ownVotes: string[] | undefined;
}

/**
 * A vote mutation with an optimistic update: the recording's dance scores
 * and the user's own votes change in the cache right away, go back to the
 * snapshot when the write fails (e.g. `AlreadyVotedError`), and are refetched
 * either way, since after a failure the cache may be the part that was out of
 * date. The mutation stays pending until that refetch is done, so a button
 * tied to `isPending` doesn't flip back before the fresh data is there.
 */
function useVoteMutation(mutationFn: (input: VoteInput) => Promise<void>, delta: 1 | -1) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: queryKeys.mutations.votes,
    mutationFn,
    onMutate: async ({ recordingId, danceSlug }): Promise<VoteSnapshot> => {
      const scoresKey = queryKeys.recordings.scores(recordingId);
      const ownVotesKey = queryKeys.recordings.ownVotes(recordingId);
      // A refetch already in flight would overwrite the optimistic change.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: scoresKey, exact: true }),
        queryClient.cancelQueries({ queryKey: ownVotesKey, exact: true }),
      ]);
      const snapshot: VoteSnapshot = {
        scores: queryClient.getQueryData<DbDanceScore[]>(scoresKey),
        ownVotes: queryClient.getQueryData<string[]>(ownVotesKey),
      };
      const voted = snapshot.ownVotes?.includes(danceSlug);
      // Only count the change when it changes something, as far as we know.
      if (voted === delta > 0) return snapshot;
      if (snapshot.scores) {
        queryClient.setQueryData(scoresKey, applyVote(snapshot.scores, danceSlug, delta));
      }
      if (snapshot.ownVotes) {
        const others = snapshot.ownVotes.filter((slug) => slug !== danceSlug);
        queryClient.setQueryData(ownVotesKey, delta > 0 ? [...others, danceSlug] : others);
      }
      return snapshot;
    },
    onError: (_error, { recordingId }, snapshot) => {
      if (!snapshot) return;
      if (snapshot.scores) {
        queryClient.setQueryData(queryKeys.recordings.scores(recordingId), snapshot.scores);
      }
      if (snapshot.ownVotes) {
        queryClient.setQueryData(queryKeys.recordings.ownVotes(recordingId), snapshot.ownVotes);
      }
    },
    onSettled: (_data, _error, { recordingId }) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.recordings.scores(recordingId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.recordings.ownVotes(recordingId) }),
      ]),
  });
}

/** Casts a vote, with an optimistic update (see `useVoteMutation`). */
export function useSubmitVote() {
  return useVoteMutation(submitVote, 1);
}

/** Withdraws a vote, with an optimistic update (see `useVoteMutation`). */
export function useRemoveVote() {
  return useVoteMutation(removeVote, -1);
}
