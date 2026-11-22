import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useDances } from '@/api/dances';
import { DANCES } from '@/domain/dances';

let mockResponse: { data: unknown; error: { message: string } | null };

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: async () => mockResponse }) },
}));

const RUMBA_ROW = {
  slug: 'rumba',
  name_de: 'Rumba',
  category: 'latin',
  meter: 'duple',
  beats_per_bar: 4,
  tpm_min: 25,
  tpm_max: 27,
  tempo_source: 'WDSF (via Wikipedia)',
};

async function renderUseDances() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useDances(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  return result;
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('useDances', () => {
  it('returns the dances from the database and keeps them fresh', async () => {
    mockResponse = { data: [RUMBA_ROW], error: null };

    const result = await renderUseDances();

    expect(result.current.data).toEqual([
      expect.objectContaining({ slug: 'rumba', nameDe: 'Rumba' }),
    ]);
    expect(result.current.isStale).toBe(false);
  });

  it('returns the built-in dances on error and marks them stale for a retry', async () => {
    mockResponse = { data: null, error: { message: 'service unavailable' } };

    const result = await renderUseDances();

    expect(result.current.data).toBe(DANCES);
    expect(result.current.isStale).toBe(true);
  });
});
