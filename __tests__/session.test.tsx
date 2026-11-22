import type { Session } from '@supabase/supabase-js';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../app/(tabs)/_layout';
import ListenScreen from '../app/(tabs)/listen';
import * as rootLayout from '../app/_layout';
import { ensureSession } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';

jest.unmock('expo-router');
jest.mock('@/lib/auth', () => ({ ensureSession: jest.fn() }));

const mockEnsureSession = jest.mocked(ensureSession);

const routes = {
  _layout: rootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/listen': ListenScreen,
};

afterEach(() => {
  queryClient.clear();
  mockEnsureSession.mockReset();
});

describe('root layout session', () => {
  it('shows a loading state until the session is available', async () => {
    let resolveSession: (session: Session) => void = () => {};
    mockEnsureSession.mockReturnValue(
      new Promise((resolve) => {
        resolveSession = resolve;
      }),
    );

    await renderRouter(routes, { initialUrl: '/listen' });

    expect(screen.getByRole('progressbar', { name: 'Wird geladen …' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Hören' })).not.toBeOnTheScreen();

    resolveSession({} as Session);

    expect(await screen.findByRole('header', { name: 'Hören' })).toBeOnTheScreen();
  });

  it('shows an error with retry when the sign-in fails', async () => {
    mockEnsureSession.mockRejectedValueOnce(new Error('offline'));
    mockEnsureSession.mockResolvedValueOnce({} as Session);

    await renderRouter(routes, { initialUrl: '/listen' });

    const retry = await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(screen.getByRole('alert')).toBeOnTheScreen();

    await fireEvent.press(retry);

    expect(await screen.findByRole('header', { name: 'Hören' })).toBeOnTheScreen();
    expect(mockEnsureSession).toHaveBeenCalledTimes(2);
  });
});
