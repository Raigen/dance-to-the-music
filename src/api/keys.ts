/**
 * Query key factory. Every TanStack Query key in the app comes from here,
 * and so do the mutation keys (`mutations`).
 *
 * Keys are hierarchical: `scores` and `tempo` sit below `byId`, so
 * invalidating `recordings.byId(id)` also refreshes that recording's
 * derived data. Other prefix-matching calls (`setQueriesData`,
 * `removeQueries`, `cancelQueries`, `refetchQueries`) on `byId` hit scores
 * and tempo too, which hold differently shaped data: use `setQueryData` /
 * `getQueryData` or pass `exact: true` to target only the recording itself.
 */
const recordingsRoot = ['recordings'] as const;
const recordingSearches = () => [...recordingsRoot, 'search'] as const;
const recordingDetail = (id: string) => [...recordingsRoot, 'detail', id] as const;

export const queryKeys = {
  session: ['session'] as const,
  recordings: {
    /** Prefix of every search, for invalidating all of them at once. */
    searches: recordingSearches,
    search: (q: string) => [...recordingSearches(), q] as const,
    byId: recordingDetail,
    scores: (id: string) => [...recordingDetail(id), 'scores'] as const,
    tempo: (id: string) => [...recordingDetail(id), 'tempo'] as const,
    /** The dances the signed-in user voted for on this recording. */
    ownVotes: (id: string) => [...recordingDetail(id), 'ownVotes'] as const,
  },
  dances: {
    all: ['dances'] as const,
  },
  mutations: {
    /** Casting and withdrawing votes, e.g. for `useMutationState`. */
    votes: ['votes'] as const,
  },
};
