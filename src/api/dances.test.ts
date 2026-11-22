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

function clientReturning(response: {
  data: unknown;
  error: { message: string } | null;
}): DancesClient {
  return { from: () => ({ select: async () => response }) };
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('fetchDances', () => {
  it('maps database rows to the domain type', async () => {
    const client = clientReturning({ data: [SLOW_WALTZ_ROW], error: null });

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
  });

  it('sorts like the built-in list, with unknown dances last', async () => {
    const client = clientReturning({
      data: [
        { ...SLOW_WALTZ_ROW, slug: 'lindy-hop', name_de: 'Lindy Hop', category: 'social' },
        { ...SLOW_WALTZ_ROW, slug: 'rumba', name_de: 'Rumba', category: 'latin' },
        SLOW_WALTZ_ROW,
      ],
      error: null,
    });

    const dances = await fetchDances(client);

    expect(dances.map((dance) => dance.slug)).toEqual(['slow-waltz', 'rumba', 'lindy-hop']);
  });

  it('falls back to the built-in dances when the query returns an error', async () => {
    const client = clientReturning({ data: null, error: { message: 'permission denied' } });

    await expect(fetchDances(client)).resolves.toBe(DANCES);
    expect(console.warn).toHaveBeenCalledTimes(1);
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
    const client = clientReturning({
      data: [SLOW_WALTZ_ROW, { ...SLOW_WALTZ_ROW, slug: 'mambo', meter: 'quadruple' }],
      error: null,
    });

    await expect(fetchDances(client)).resolves.toBe(DANCES);
  });

  it('falls back to the built-in dances when the table is empty', async () => {
    const client = clientReturning({ data: [], error: null });

    await expect(fetchDances(client)).resolves.toBe(DANCES);
  });
});
