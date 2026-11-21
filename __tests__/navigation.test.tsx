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

// jest.setup.ts stubs out Stack; these tests need the real navigators.
jest.unmock('expo-router');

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

    expect(router.getPathname()).toBe('/listen');
    expect(screen.getByRole('header', { name: 'Hören' })).toBeOnTheScreen();
  });

  it.each([
    ['Suchen', '/search'],
    ['Tänze', '/dances'],
    ['Info', '/info'],
    ['Hören', '/listen'],
  ])('renders the title of tab "%s"', async (title, path) => {
    const router = await renderRouter(appRoutes, { initialUrl: '/listen' });

    // React Navigation labels tab buttons "<title>, tab, <n> of <total>".
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^${title}, tab`) }));

    expect(router.getPathname()).toBe(path);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  });
});

describe('stack routes', () => {
  it.each([
    ['/recording/42', 'Lied'],
    ['/recording/new', 'Lied anlegen'],
    ['/measured', 'Messergebnis'],
    ['/tap', 'Tempo tippen'],
  ])('opens %s with title "%s"', async (path, title) => {
    const router = await renderRouter(appRoutes, { initialUrl: path });

    expect(router.getPathname()).toBe(path);
    expect(screen.getByRole('header', { name: title })).toBeOnTheScreen();
  });
});
