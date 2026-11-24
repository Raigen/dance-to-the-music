import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

/**
 * Changes the cached scores and own votes of a recording as if the vote change
 * had been saved. Returns whether it changed anything, so a rollback only
 * undoes what was applied.
 */
function applyVoteToCache(
  queryClient: QueryClient,
  { recordingId, danceSlug }: VoteInput,
  delta: 1 | -1,
): boolean {
  const scoresKey = queryKeys.recordings.scores(recordingId);
  const ownVotesKey = queryKeys.recordings.ownVotes(recordingId);
  const ownVotes = queryClient.getQueryData<string[]>(ownVotesKey);
  // Only count the change when it changes something, as far as we know.
  if (ownVotes?.includes(danceSlug) === delta > 0) return false;
  queryClient.setQueryData<DbDanceScore[]>(
    scoresKey,
    (scores) => scores && applyVote(scores, danceSlug, delta),
  );
  if (ownVotes) {
    const others = ownVotes.filter((slug) => slug !== danceSlug);
    queryClient.setQueryData(ownVotesKey, delta > 0 ? [...others, danceSlug] : others);
  }
  return true;
}

/**
 * A vote mutation with an optimistic update: the recording's dance scores
 * and the user's own votes change in the cache right away, and the change is
 * undone when the write fails (e.g. `AlreadyVotedError`). Only this vote's
 * change is undone, so another vote in flight keeps its optimistic state.
 *
 * Once the last vote write of the recording has settled, scores and own votes
 * are refetched, since after a failure the cache may be the part that was
 * out of date. Refetching earlier would replace the optimistic state of the
 * votes still in flight. The mutation stays pending until that refetch is
 * done, so a button tied to `isPending` doesn't flip back too early.
 */
function useVoteMutation(mutationFn: (input: VoteInput) => Promise<void>, delta: 1 | -1) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: queryKeys.mutations.votes,
    mutationFn,
    onMutate: async (input) => {
      // A refetch already in flight would overwrite the optimistic change.
      await Promise.all([
        queryClient.cancelQueries({
          queryKey: queryKeys.recordings.scores(input.recordingId),
          exact: true,
        }),
        queryClient.cancelQueries({
          queryKey: queryKeys.recordings.ownVotes(input.recordingId),
          exact: true,
        }),
      ]);
      return { applied: applyVoteToCache(queryClient, input, delta) };
    },
    onError: (_error, input, context) => {
      if (context?.applied) applyVoteToCache(queryClient, input, delta > 0 ? -1 : 1);
    },
    onSettled: async (_data, _error, { recordingId }) => {
      // This mutation still counts as pending here.
      const inFlight = queryClient.isMutating({
        mutationKey: queryKeys.mutations.votes,
        predicate: (mutation) =>
          (mutation.state.variables as VoteInput | undefined)?.recordingId === recordingId,
      });
      if (inFlight > 1) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.recordings.scores(recordingId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.recordings.ownVotes(recordingId) }),
      ]);
    },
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
