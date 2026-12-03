import { Stack, useLocalSearchParams } from 'expo-router';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import MeasuredScreen from '../app/measured';
import { useDances } from '@/api/dances';
import { DANCES } from '@/domain/dances';
import { rankDances } from '@/domain/rankDances';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');
jest.mock('@/api/dances', () => ({ useDances: jest.fn() }));

const mockedUseDances = useDances as jest.MockedFunction<typeof useDances>;

/** Shows the params a screen was opened with, so tests can check them. */
function ParamsProbe() {
  const params = useLocalSearchParams();
  return <Text testID="params">{JSON.stringify(params)}</Text>;
}

function renderMeasured(initialUrl: string) {
  return renderRouter(
    {
      _layout: () => <Stack />,
      measured: MeasuredScreen,
      tap: ParamsProbe,
      search: ParamsProbe,
      listen: ParamsProbe,
    },
    { initialUrl },
  );
}

function shownParams() {
  return JSON.parse(String(screen.getByTestId('params').props.children));
}

beforeEach(() => {
  // Still loading: the screen ranks against the built-in list.
  mockedUseDances.mockReturnValue({ data: undefined } as unknown as ReturnType<typeof useDances>);
});

describe('measured screen', () => {
  it('shows the measured tempo, meter and confidence as one element', async () => {
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.82');

    expect(await screen.findByText('87')).toBeOnTheScreen();
    expect(screen.getByText('3/4-Takt · Sicherheit 82 %')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('87 Schläge pro Minute, 3/4-Takt, Sicherheit 82 Prozent'),
    ).toBeOnTheScreen();
  });

  it('lists the top three dances from rankDances with their names', async () => {
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.82');

    const names = new Map(DANCES.map((dance) => [dance.slug, dance.nameDe]));
    const expected = rankDances({ bpm: 87, meter: 'triple' }).map(
      (candidate) =>
        `${names.get(candidate.slug)}, Übereinstimmung ${Math.round(candidate.score * 100)} Prozent`,
    );
    const rows = await screen.findAllByLabelText(/Übereinstimmung/);
    expect(expected).toHaveLength(3);
    expect(rows.map((row) => row.props.accessibilityLabel)).toEqual(expected);
  });

  it('notes a possible octave error with the tempo the dance matched', async () => {
    await renderMeasured('/measured?bpm=174&meter=triple&confidence=0.64');

    expect(await screen.findByText('Evtl. doppeltes/halbes Tempo')).toBeOnTheScreen();
    expect(screen.getByText('Bei 87 BPM passt Langsamer Walzer.')).toBeOnTheScreen();
  });

  it('shows no octave note when every dance matches the measured tempo', async () => {
    const dances = DANCES.filter((dance) => dance.slug === 'slow-waltz');
    mockedUseDances.mockReturnValue({ data: dances } as unknown as ReturnType<typeof useDances>);
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.82');

    expect(await screen.findByLabelText(/Langsamer Walzer/)).toBeOnTheScreen();
    expect(screen.queryByText('Evtl. doppeltes/halbes Tempo')).not.toBeOnTheScreen();
  });

  it('says so when no dance fits and keeps both actions', async () => {
    const social = DANCES.filter((dance) => dance.tpmMin === null);
    mockedUseDances.mockReturnValue({ data: social } as unknown as ReturnType<typeof useDances>);
    await renderMeasured('/measured?bpm=232&meter=unknown&confidence=0.4');

    expect(await screen.findByText('Kein passender Tanz')).toBeOnTheScreen();
    expect(screen.getByText('Takt unbekannt · Sicherheit 40 %')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tempo per Tippen korrigieren' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lied zuordnen' })).toBeOnTheScreen();
  });

  it('leaves out the confidence after a tapped correction', async () => {
    await renderMeasured('/measured?bpm=90&meter=duple');

    expect(await screen.findByText('gerader Takt')).toBeOnTheScreen();
    expect(screen.getByLabelText('90 Schläge pro Minute, gerader Takt')).toBeOnTheScreen();
  });

  it('opens tap tempo with the meter', async () => {
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.82');

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Tempo per Tippen korrigieren' }),
    );

    expect(screen).toHavePathname('/tap');
    expect(shownParams()).toEqual({ meter: 'triple' });
  });

  it('carries the measurement to the search when assigning a song', async () => {
    await renderMeasured('/measured?bpm=87.4&meter=unknown&confidence=0.82');

    await fireEvent.press(await screen.findByRole('button', { name: 'Lied zuordnen' }));

    expect(screen).toHavePathname('/search');
    expect(shownParams()).toEqual({ measurementBpm: '87.4', meter: 'unknown' });
  });

  it('flags an uncertain measurement and does not pass it on to the search', async () => {
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.3');

    expect(
      await screen.findByText('Unsichere Messung – tippe das Tempo zur Kontrolle'),
    ).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tempo per Tippen korrigieren' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Lied zuordnen' }));

    expect(screen).toHavePathname('/search');
    expect(shownParams()).toEqual({});
  });

  it('trusts a confident measurement and passes it on', async () => {
    await renderMeasured('/measured?bpm=87&meter=triple&confidence=0.9');

    await fireEvent.press(await screen.findByRole('button', { name: 'Lied zuordnen' }));

    expect(screen.queryByText(/Unsichere Messung/)).not.toBeOnTheScreen();
    expect(shownParams()).toEqual({ measurementBpm: '87', meter: 'triple' });
  });

  it('trusts a tapped correction without confidence and passes it on', async () => {
    await renderMeasured('/measured?bpm=90&meter=duple');

    await fireEvent.press(await screen.findByRole('button', { name: 'Lied zuordnen' }));

    expect(screen.queryByText(/Unsichere Messung/)).not.toBeOnTheScreen();
    expect(shownParams()).toEqual({ measurementBpm: '90', meter: 'duple' });
  });

  it('shows an error for an invalid measurement and leads back to listening', async () => {
    await renderMeasured('/measured?bpm=abc');

    expect(await screen.findByText('Messung ungültig.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Zurück zum Hören' }));

    expect(screen).toHavePathname('/listen');
  });
});
