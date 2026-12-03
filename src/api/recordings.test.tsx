import { PostgrestError } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { queryKeys } from './keys';
import { useRecording, useRecordingSearch, useUpsertRecording } from './recordings';

jest.mock('@/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), from: jest.fn() },
}));

const rpc = supabase.rpc as unknown as jest.Mock;
const from = supabase.from as unknown as jest.Mock;

const RECORDING_ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';

const ROW = {
  id: RECORDING_ID,
  isrc: 'DEDEM2600001',
  fingerprint: null,
  title: 'Demo: Mondscheinwalzer',
  artist: 'Demo Orchester',
  version_label: null,
  duration_ms: 180000,
  created_by: null,
  created_at: '2026-11-22T10:00:00Z',
};

const RECORDING = {
  id: RECORDING_ID,
  isrc: 'DEDEM2600001',
  title: 'Demo: Mondscheinwalzer',
  artist: 'Demo Orchester',
  versionLabel: null,
  durationMs: 180000,
};

function dbError(message: string) {
  return new PostgrestError({ message, details: '', hint: '', code: 'XX000' });
}

function createWrapper() {
  const client = new QueryClient({
    // gcTime: Infinity schedules no garbage-collection timers that would keep Jest running.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { client, wrapper: Wrapper };
}

/** A `from('recordings').select().eq().maybeSingle()` chain resolving to `result`. */
function mockSelectSingle(result: { data: unknown; error: unknown }) {
  const maybeSingle = jest.fn(async () => result);
  const eq = jest.fn(() => ({ maybeSingle }));
  const select = jest.fn(() => ({ eq }));
  from.mockReturnValue({ select });
  return { select, eq, maybeSingle };
}

afterEach(() => {
  jest.clearAllMocks();
});

describe('useRecordingSearch', () => {
  it.each(['', 'a', ' a '])('does not search for %j', async (q) => {
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecordingSearch(q), { wrapper });

    expect(result.current.fetchStatus).toBe('idle');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('searches from two characters and maps the rows', async () => {
    rpc.mockResolvedValue({ data: [ROW], error: null });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecordingSearch(' mo '), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(rpc).toHaveBeenCalledWith('search_recordings', { q: 'mo' });
    expect(result.current.data).toEqual([RECORDING]);
  });

  it('shares the cache entry for queries that differ only in outer spaces', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { client, wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecordingSearch('walzer '), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(client.getQueryData(queryKeys.recordings.search('walzer'))).toEqual([]);
  });

  it('reports an error when the search fails', async () => {
    rpc.mockResolvedValue({ data: null, error: dbError('boom') });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecordingSearch('walzer'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('boom');
  });

  it('reports an error when the response has an unexpected shape', async () => {
    rpc.mockResolvedValue({ data: [{ id: 'not-a-recording' }], error: null });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecordingSearch('walzer'), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe('useRecording', () => {
  it('loads a recording by id', async () => {
    const chain = mockSelectSingle({ data: ROW, error: null });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecording(RECORDING_ID), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(from).toHaveBeenCalledWith('recordings');
    expect(chain.eq).toHaveBeenCalledWith('id', RECORDING_ID);
    expect(result.current.data).toEqual(RECORDING);
  });

  it('returns null when the recording does not exist', async () => {
    mockSelectSingle({ data: null, error: null });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecording(RECORDING_ID), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it('returns null without querying for an id that is not a UUID', async () => {
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecording('new'), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it('accepts ids without RFC version bits, as Postgres does', async () => {
    const seedId = '00000000-0000-0000-0000-000000000001';
    mockSelectSingle({ data: { ...ROW, id: seedId }, error: null });
    const { wrapper } = createWrapper();

    const { result } = await renderHook(() => useRecording(seedId), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.id).toBe(seedId);
  });
});

describe('useUpsertRecording', () => {
  it('sends the normalized input and returns the recording id', async () => {
    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    let id: string | undefined;
    await act(async () => {
      id = await result.current.mutateAsync({
        title: '  Mondscheinwalzer ',
        artist: 'Demo Orchester',
        isrc: 'dedem2600001',
        versionLabel: ' ',
      });
    });

    expect(id).toBe(RECORDING_ID);
    expect(rpc).toHaveBeenCalledWith('upsert_recording', {
      p_title: 'Mondscheinwalzer',
      p_artist: 'Demo Orchester',
      p_isrc: 'DEDEM2600001',
      p_version_label: undefined,
    });
  });

  it('rejects invalid input with German messages, without calling the database', async () => {
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ title: ' ', artist: 'Demo Orchester', isrc: 'nope' }),
      ).rejects.toMatchObject({
        issues: [
          expect.objectContaining({ path: ['title'], message: 'Bitte gib einen Titel ein.' }),
          expect.objectContaining({ path: ['isrc'], message: expect.stringContaining('ISRC') }),
        ],
      });
    });

    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects text over the database limits, counting after trimming', async () => {
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          title: 'a'.repeat(201),
          artist: 'b'.repeat(201),
          versionLabel: 'c'.repeat(101),
        }),
      ).rejects.toMatchObject({
        issues: [
          expect.objectContaining({
            path: ['title'],
            message: 'Der Titel darf höchstens 200 Zeichen lang sein.',
          }),
          expect.objectContaining({
            path: ['artist'],
            message: 'Der Interpret darf höchstens 200 Zeichen lang sein.',
          }),
          expect.objectContaining({
            path: ['versionLabel'],
            message: 'Die Version darf höchstens 100 Zeichen lang sein.',
          }),
        ],
      });
    });
    expect(rpc).not.toHaveBeenCalled();

    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    await act(async () => {
      await result.current.mutateAsync({
        title: ` ${'a'.repeat(200)} `,
        artist: 'b'.repeat(200),
        versionLabel: 'c'.repeat(100),
      });
    });
    expect(rpc).toHaveBeenCalledWith(
      'upsert_recording',
      expect.objectContaining({ p_title: 'a'.repeat(200) }),
    );
  });

  it.each([' ', '', null, undefined])('treats ISRC %j as not given', async (isrc) => {
    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        title: 'Mondscheinwalzer',
        artist: 'Demo Orchester',
        isrc,
        versionLabel: null,
      });
    });

    expect(rpc).toHaveBeenCalledWith(
      'upsert_recording',
      expect.objectContaining({ p_isrc: undefined, p_version_label: undefined }),
    );
  });

  it('invalidates all searches after saving', async () => {
    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    const { client, wrapper } = createWrapper();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ title: 'Mondscheinwalzer', artist: 'Demo Orchester' });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.recordings.searches() });
  });

  it('reports a database error', async () => {
    rpc.mockResolvedValue({ data: null, error: dbError('insert denied') });
    const { wrapper } = createWrapper();
    const { result } = await renderHook(() => useUpsertRecording(), { wrapper });

    await act(async () => {
      await expect(
        result.current.mutateAsync({ title: 'Mondscheinwalzer', artist: 'Demo Orchester' }),
      ).rejects.toThrow('insert denied');
    });
  });
});
