import { PostgrestError } from '@supabase/supabase-js';
import { notifyManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import type { DbDanceScore } from '@/domain/mergeRecommendation';

import {
  AlreadyVotedError,
  useOwnVotes,
  useRemoveVote,
  useSubmitMeasurement,
  useSubmitVote,
} from './feedback';
import { queryKeys } from './keys';

jest.mock('@/lib/supabase', () => ({
  supabase: { from: jest.fn(), auth: { getSession: jest.fn() } },
}));

const from = supabase.from as unknown as jest.Mock;
const getSession = supabase.auth.getSession as unknown as jest.Mock;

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
  return { client, invalidate, wrapper: Wrapper };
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

/** A promise to resolve by hand, to look at the cache while a write is in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function score(slug: string, votes: number, share: number, verified = false): DbDanceScore {
  return { slug, votes, share, verified };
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

describe('useOwnVotes', () => {
  /** A `from(table).select().eq().eq()` chain resolving to `result`. */
  function mockSelect(result: { data: unknown; error: unknown }) {
    const secondEq = jest.fn(async () => result);
    const firstEq = jest.fn(() => ({ eq: secondEq }));
    const select = jest.fn(() => ({ eq: firstEq }));
    from.mockReturnValue({ select });
    return { select, firstEq, secondEq };
  }

  it("reads the signed-in user's votes for the recording", async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
    const { select, firstEq, secondEq } = mockSelect({
      data: [{ dance_slug: 'tango' }, { dance_slug: 'jive' }],
      error: null,
    });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useOwnVotes(RECORDING_ID), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(['tango', 'jive']));
    expect(from).toHaveBeenCalledWith('dance_votes');
    expect(select).toHaveBeenCalledWith('dance_slug');
    expect(firstEq).toHaveBeenCalledWith('recording_id', RECORDING_ID);
    expect(secondEq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('is empty without a session', async () => {
    getSession.mockResolvedValue({ data: { session: null }, error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useOwnVotes(RECORDING_ID), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(from).not.toHaveBeenCalled();
  });

  it('is empty for an id that is not a UUID, without querying', async () => {
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useOwnVotes('not-a-uuid'), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(getSession).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });

  it('reports a database error', async () => {
    getSession.mockResolvedValue({ data: { session: { user: { id: 'user-1' } } }, error: null });
    mockSelect({ data: null, error: dbError('select denied') });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useOwnVotes(RECORDING_ID), { wrapper });

    await waitFor(() => expect(result.current.error?.message).toBe('select denied'));
  });
});

describe('optimistic vote updates', () => {
  const scoresKey = queryKeys.recordings.scores(RECORDING_ID);
  const ownVotesKey = queryKeys.recordings.ownVotes(RECORDING_ID);

  it('counts a vote in the cache before the write finishes', async () => {
    const write = deferred<{ data: null; error: null }>();
    from.mockReturnValue({ insert: jest.fn(() => write.promise) });
    const { client, wrapper } = createWrapper();
    client.setQueryData(scoresKey, [score('tango', 1, 1)]);
    client.setQueryData(ownVotesKey, []);
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    let done: Promise<void> | undefined;
    await act(async () => {
      done = result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'jive' });
    });

    expect(client.getQueryData(scoresKey)).toEqual([score('tango', 1, 0.5), score('jive', 1, 0.5)]);
    expect(client.getQueryData(ownVotesKey)).toEqual(['jive']);

    await act(async () => {
      write.resolve({ data: null, error: null });
      await done;
    });
  });

  it('takes a withdrawn vote out of the cache before the write finishes', async () => {
    const write = deferred<{ data: null; error: null }>();
    const secondEq = jest.fn(() => write.promise);
    from.mockReturnValue({ delete: () => ({ eq: () => ({ eq: secondEq }) }) });
    const { client, wrapper } = createWrapper();
    client.setQueryData(scoresKey, [score('tango', 2, 1)]);
    client.setQueryData(ownVotesKey, ['tango']);
    const { result } = await renderHook(() => useRemoveVote(), { wrapper });

    let done: Promise<void> | undefined;
    await act(async () => {
      done = result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'tango' });
    });

    expect(client.getQueryData(scoresKey)).toEqual([score('tango', 1, 1)]);
    expect(client.getQueryData(ownVotesKey)).toEqual([]);

    await act(async () => {
      write.resolve({ data: null, error: null });
      await done;
    });
  });

  it('rolls the cache back when the write fails', async () => {
    mockInsert({ error: dbError('duplicate key value', '23505') });
    const { client, invalidate, wrapper } = createWrapper();
    const before = [score('tango', 1, 1)];
    client.setQueryData(scoresKey, before);
    client.setQueryData(ownVotesKey, []);
    // Keep the refetch after the failure from replacing the rolled-back data.
    invalidate.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await result.current
        .mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'tango' })
        .catch(() => undefined);
    });

    expect(client.getQueryData(scoresKey)).toEqual(before);
    expect(client.getQueryData(ownVotesKey)).toEqual([]);
  });

  it('leaves the cache alone when the vote is already counted', async () => {
    const write = deferred<{ data: null; error: null }>();
    from.mockReturnValue({ insert: jest.fn(() => write.promise) });
    const { client, wrapper } = createWrapper();
    const scores = [score('tango', 1, 1)];
    client.setQueryData(scoresKey, scores);
    client.setQueryData(ownVotesKey, ['tango']);
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    let done: Promise<void> | undefined;
    await act(async () => {
      done = result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'tango' });
    });

    expect(client.getQueryData(scoresKey)).toEqual(scores);

    await act(async () => {
      write.resolve({ data: null, error: null });
      await done;
    });
  });

  it('keeps the optimistic state of a vote still in flight', async () => {
    const writes = {
      tango: deferred<{ data: null; error: unknown }>(),
      jive: deferred<{ data: null; error: unknown }>(),
    };
    from.mockReturnValue({
      insert: jest.fn((row: { dance_slug: 'tango' | 'jive' }) => writes[row.dance_slug].promise),
    });
    const { client, invalidate, wrapper } = createWrapper();
    client.setQueryData(scoresKey, []);
    client.setQueryData(ownVotesKey, []);
    const { result: tango } = await renderHook(() => useSubmitVote(), { wrapper });
    const { result: jive } = await renderHook(() => useSubmitVote(), { wrapper });

    let tangoDone: Promise<unknown> | undefined;
    let jiveDone: Promise<unknown> | undefined;
    await act(async () => {
      tangoDone = tango.current
        .mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'tango' })
        .catch(() => undefined);
      jiveDone = jive.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'jive' });
    });
    expect(client.getQueryData(ownVotesKey)).toEqual(['tango', 'jive']);

    // Tango fails while Jive is still saving: only Tango is rolled back, and
    // nothing is refetched yet, which would drop Jive's optimistic vote.
    await act(async () => {
      writes.tango.resolve({ data: null, error: dbError('offline') });
      await tangoDone;
    });

    expect(client.getQueryData(ownVotesKey)).toEqual(['jive']);
    expect(client.getQueryData(scoresKey)).toEqual([score('jive', 1, 1)]);
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => {
      writes.jive.resolve({ data: null, error: null });
      await jiveDone;
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: scoresKey });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ownVotesKey });
  });

  it("refreshes the user's own votes after a vote", async () => {
    mockInsert({ error: null });
    const { invalidate, wrapper } = createWrapper();
    const { result } = await renderHook(() => useSubmitVote(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ recordingId: RECORDING_ID, danceSlug: 'jive' });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ownVotesKey });
  });
});
