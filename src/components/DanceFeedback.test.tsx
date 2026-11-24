import { PostgrestError } from '@supabase/supabase-js';
import { notifyManager, QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { queryKeys } from '@/api/keys';
import type { DbDanceScore } from '@/domain/mergeRecommendation';
import { supabase } from '@/lib/supabase';

import { DanceFeedback } from './DanceFeedback';

jest.mock('@/lib/supabase', () => ({
  supabase: { from: jest.fn(), auth: { getSession: jest.fn() } },
}));
jest.mock('@/api/dances', () => ({
  useDances: () => ({ data: jest.requireActual('@/domain/dances').DANCES }),
}));

// Flush query-core's batched updates synchronously, so they land inside `act`.
notifyManager.setScheduler((callback) => callback());

const from = supabase.from as unknown as jest.Mock;
const getSession = supabase.auth.getSession as unknown as jest.Mock;

const ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';
const USER_ID = 'user-1';

type DbResult = { data: unknown; error: unknown };

/**
 * An in-memory `dance_votes` table: other users' votes per dance plus the
 * signed-in user's own. `writes` can hold a write back or make it fail.
 */
function mockDb({
  others = {},
  mine = [],
  insertResult,
  deleteResult,
}: {
  others?: Record<string, number>;
  mine?: string[];
  insertResult?: () => Promise<DbResult>;
  deleteResult?: () => Promise<DbResult>;
}) {
  const own = new Set(mine);
  const ok: DbResult = { data: null, error: null };
  const scores = (): DbDanceScore[] => {
    const counts = new Map(Object.entries(others));
    own.forEach((slug) => counts.set(slug, (counts.get(slug) ?? 0) + 1));
    const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
    return [...counts].map(([slug, votes]) => ({
      slug,
      votes,
      share: votes / total,
      verified: false,
    }));
  };
  const insert = jest.fn(async (row: { dance_slug: string }) => {
    const result = insertResult ? await insertResult() : ok;
    if (!result.error) own.add(row.dance_slug);
    return result;
  });
  const remove = jest.fn(async (slug: string) => {
    const result = deleteResult ? await deleteResult() : ok;
    if (!result.error) own.delete(slug);
    return result;
  });
  from.mockImplementation((table: string) => {
    if (table !== 'dance_votes') throw new Error(`unexpected table ${table}`);
    return {
      select: () => ({
        eq: () => ({
          eq: async () => ({ data: [...own].map((dance_slug) => ({ dance_slug })), error: null }),
        }),
      }),
      insert,
      delete: () => ({ eq: () => ({ eq: (_column: string, slug: string) => remove(slug) }) }),
    };
  });
  return { insert, remove, scores };
}

/** Renders the component with its scores read from the query cache, like the result screen. */
async function renderFeedback(db: ReturnType<typeof mockDb>, candidates: string[]) {
  const client = new QueryClient({
    // gcTime: Infinity schedules no garbage-collection timers that would keep Jest running.
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  function Harness() {
    const { data: scores } = useQuery({
      queryKey: queryKeys.recordings.scores(ID),
      queryFn: async () => db.scores(),
    });
    if (!scores) return null;
    return <DanceFeedback recordingId={ID} candidates={candidates} scores={scores} />;
  }
  await render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
  return client;
}

function toggle(name: string) {
  return screen.getByRole('togglebutton', { name: `${name} passt` });
}

/** RNTL only matches `checked` for checkbox-like roles, so read the state prop. */
function expectChecked(name: string, checked: boolean) {
  expect(toggle(name)).toHaveProp('accessibilityState', expect.objectContaining({ checked }));
}

/** A promise to resolve by hand, to look at the screen while a write is in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  getSession.mockResolvedValue({ data: { session: { user: { id: USER_ID } } }, error: null });
});

afterEach(() => {
  jest.clearAllMocks();
});

describe('DanceFeedback', () => {
  it('shows each candidate with its votes and marks the own vote', async () => {
    const db = mockDb({ others: { 'slow-waltz': 5, 'viennese-waltz': 1 }, mine: ['slow-waltz'] });
    await renderFeedback(db, ['slow-waltz', 'viennese-waltz', 'slow-foxtrot']);

    expect(await screen.findByText('Deine Stimme · 6 Stimmen')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Passt das?' })).toBeOnTheScreen();
    expectChecked('Langsamer Walzer', true);
    expectChecked('Wiener Walzer', false);
    expect(screen.getByText('1 Stimme')).toBeOnTheScreen();
    expect(screen.getByText('Noch keine Stimme')).toBeOnTheScreen();
  });

  it('casts a vote and shows it before the write finishes', async () => {
    const write = deferred<DbResult>();
    const db = mockDb({ others: { tango: 1 }, insertResult: () => write.promise });
    await renderFeedback(db, ['tango']);
    expect(await screen.findByText('1 Stimme')).toBeOnTheScreen();

    await fireEvent.press(toggle('Tango'));

    expect(db.insert).toHaveBeenCalledWith({ recording_id: ID, dance_slug: 'tango' });
    expectChecked('Tango', true);
    expect(screen.getByText('Deine Stimme · 2 Stimmen')).toBeOnTheScreen();
    // A second tap while saving must not race the first one.
    expect(toggle('Tango')).toBeDisabled();

    await act(async () => write.resolve({ data: null, error: null }));

    expect(await screen.findByText('Deine Stimme · 2 Stimmen')).toBeOnTheScreen();
    expect(toggle('Tango')).toBeEnabled();
  });

  it('withdraws the own vote with a tap', async () => {
    const db = mockDb({ others: { tango: 2 }, mine: ['tango'] });
    await renderFeedback(db, ['tango']);
    expect(await screen.findByText('Deine Stimme · 3 Stimmen')).toBeOnTheScreen();

    await fireEvent.press(toggle('Tango'));

    expect(db.remove).toHaveBeenCalledWith('tango');
    expect(await screen.findByText('2 Stimmen')).toBeOnTheScreen();
    expectChecked('Tango', false);
  });

  it('shows a notice instead of crashing on AlreadyVotedError and rolls back', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    const write = deferred<DbResult>();
    const db = mockDb({ others: { tango: 1 }, insertResult: () => write.promise });
    await renderFeedback(db, ['tango']);
    expect(await screen.findByText('1 Stimme')).toBeOnTheScreen();

    await fireEvent.press(toggle('Tango'));
    expectChecked('Tango', true);

    const duplicate = new PostgrestError({
      message: 'duplicate key value',
      details: '',
      hint: '',
      code: '23505',
    });
    await act(async () => write.resolve({ data: null, error: duplicate }));

    const notice = await screen.findByRole('alert');
    expect(notice).toHaveTextContent('Du hast für diesen Tanz schon abgestimmt.');
    expect(announce).toHaveBeenCalledWith('Du hast für diesen Tanz schon abgestimmt.');
    expect(screen.getByText('1 Stimme')).toBeOnTheScreen();
    expectChecked('Tango', false);
  });

  it('shows a notice when withdrawing fails and keeps the vote', async () => {
    const db = mockDb({
      others: { tango: 1 },
      mine: ['tango'],
      deleteResult: async () => ({ data: null, error: new Error('offline') }),
    });
    await renderFeedback(db, ['tango']);
    expect(await screen.findByText('Deine Stimme · 2 Stimmen')).toBeOnTheScreen();

    await fireEvent.press(toggle('Tango'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Deine Stimme konnte nicht zurückgenommen werden/,
    );
    expect(screen.getByText('Deine Stimme · 2 Stimmen')).toBeOnTheScreen();
    expectChecked('Tango', true);
  });

  it('clears the notice on the next tap', async () => {
    let fail = true;
    const db = mockDb({
      insertResult: async () => ({ data: null, error: fail ? new Error('offline') : null }),
    });
    await renderFeedback(db, ['tango']);
    await fireEvent.press(await screen.findByRole('togglebutton', { name: 'Tango passt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Deine Stimme konnte nicht gespeichert werden/,
    );

    fail = false;
    await fireEvent.press(toggle('Tango'));

    expect(await screen.findByText('Deine Stimme · 1 Stimme')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('votes for another dance from the picker', async () => {
    const db = mockDb({ mine: ['slow-waltz'] });
    await renderFeedback(db, ['slow-waltz']);

    await fireEvent.press(await screen.findByRole('button', { name: 'Anderer Tanz …' }));

    expect(screen.getByRole('header', { name: 'Welcher Tanz passt?' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Latein' })).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Langsamer Walzer, Deine Stimme' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('✓ Deine Stimme')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Samba' }));

    expect(db.insert).toHaveBeenCalledWith({ recording_id: ID, dance_slug: 'samba' });
    expect(screen.queryByRole('header', { name: 'Welcher Tanz passt?' })).not.toBeOnTheScreen();
  });

  it('does not vote twice when the picker choice is already the own vote', async () => {
    const db = mockDb({ mine: ['slow-waltz'] });
    await renderFeedback(db, ['slow-waltz']);

    await fireEvent.press(await screen.findByRole('button', { name: 'Anderer Tanz …' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Langsamer Walzer, Deine Stimme' }));

    expect(db.insert).not.toHaveBeenCalled();
    expect(screen.queryByRole('header', { name: 'Welcher Tanz passt?' })).not.toBeOnTheScreen();
  });

  it('closes the picker without voting', async () => {
    const db = mockDb({});
    await renderFeedback(db, ['tango']);

    await fireEvent.press(await screen.findByRole('button', { name: 'Anderer Tanz …' }));
    const header = screen.getByRole('header', { name: 'Welcher Tanz passt?' });
    expect(header).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Schließen' }));

    expect(screen.queryByRole('header', { name: 'Welcher Tanz passt?' })).not.toBeOnTheScreen();
    expect(db.insert).not.toHaveBeenCalled();
  });

  it('offers only the picker when there are no candidates', async () => {
    const db = mockDb({});
    await renderFeedback(db, []);

    expect(await screen.findByRole('button', { name: 'Tanz auswählen …' })).toBeEnabled();
    expect(screen.queryByRole('header', { name: 'Passt das?' })).not.toBeOnTheScreen();
    expect(screen.queryByRole('togglebutton')).not.toBeOnTheScreen();
  });
});
