import type { Session } from '@supabase/supabase-js';
import { SplashScreen } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import TabsLayout from '../app/(tabs)/_layout';
import ListenScreen from '../app/(tabs)/listen';
import * as rootLayout from '../app/_layout';
import { ensureSession } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

// Real navigators (jest.setup.ts stubs Stack), with the splash screen observable.
jest.mock('expo-router', () => ({
  ...jest.requireActual<typeof import('expo-router')>('expo-router'),
  SplashScreen: { preventAutoHideAsync: jest.fn(async () => true), hide: jest.fn() },
}));
jest.mock('@/lib/auth', () => ({ ensureSession: jest.fn() }));

const mockEnsureSession = jest.mocked(ensureSession);
const mockSplashScreen = jest.mocked(SplashScreen);

const routes = {
  _layout: rootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/listen': ListenScreen,
};

afterEach(() => {
  queryClient.clear();
  mockEnsureSession.mockReset();
  mockSplashScreen.hide.mockClear();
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
    expect(screen.queryByRole('heading', { name: 'Hören' })).not.toBeOnTheScreen();

    resolveSession({} as Session);

    expect(await screen.findByRole('heading', { name: 'Hören' })).toBeOnTheScreen();
  });

  it('keeps the splash screen up until the session is available', async () => {
    let resolveSession: (session: Session) => void = () => {};
    mockEnsureSession.mockReturnValue(
      new Promise((resolve) => {
        resolveSession = resolve;
      }),
    );

    await renderRouter(routes, { initialUrl: '/listen' });

    expect(mockSplashScreen.preventAutoHideAsync).toHaveBeenCalled();
    expect(mockSplashScreen.hide).not.toHaveBeenCalled();

    resolveSession({} as Session);

    await waitFor(() => expect(mockSplashScreen.hide).toHaveBeenCalled());
  });

  it('hides the splash screen when the sign-in fails', async () => {
    mockEnsureSession.mockRejectedValue(new Error('offline'));

    await renderRouter(routes, { initialUrl: '/listen' });

    expect(await screen.findByRole('alert')).toBeOnTheScreen();
    expect(mockSplashScreen.hide).toHaveBeenCalled();
  });

  it('shows an error with retry when the sign-in fails', async () => {
    mockEnsureSession.mockRejectedValueOnce(new Error('offline'));
    mockEnsureSession.mockResolvedValueOnce({} as Session);

    await renderRouter(routes, { initialUrl: '/listen' });

    const retry = await screen.findByRole('button', { name: 'Erneut versuchen' });
    expect(screen.getByRole('alert')).toBeOnTheScreen();

    await fireEvent.press(retry);

    expect(await screen.findByRole('heading', { name: 'Hören' })).toBeOnTheScreen();
    expect(mockEnsureSession).toHaveBeenCalledTimes(2);
  });

  it('starts a new session after a sign-out', async () => {
    mockEnsureSession.mockResolvedValue({} as Session);

    await renderRouter(routes, { initialUrl: '/listen' });
    expect(await screen.findByRole('heading', { name: 'Hören' })).toBeOnTheScreen();

    await supabase.auth.signOut({ scope: 'local' });

    await waitFor(() => expect(mockEnsureSession).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('heading', { name: 'Hören' })).toBeOnTheScreen();
  });
});
