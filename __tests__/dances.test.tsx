import { render, screen } from '@testing-library/react-native';

import { useDances } from '@/api/dances';
import { DANCES, type Dance } from '@/domain/dances';

import DancesScreen from '../app/(tabs)/dances';

jest.mock('@/api/dances', () => ({ useDances: jest.fn() }));

const mockUseDances = jest.mocked(useDances);

function givenDances(data: readonly Dance[] | undefined) {
  mockUseDances.mockReturnValue({ data, isPending: data === undefined } as ReturnType<
    typeof useDances
  >);
}

function dance(slug: string): Dance {
  const found = DANCES.find((d) => d.slug === slug);
  if (!found) throw new Error(`Unknown dance ${slug}`);
  return found;
}

describe('DancesScreen', () => {
  it('shows a loading state while the dances load', async () => {
    givenDances(undefined);

    await render(<DancesScreen />);

    expect(screen.getByText('Tänze werden geladen …')).toBeOnTheScreen();
  });

  it('groups the dances by category in a fixed order', async () => {
    givenDances([dance('discofox'), dance('samba'), dance('slow-waltz'), dance('tango')]);

    await render(<DancesScreen />);

    const headers = screen.getAllByRole('header').map((header) => header.props.children);
    expect(headers).toEqual(['Standard', 'Latein', 'Gesellschaftstänze']);
    const names = screen.getAllByText(/^(Langsamer Walzer|Tango|Samba|Discofox)$/);
    expect(names.map((name) => name.props.children)).toEqual([
      'Langsamer Walzer',
      'Tango',
      'Samba',
      'Discofox',
    ]);
  });

  it('leaves out categories without dances', async () => {
    givenDances([dance('rumba')]);

    await render(<DancesScreen />);

    expect(screen.getByRole('header', { name: 'Latein' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Standard' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Gesellschaftstänze' })).not.toBeOnTheScreen();
  });

  it('shows the TPM range and the converted BPM range', async () => {
    givenDances([dance('slow-waltz')]);

    await render(<DancesScreen />);

    expect(screen.getByText('28–30 TPM · 84–90 BPM')).toBeOnTheScreen();
    expect(screen.getByText('3/4')).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        'Langsamer Walzer, Dreivierteltakt, 28 bis 30 Takte pro Minute, 84 bis 90 Schläge pro Minute',
      ),
    ).toBeOnTheScreen();
  });

  it('shows a note for dances without a documented tempo', async () => {
    givenDances([dance('salsa')]);

    await render(<DancesScreen />);

    expect(screen.getByText('Tempo noch nicht hinterlegt')).toBeOnTheScreen();
    expect(screen.queryByText(/TPM/)).not.toBeOnTheScreen();
    expect(
      screen.getByLabelText('Salsa, Viervierteltakt, Tempo noch nicht hinterlegt'),
    ).toBeOnTheScreen();
  });

  it('formats fractional tempi with a German decimal comma', async () => {
    givenDances([{ ...dance('samba'), tpmMin: 49.5, tpmMax: 52 }]);

    await render(<DancesScreen />);

    expect(screen.getByText('49,5–52 TPM · 99–104 BPM')).toBeOnTheScreen();
  });
});
