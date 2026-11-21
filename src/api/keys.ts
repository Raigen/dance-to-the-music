/**
 * Query key factory. Every TanStack Query key in the app comes from here.
 *
 * Keys are hierarchical: `scores` and `tempo` sit below `byId`, so
 * invalidating `recordings.byId(id)` also refreshes that recording's
 * derived data.
 */
const recordingsRoot = ['recordings'] as const;
const recordingDetail = (id: string) => [...recordingsRoot, 'detail', id] as const;

export const queryKeys = {
  recordings: {
    search: (q: string) => [...recordingsRoot, 'search', q] as const,
    byId: recordingDetail,
    scores: (id: string) => [...recordingDetail(id), 'scores'] as const,
    tempo: (id: string) => [...recordingDetail(id), 'tempo'] as const,
  },
  dances: {
    all: ['dances'] as const,
  },
};
