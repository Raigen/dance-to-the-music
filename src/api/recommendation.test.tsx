import { PostgrestError } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { queryKeys } from './keys';
import { useRecommendation } from './recommendation';

jest.mock('@/lib/supabase', () => ({
  supabase: { from: jest.fn() },
}));

const from = supabase.from as unknown as jest.Mock;

const RECORDING_ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';

interface Responses {
  scores: { data: unknown; error: unknown };
  tempo: { data: unknown; error: unknown };
}

/**
 * Answers `from('recording_dance_scores').select().eq()` with `scores` and
 * `from('recording_tempo_summary').select().eq().maybeSingle()` with `tempo`.
 */
function mockViews({ scores, tempo }: Responses) {
  const eq = jest.fn();
  from.mockImplementation((view: string) => ({
    select: () => ({
      eq: (column: string, value: string) => {
        eq(view, column, value);
        if (view === 'recording_dance_scores') return Promise.resolve(scores);
        return { maybeSingle: async () => tempo };
      },
    }),
  }));
  return { eq };
}

function ok(data: unknown) {
  return { data, error: null };
}

function dbError(message: string) {
  return {
    data: null,
    error: new PostgrestError({ message, details: '', hint: '', code: 'XX000' }),
  };
}

function scoreRow(dance_slug: string, votes: number, share: number, verified: boolean) {
  return { recording_id: RECORDING_ID, dance_slug, votes, share, verified };
}

function createWrapper() {
  const client = new QueryClient({
    // gcTime: Infinity schedules no garbage-collection timers that would keep Jest running.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper: Wrapper };
}

async function renderRecommendation(recordingId = RECORDING_ID) {
  const { client, wrapper } = createWrapper();
  const { result, rerender } = await renderHook(() => useRecommendation(recordingId), {
    wrapper,
  });
  await waitFor(() => expect(result.current.isPending).toBe(false));
  return { client, result, rerender };
}

function slugs(candidates: readonly { slug: string }[] | undefined) {
  return candidates?.map((candidate) => candidate.slug);
}

afterEach(() => {
  jest.clearAllMocks();
});

describe('useRecommendation', () => {
  it('scenario A, verified votes: takes the database result and ignores the tempo', async () => {
    mockViews({
      scores: ok([scoreRow('cha-cha', 1, 0.2, false), scoreRow('slow-waltz', 4, 0.8, true)]),
      // 180 BPM triple = 60 TPM: Viennese Waltz would win if the tempo counted.
      tempo: ok({ median_bpm: 180, meter: 'triple', measurement_count: 3 }),
    });

    const { result } = await renderRecommendation();

    expect(result.current.data?.source).toBe('database');
    expect(slugs(result.current.data?.candidates)).toEqual(['slow-waltz', 'cha-cha']);
  });

  it('exposes the votes and the tempo behind the recommendation', async () => {
    mockViews({
      scores: ok([scoreRow('slow-waltz', 4, 1, true)]),
      tempo: ok({ median_bpm: 87, meter: null, measurement_count: 2 }),
    });

    const { result } = await renderRecommendation();

    expect(result.current.scores).toEqual([
      { slug: 'slow-waltz', votes: 4, share: 1, verified: true },
    ]);
    expect(result.current.tempo).toEqual({ medianBpm: 87, meter: null, measurementCount: 2 });
  });

  it('scenario B, two dances fit and no tempo: lists both by votes', async () => {
    mockViews({
      scores: ok([scoreRow('discofox', 2, 0.4, false), scoreRow('cha-cha', 3, 0.6, false)]),
      tempo: ok(null),
    });

    const { result } = await renderRecommendation();

    expect(result.current.data?.source).toBe('database');
    expect(slugs(result.current.data?.candidates)).toEqual(['cha-cha', 'discofox']);
  });

  it('scenario B with a tempo: combines votes and the ranked tempo', async () => {
    mockViews({
      scores: ok([scoreRow('discofox', 2, 0.4, false), scoreRow('cha-cha', 3, 0.6, false)]),
      // 122 BPM duple = 30.5 TPM: inside the Cha-Cha range (30–32).
      tempo: ok({ median_bpm: 122, meter: 'duple', measurement_count: 2 }),
    });

    const { result } = await renderRecommendation();

    expect(result.current.data?.source).toBe('combined');
    expect(slugs(result.current.data?.candidates)?.[0]).toBe('cha-cha');
  });

  it('scenario E, measurements only: ranks dances by the median BPM', async () => {
    mockViews({
      scores: ok([]),
      // 87 BPM triple = 29 TPM: Slow Waltz (28–30).
      tempo: ok({ median_bpm: 87, meter: 'triple', measurement_count: 3 }),
    });

    const { result } = await renderRecommendation();

    expect(result.current.data?.source).toBe('measurement');
    expect(slugs(result.current.data?.candidates)?.[0]).toBe('slow-waltz');
  });

  it('scenario E with an unknown meter: still ranks, without a meter penalty', async () => {
    mockViews({
      scores: ok([]),
      tempo: ok({ median_bpm: 87, meter: null, measurement_count: 3 }),
    });

    const { result } = await renderRecommendation();

    expect(result.current.data?.source).toBe('measurement');
    expect(slugs(result.current.data?.candidates)).toContain('slow-waltz');
  });

  it('scenario F, no data: recommends nothing', async () => {
    mockViews({ scores: ok([]), tempo: ok(null) });

    const { result } = await renderRecommendation();

    expect(result.current.isError).toBe(false);
    expect(result.current.data?.candidates).toEqual([]);
  });

  it('queries both views for the recording and caches them under their own keys', async () => {
    const { eq } = mockViews({ scores: ok([]), tempo: ok(null) });

    const { client } = await renderRecommendation();

    expect(eq).toHaveBeenCalledWith('recording_dance_scores', 'recording_id', RECORDING_ID);
    expect(eq).toHaveBeenCalledWith('recording_tempo_summary', 'recording_id', RECORDING_ID);
    expect(client.getQueryData(queryKeys.recordings.scores(RECORDING_ID))).toEqual([]);
    expect(client.getQueryData(queryKeys.recordings.tempo(RECORDING_ID))).toBeNull();
  });

  it('recommends nothing without querying for an id that is not a UUID', async () => {
    const { result } = await renderRecommendation('not-a-uuid');

    expect(from).not.toHaveBeenCalled();
    expect(result.current.data?.candidates).toEqual([]);
  });

  it.each([
    ['the votes', { scores: dbError('scores failed'), tempo: ok(null) }, 'scores failed'],
    ['the tempo', { scores: ok([]), tempo: dbError('tempo failed') }, 'tempo failed'],
  ])('reports an error when loading %s fails', async (_, responses, message) => {
    mockViews(responses);

    const { result } = await renderRecommendation();

    expect(result.current.isError).toBe(true);
    expect(result.current.error?.message).toBe(message);
    expect(result.current.data).toBeUndefined();
  });

  it('reports an error when a view returns an unexpected shape', async () => {
    mockViews({ scores: ok([{ dance_slug: 'jive' }]), tempo: ok(null) });

    const { result } = await renderRecommendation();

    expect(result.current.isError).toBe(true);
  });

  it('refetches votes and tempo and updates the recommendation', async () => {
    mockViews({ scores: ok([]), tempo: ok(null) });
    const { result } = await renderRecommendation();
    const { eq } = mockViews({
      scores: ok([]),
      tempo: ok({ median_bpm: 87, meter: 'triple', measurement_count: 1 }),
    });

    await act(() => result.current.refetch());

    expect(eq).toHaveBeenCalledWith('recording_dance_scores', 'recording_id', RECORDING_ID);
    expect(eq).toHaveBeenCalledWith('recording_tempo_summary', 'recording_id', RECORDING_ID);
    await waitFor(() => expect(result.current.data?.source).toBe('measurement'));
  });

  it('keeps the last recommendation when a refetch fails', async () => {
    mockViews({ scores: ok([scoreRow('jive', 3, 1, true)]), tempo: ok(null) });
    const { result } = await renderRecommendation();
    mockViews({ scores: dbError('offline'), tempo: ok(null) });

    await act(() => result.current.refetch());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(slugs(result.current.data?.candidates)).toEqual(['jive']);
  });

  it('returns the same result object across renders without changes', async () => {
    mockViews({ scores: ok([]), tempo: ok(null) });
    const { result, rerender } = await renderRecommendation();
    const first = result.current;

    await rerender({});

    expect(result.current).toBe(first);
  });
});
