import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import TabsLayout from '../app/(tabs)/_layout';
import DancesScreen from '../app/(tabs)/dances';
import InfoScreen from '../app/(tabs)/info';
import ListenScreen from '../app/(tabs)/listen';
import SearchScreen from '../app/(tabs)/search';
import * as rootLayout from '../app/_layout';
import Index from '../app/index';
import MeasuredScreen from '../app/measured';
import RecordingScreen from '../app/recording/[id]';
import NewRecordingScreen from '../app/recording/new';
import TapScreen from '../app/tap';
import i18n from '@/i18n';
import { queryClient } from '@/lib/queryClient';

// jest.setup.ts stubs out Stack; these tests need the real navigators.
jest.unmock('expo-router');
// The root layout waits for a Supabase session; these tests start signed in.
jest.mock('@/lib/auth', () => ({ ensureSession: jest.fn(async () => ({})) }));
// The dances tab would otherwise query Supabase.
jest.mock('@/api/dances', () => ({
  useDances: () => ({ data: jest.requireActual('@/domain/dances').DANCES }),
}));

// Each test starts without a cached session, so the root layout's gate runs.
afterEach(() => queryClient.clear());

const appRoutes = {
  _layout: rootLayout,
  index: Index,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/listen': ListenScreen,
  '(tabs)/search': SearchScreen,
  '(tabs)/dances': DancesScreen,
  '(tabs)/info': InfoScreen,
  'recording/[id]': RecordingScreen,
  'recording/new': NewRecordingScreen,
  measured: MeasuredScreen,
  tap: TapScreen,
};

describe('tabs', () => {
  it('opens the listen tab on start', async () => {
    const router = await renderRouter(appRoutes, { initialUrl: '/' });

    // The tab navigator's header title has role "heading".
    expect(await screen.findByRole('heading', { name: 'Hören' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/listen');
  });

  it.each([
    ['Suchen', '/search'],
    ['Tänze', '/dances'],
    ['Info', '/info'],
    ['Hören', '/listen'],
  ])('renders the title of tab "%s"', async (title, path) => {
    const router = await renderRouter(appRoutes, { initialUrl: '/listen' });

    // React Navigation labels tab buttons "<title>, tab, <n> of <total>".
    await fireEvent.press(
      await screen.findByRole('button', { name: new RegExp(`^${title}, tab`) }),
    );

    expect(router.getPathname()).toBe(path);
    // The tab navigator's header title has role "heading".
    expect(await screen.findByRole('heading', { name: title })).toBeOnTheScreen();
  });
});

describe('tabs in English', () => {
  beforeEach(() => i18n.changeLanguage('en'));
  afterEach(() => i18n.changeLanguage('de'));

  it('renders the English tab titles', async () => {
    await renderRouter(appRoutes, { initialUrl: '/listen' });

    expect(await screen.findByRole('heading', { name: 'Listen' })).toBeOnTheScreen();
    for (const title of ['Search', 'Dances', 'Info']) {
      expect(screen.getByRole('button', { name: new RegExp(`^${title}, tab`) })).toBeOnTheScreen();
    }
  });
});

describe('stack routes', () => {
  // The native stack header is not rendered in tests, so look for screen content.
  it('opens /measured (invalid-measurement state without params)', async () => {
    const router = await renderRouter(appRoutes, { initialUrl: '/measured' });

    expect(await screen.findByText('Messung ungültig.')).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/measured');
  });

  it('opens /tap', async () => {
    const router = await renderRouter(appRoutes, { initialUrl: '/tap' });

    expect(await screen.findByRole('button', { name: 'Im Takt tippen' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/tap');
  });

  // The native stack header is not rendered in tests, so look for screen content.
  // "42" is no UUID, so the screen shows its not-found state without querying.
  it('opens /recording/[id] (not-found state for a non-UUID id)', async () => {
    const router = await renderRouter(appRoutes, { initialUrl: '/recording/42' });

    expect(await screen.findByRole('header', { name: 'Lied nicht gefunden' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/recording/42');
  });

  it('opens /recording/new with the song form', async () => {
    const router = await renderRouter(appRoutes, { initialUrl: '/recording/new' });

    expect(await screen.findByRole('button', { name: 'Speichern' })).toBeOnTheScreen();
    expect(router.getPathname()).toBe('/recording/new');
  });
});
