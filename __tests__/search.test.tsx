import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import SearchScreen from '../app/(tabs)/search';
import { supabase } from '@/lib/supabase';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: jest.fn() } }));

const rpc = supabase.rpc as unknown as jest.Mock;

const ROWS = [
  {
    id: '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c',
    isrc: null,
    title: 'Demo: Sommerwalzer',
    artist: 'Demo-Orchester',
    version_label: null,
    duration_ms: null,
  },
  {
    id: '1c8b5d2f-6a8e-4f9b-8d3c-2e4f6a8b0c1d',
    isrc: null,
    title: 'Demo: Sommernacht',
    artist: 'Die Beispiele',
    version_label: 'Radio Edit',
    duration_ms: null,
  },
];

/** Shows the params a screen was opened with, so tests can check them. */
function ParamsProbe() {
  const params = useLocalSearchParams();
  return <Text testID="params">{JSON.stringify(params)}</Text>;
}

function renderSearch(initialUrl = '/search') {
  const client = new QueryClient({
    // gcTime: Infinity schedules no garbage-collection timers that would keep Jest running.
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  function TestLayout() {
    return (
      <QueryClientProvider client={client}>
        <Stack />
      </QueryClientProvider>
    );
  }
  return renderRouter(
    {
      _layout: TestLayout,
      search: SearchScreen,
      'recording/[id]': ParamsProbe,
      'recording/new': ParamsProbe,
    },
    { initialUrl },
  );
}

async function type(text: string) {
  await fireEvent.changeText(screen.getByLabelText('Lied suchen'), text);
}

/** Lets the 300 ms debounce elapse and the search resolve. */
async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  rpc.mockResolvedValue({ data: ROWS, error: null });
});

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});

describe('search screen', () => {
  it('asks for at least two characters before searching', async () => {
    await renderSearch();

    await type('D');
    await settle();

    expect(screen.getByRole('header', { name: 'Lied suchen' })).toBeOnTheScreen();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('searches once, 300 ms after the last keystroke', async () => {
    await renderSearch();

    await type('De');
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    await type('Demo');
    await act(async () => {
      jest.advanceTimersByTime(299);
    });
    expect(rpc).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('search_recordings', { q: 'Demo' });
  });

  it('lists the hits and opens the tapped recording', async () => {
    const router = await renderSearch();

    await type('Demo: Sommer');
    await settle();

    expect(await screen.findByText('2 Treffer')).toBeOnTheScreen();
    expect(screen.getByText('Die Beispiele · Radio Edit')).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: 'Demo: Sommerwalzer von Demo-Orchester' }),
    );

    expect(router.getPathname()).toBe(`/recording/${ROWS[0].id}`);
  });

  it('offers to create the song when nothing matches', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const router = await renderSearch();

    await type('Demo: Xylofon ');
    await settle();

    expect(await screen.findByRole('header', { name: 'Keine Treffer' })).toBeOnTheScreen();
    expect(screen.getByText('„Demo: Xylofon“ ist noch nicht in der Datenbank.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lied anlegen' }));

    expect(router.getPathname()).toBe('/recording/new');
    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({
      title: 'Demo: Xylofon',
    });
  });

  it('shows the measurement and carries it on', async () => {
    const router = await renderSearch('/search?measurementBpm=126&meter=duple');

    expect(screen.getByText('Messung: 126 BPM · gerader Takt')).toBeOnTheScreen();
    await type('Demo');
    await settle();
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Demo: Sommerwalzer von Demo-Orchester' }),
    );

    expect(router.getPathname()).toBe(`/recording/${ROWS[0].id}`);
    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({
      id: ROWS[0].id,
      measurementBpm: '126',
      meter: 'duple',
    });
  });

  it.each([
    ['triple', '3/4-Takt'],
    ['unknown', 'Takt unbekannt'],
    ['constructor', 'Takt unbekannt'],
  ])('labels meter %j as "%s"', async (meter, label) => {
    await renderSearch(`/search?measurementBpm=93&meter=${meter}`);

    expect(screen.getByText(`Messung: 93 BPM · ${label}`)).toBeOnTheScreen();
  });

  it('carries the measurement on to a new song', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await renderSearch('/search?measurementBpm=93&meter=triple');

    await type('Demo: Xylofon');
    await settle();
    await fireEvent.press(await screen.findByRole('button', { name: 'Lied anlegen' }));

    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({
      title: 'Demo: Xylofon',
      measurementBpm: '93',
      meter: 'triple',
    });
  });

  it('shows no measurement banner without a valid BPM', async () => {
    await renderSearch('/search?measurementBpm=abc&meter=triple');

    expect(screen.queryByText(/^Messung:/)).not.toBeOnTheScreen();
  });

  it('shows an error with retry when the search fails', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error('offline') });
    await renderSearch();

    await type('Demo');
    await settle();
    expect(
      await screen.findByText('Suche fehlgeschlagen. Bitte prüfe deine Internetverbindung.'),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));
    await settle();

    expect(await screen.findByText('2 Treffer')).toBeOnTheScreen();
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('clears the search', async () => {
    await renderSearch();

    await type('Demo');
    await settle();
    await fireEvent.press(screen.getByRole('button', { name: 'Suche löschen' }));

    expect(screen.getByLabelText('Lied suchen').props.value).toBe('');
    expect(screen.getByRole('header', { name: 'Lied suchen' })).toBeOnTheScreen();
  });

  it('keeps the previous hits while the next search loads', async () => {
    await renderSearch();
    await type('Demo');
    await settle();
    expect(await screen.findByText('2 Treffer')).toBeOnTheScreen();

    rpc.mockReturnValue(new Promise(() => {}));
    await type('Demo: S');
    await settle();

    expect(screen.getByLabelText('Suche läuft')).toBeOnTheScreen();
    expect(screen.queryByText('2 Treffer')).not.toBeOnTheScreen();
    expect(screen.getByText('Demo: Sommerwalzer')).toBeOnTheScreen();
  });

  it('drops the old hits for an unrelated search', async () => {
    await renderSearch();
    await type('Demo');
    await settle();
    expect(await screen.findByText('2 Treffer')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Suche löschen' }));
    await settle();
    rpc.mockReturnValue(new Promise(() => {}));
    await type('Walzer');
    await settle();

    expect(screen.getByLabelText('Suche läuft')).toBeOnTheScreen();
    expect(screen.queryByText('Demo: Sommerwalzer')).not.toBeOnTheScreen();
  });
});
