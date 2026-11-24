import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import RecordingScreen from '../app/recording/[id]';
import { supabase } from '@/lib/supabase';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null }),
    },
  },
}));
jest.mock('@/api/dances', () => ({
  useDances: () => ({ data: jest.requireActual('@/domain/dances').DANCES }),
}));

const from = supabase.from as unknown as jest.Mock;

const ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';

const RECORDING_ROW = {
  id: ID,
  isrc: 'DEDEM2600001',
  title: 'Demo: Sommerwalzer',
  artist: 'Demo-Orchester',
  version_label: null,
  duration_ms: null,
};

type Response = { data: unknown; error: unknown };

interface Responses {
  recording?: Response;
  scores?: Response;
  tempo?: Response;
}

function ok(data: unknown): Response {
  return { data, error: null };
}

function scoreRow(dance_slug: string, votes: number, share: number, verified: boolean) {
  return { dance_slug, votes, share, verified };
}

/**
 * Answers the `recordings` table and the two views with the given responses;
 * by default the recording exists and has neither votes nor measurements.
 * The user has no votes of their own, and casting one succeeds.
 */
function mockDb({
  recording = ok(RECORDING_ROW),
  scores = ok([]),
  tempo = ok(null),
  vote = async () => ok(null),
}: Responses & { vote?: () => Promise<Response> }) {
  from.mockImplementation((table: string) => ({
    select: () => ({
      eq: () => {
        if (table === 'recording_dance_scores') return Promise.resolve(scores);
        if (table === 'dance_votes') return { eq: async () => ok([]) };
        return {
          maybeSingle: async () => (table === 'recordings' ? recording : tempo),
        };
      },
    }),
    insert: vote,
  }));
}

function renderRecording(id = ID) {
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
      'recording/[id]': RecordingScreen,
      listen: () => <Text>Zuhören-Tab</Text>,
    },
    { initialUrl: `/recording/${id}` },
  );
}

afterEach(() => {
  jest.clearAllMocks();
});

describe('recording result screen', () => {
  it('scenario A: shows the verified recommendation with the badge and the tempo', async () => {
    mockDb({
      scores: ok([
        scoreRow('slow-waltz', 5, 5 / 6, true),
        scoreRow('viennese-waltz', 1, 1 / 6, false),
      ]),
      tempo: ok({ median_bpm: 87, meter: 'triple', measurement_count: 7 }),
    });
    await renderRecording();

    expect(await screen.findByRole('header', { name: 'Demo: Sommerwalzer' })).toBeOnTheScreen();
    expect(screen.getByText('Demo-Orchester')).toBeOnTheScreen();
    expect(screen.getByLabelText('Von 5 Tänzern bestätigt')).toHaveTextContent(
      '✓ Von 5 Tänzern bestätigt',
    );
    expect(
      screen.getByLabelText('Langsamer Walzer, Übereinstimmung 83 Prozent, bestätigt'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Wiener Walzer, Übereinstimmung 17 Prozent')).toBeOnTheScreen();
    expect(screen.getByText('87 BPM · 3/4-Takt · 7 Messungen')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Passt das?' })).toBeOnTheScreen();
    expect(screen.getByRole('togglebutton', { name: 'Langsamer Walzer passt' })).toBeOnTheScreen();
    expect(screen.getByText('5 Stimmen')).toBeOnTheScreen();
  });

  it('scenario E: estimates from the tempo', async () => {
    mockDb({
      // 124 BPM duple = 31 TPM: Cha-Cha-Cha territory, among other dances.
      tempo: ok({ median_bpm: 124, meter: 'duple', measurement_count: 2 }),
    });
    await renderRecording();

    expect(await screen.findByText('Geschätzt aus Tempo')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/, Übereinstimmung \d+ Prozent$/)).toHaveLength(3);
    expect(screen.queryByText('Bestätigt')).not.toBeOnTheScreen();
    expect(screen.getByText('124 BPM · gerader Takt · 2 Messungen')).toBeOnTheScreen();
  });

  it('combines votes and tempo when nothing is verified', async () => {
    mockDb({
      scores: ok([scoreRow('cha-cha', 3, 0.6, false), scoreRow('discofox', 2, 0.4, false)]),
      tempo: ok({ median_bpm: 122, meter: null, measurement_count: 1 }),
    });
    await renderRecording();

    expect(await screen.findByText('Kombiniert')).toBeOnTheScreen();
    expect(screen.getByText('122 BPM · Takt unbekannt · 1 Messung')).toBeOnTheScreen();
  });

  it('counts the votes of an unverified recommendation without a tempo', async () => {
    mockDb({
      scores: ok([scoreRow('cha-cha', 3, 0.6, false), scoreRow('discofox', 2, 0.4, false)]),
    });
    await renderRecording();

    expect(await screen.findByText('5 Stimmen, noch nicht bestätigt')).toBeOnTheScreen();
    expect(screen.queryByText('Tempo (Median)')).not.toBeOnTheScreen();
  });

  it('shows at most three dances', async () => {
    mockDb({
      scores: ok(
        ['cha-cha', 'discofox', 'rumba', 'jive'].map((slug) => scoreRow(slug, 1, 0.25, false)),
      ),
    });
    await renderRecording();

    expect(await screen.findByText('4 Stimmen, noch nicht bestätigt')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/, Übereinstimmung \d+ Prozent$/)).toHaveLength(3);
  });

  it('uses the singular for a single vote', async () => {
    mockDb({ scores: ok([scoreRow('jive', 1, 1, false)]) });
    await renderRecording();

    expect(await screen.findByText('1 Stimme, noch nicht bestätigt')).toBeOnTheScreen();
  });

  it('scenario F: asks for help and opens the listen tab', async () => {
    mockDb({});
    const router = await renderRecording();

    const empty = await screen.findByRole('header', { name: 'Noch keine Daten – hilf mit' });
    expect(empty).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Demo: Sommerwalzer' })).toBeOnTheScreen();
    expect(screen.queryByText('Empfehlung')).not.toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Passt das?' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Zuhören' }));

    expect(router.getPathname()).toBe('/listen');
  });

  it('scenario F: a vote from the picker turns into a recommendation', async () => {
    mockDb({});
    await renderRecording();

    await fireEvent.press(await screen.findByRole('button', { name: 'Tanz auswählen …' }));
    mockDb({ scores: ok([scoreRow('tango', 1, 1, false)]) });
    await fireEvent.press(screen.getByRole('button', { name: 'Tango' }));

    expect(await screen.findByText('1 Stimme, noch nicht bestätigt')).toBeOnTheScreen();
    expect(screen.getByRole('togglebutton', { name: 'Tango passt' })).toBeOnTheScreen();
  });

  it('scenario F: a failed vote from the picker shows a notice', async () => {
    let fail: (() => void) | undefined;
    const write = new Promise<Response>((resolve) => {
      fail = () => resolve({ data: null, error: new Error('offline') });
    });
    mockDb({ vote: () => write });
    await renderRecording();

    await fireEvent.press(await screen.findByRole('button', { name: 'Tanz auswählen …' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tango' }));
    // The optimistic vote turns the empty state into a recommendation ...
    expect(await screen.findByText('1 Stimme, noch nicht bestätigt')).toBeOnTheScreen();

    // ... and the failure turns it back, with the notice.
    await act(async () => fail?.());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Deine Stimme konnte nicht gespeichert werden/,
    );
    expect(
      await screen.findByRole('header', { name: 'Noch keine Daten – hilf mit' }),
    ).toBeOnTheScreen();
  });

  it('says so when the recording does not exist', async () => {
    mockDb({ recording: ok(null) });
    await renderRecording();

    expect(await screen.findByRole('header', { name: 'Lied nicht gefunden' })).toBeOnTheScreen();
  });

  it('treats an id that is not a UUID as unknown without querying', async () => {
    mockDb({});
    await renderRecording('not-a-uuid');

    expect(await screen.findByRole('header', { name: 'Lied nicht gefunden' })).toBeOnTheScreen();
    expect(from).not.toHaveBeenCalled();
  });

  it('shows an error and loads everything again on retry', async () => {
    mockDb({ scores: { data: null, error: new Error('offline') } });
    await renderRecording();

    expect(
      await screen.findByRole('alert', { name: /konnte nicht geladen werden/ }),
    ).toBeOnTheScreen();

    mockDb({ tempo: ok({ median_bpm: 87, meter: 'triple', measurement_count: 3 }) });
    await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));

    expect(await screen.findByText('Geschätzt aus Tempo')).toBeOnTheScreen();
  });
});
