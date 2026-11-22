import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useDances } from '@/api/dances';
import { queryKeys } from '@/api/keys';
import { supabase } from '@/lib/supabase';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

const mockFrom = jest.mocked(supabase.from);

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
  return { queryClient, result };
}

describe('useDances', () => {
  it('loads the dances from Supabase and caches them under the dances key', async () => {
    mockFrom.mockReturnValue({
      select: async () => ({ data: [RUMBA_ROW], error: null }),
    } as unknown as ReturnType<typeof supabase.from>);

    const { result, queryClient } = await renderUseDances();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      expect.objectContaining({ slug: 'rumba', nameDe: 'Rumba' }),
    ]);
    expect(queryClient.getQueryData(queryKeys.dances.all)).toBe(result.current.data);
    expect(mockFrom).toHaveBeenCalledWith('dances');
  });
});
