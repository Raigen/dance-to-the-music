import { fetchDances, type DancesClient } from '@/api/dances';
import { DANCES } from '@/domain/dances';

const SLOW_WALTZ_ROW = {
  slug: 'slow-waltz',
  name_de: 'Langsamer Walzer',
  category: 'standard',
  meter: 'triple',
  beats_per_bar: 3,
  tpm_min: 28,
  tpm_max: 30,
  tempo_source: 'WDSF (via Wikipedia)',
};

function mockClient(response: { data: unknown; error: { message: string } | null }) {
  const select = jest.fn(async () => response);
  const from = jest.fn(() => ({ select }));
  const client: DancesClient = { from };
  return { client, from, select };
}

describe('fetchDances', () => {
  it('reads the dances table and maps rows to the domain type', async () => {
    const { client, from } = mockClient({ data: [SLOW_WALTZ_ROW], error: null });

    await expect(fetchDances(client)).resolves.toEqual([
      {
        slug: 'slow-waltz',
        nameDe: 'Langsamer Walzer',
        category: 'standard',
        meter: 'triple',
        beatsPerBar: 3,
        tpmMin: 28,
        tpmMax: 30,
        tempoSource: 'WDSF (via Wikipedia)',
      },
    ]);
    expect(from).toHaveBeenCalledWith('dances');
  });

  it('falls back to the built-in dances when the query returns an error', async () => {
    const { client } = mockClient({ data: null, error: { message: 'permission denied' } });

    await expect(fetchDances(client)).resolves.toBe(DANCES);
  });

  it('falls back to the built-in dances when the request throws', async () => {
    const client: DancesClient = {
      from: () => ({
        select: async () => {
          throw new TypeError('Network request failed');
        },
      }),
    };

    await expect(fetchDances(client)).resolves.toBe(DANCES);
  });

  it('falls back to the built-in dances when a row does not match the schema', async () => {
    const { client } = mockClient({
      data: [SLOW_WALTZ_ROW, { ...SLOW_WALTZ_ROW, slug: 'mambo', meter: 'quadruple' }],
      error: null,
    });

    await expect(fetchDances(client)).resolves.toBe(DANCES);
  });
});
