import { PostgrestError } from '@supabase/supabase-js';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { AlreadyVotedError, useRemoveVote, useSubmitMeasurement, useSubmitVote } from './feedback';
import { queryKeys } from './keys';

jest.mock('@/lib/supabase', () => ({
  supabase: { from: jest.fn() },
}));

const from = supabase.from as unknown as jest.Mock;

// query-core batches observer updates on a `setTimeout(0)`, which fires after
// `act` has ended (React warns, and Jest sees a pending timer). Flush them
// synchronously so every update lands inside `act`.
notifyManager.setScheduler((callback) => callback());

const RECORDING_ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';

function dbError(message: string, code = 'XX000') {
  return new PostgrestError({ message, details: '', hint: '', code });
}

// What supabase-js really returns for a failed request: a plain object, not a
// `PostgrestError` instance (only `throwOnError()` creates those).
function plainDbError(message: string, code: string) {
  return { message, details: '', hint: '', code };
}

function createWrapper() {
  const client = new QueryClient({
    // gcTime: Infinity schedules no garbage-collection timers that would keep Jest running.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { invalidate, wrapper: Wrapper };
}

/** A `from(table).insert(row)` call resolving to `result`. */
function mockInsert(result: { error: unknown }) {
  const insert = jest.fn(async () => ({ data: null, ...result }));
  from.mockReturnValue({ insert });
  return insert;
}

/** A `from(table).delete().eq().eq()` chain resolving to `result`. */
function mockDelete(result: { error: unknown }) {
  const secondEq = jest.fn(async () => ({ data: null, ...result }));
  const firstEq = jest.fn(() => ({ eq: secondEq }));
  const del = jest.fn(() => ({ eq: firstEq }));
  from.mockReturnValue({ delete: del });
  return { del, firstEq, secondEq };
}

afterEach(() => {
  jest.clearAllMocks();
});

describe('useSubmitMeasurement', () => {
  it('saves the measurement for the recording, rounded to one decimal', async () => {
    const insert = mockInsert({ error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitMeasurement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        recordingId: RECORDING_ID,
        bpm: 87.04,
        meter: 'triple',
        confidence: 0.82,
        source: 'device',
      });
    });

    expect(from).toHaveBeenCalledWith('measurements');
    expect(insert).toHaveBeenCalledWith({
      recording_id: RECORDING_ID,
      bpm: 87,
      meter: 'triple',
      confidence: 0.82,
      source: 'device',
    });
  });

  it('sends an unknown meter and a missing confidence as null', async () => {
    const insert = mockInsert({ error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitMeasurement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        recordingId: RECORDING_ID,
        bpm: 120,
        meter: null,
        source: 'tap',
      });
    });

    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ meter: null, confidence: null }));
  });

  it.each([
    ['an implausible BPM', { bpm: 300 }],
    ['a confidence above 1', { confidence: 1.5 }],
    ['a recording id that is not a UUID', { recordingId: 'nope' }],
  ])('rejects %s without calling the database', async (_, override) => {
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitMeasurement(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          recordingId: RECORDING_ID,
          bpm: 120,
          meter: 'duple',
          source: 'tap',
          ...override,
        }),
      ).rejects.toThrow();
    });

    expect(from).not.toHaveBeenCalled();
  });

  it("invalidates the recording's tempo summary after saving", async () => {
    mockInsert({ error: null });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitMeasurement(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, bpm: 120, source: 'tap' });
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.recordings.tempo(RECORDING_ID),
    });
  });

  it('reports a database error and invalidates nothing', async () => {
    mockInsert({ error: dbError('insert denied') });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitMeasurement(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ recordingId: RECORDING_ID, bpm: 120, source: 'tap' }),
      ).rejects.toThrow('insert denied');
    });

    expect(invalidate).not.toHaveBeenCalled();
  });
});

describe('useSubmitVote', () => {
  it('saves the vote', async () => {
    const insert = mockInsert({ error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' });
    });

    expect(from).toHaveBeenCalledWith('dance_votes');
    expect(insert).toHaveBeenCalledWith({ recording_id: RECORDING_ID, dance_slug: 'slow-waltz' });
  });

  it("invalidates the recording's dance scores after voting", async () => {
    mockInsert({ error: null });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' });
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.recordings.scores(RECORDING_ID),
    });
  });

  it('maps a duplicate vote to AlreadyVotedError', async () => {
    mockInsert({
      error: plainDbError(
        'duplicate key value violates unique constraint "dance_votes_recording_user_dance_key"',
        '23505',
      ),
    });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    let error: unknown;
    await act(async () => {
      error = await result.current
        .mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' })
        .catch((e: unknown) => e);
    });

    expect(error).toBeInstanceOf(AlreadyVotedError);
    expect(error).toMatchObject({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' });
  });

  it('still refreshes the dance scores when the vote already existed', async () => {
    mockInsert({ error: plainDbError('duplicate key value', '23505') });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await result.current
        .mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' })
        .catch(() => undefined);
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.recordings.scores(RECORDING_ID),
    });
  });

  it('passes other database errors through', async () => {
    mockInsert({ error: dbError('insert denied', '42501') });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    let error: unknown;
    await act(async () => {
      error = await result.current
        .mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' })
        .catch((e: unknown) => e);
    });

    expect(error).toBeInstanceOf(PostgrestError);
    expect(error).not.toBeInstanceOf(AlreadyVotedError);
  });

  it('rejects an empty dance slug without calling the database', async () => {
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: '' }),
      ).rejects.toThrow();
    });

    expect(from).not.toHaveBeenCalled();
  });
});

describe('useRemoveVote', () => {
  it("deletes the user's vote for that recording and dance", async () => {
    const { del, firstEq, secondEq } = mockDelete({ error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useRemoveVote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' });
    });

    expect(from).toHaveBeenCalledWith('dance_votes');
    expect(del).toHaveBeenCalled();
    expect(firstEq).toHaveBeenCalledWith('recording_id', RECORDING_ID);
    expect(secondEq).toHaveBeenCalledWith('dance_slug', 'slow-waltz');
  });

  it("invalidates the recording's dance scores after removing", async () => {
    mockDelete({ error: null });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useRemoveVote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' });
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.recordings.scores(RECORDING_ID),
    });
  });

  it('reports a database error', async () => {
    mockDelete({ error: dbError('delete denied') });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useRemoveVote(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'slow-waltz' }),
      ).rejects.toThrow('delete denied');
    });
  });
});
