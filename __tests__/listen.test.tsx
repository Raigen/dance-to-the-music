import { Stack, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Text } from 'react-native';

import ListenScreen from '../app/(tabs)/listen';
import { getAnalyzer } from '@/analyzer';
import { createMockAnalyzer } from '@/analyzer/mockAnalyzer';
import type { Analyzer } from '@/analyzer/types';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');
jest.mock('@/analyzer', () => ({ getAnalyzer: jest.fn() }));

const mockedGetAnalyzer = getAnalyzer as jest.MockedFunction<typeof getAnalyzer>;

const HINT = 'Halte dein Handy in Richtung Lautsprecher. Das dauert 15 Sekunden.';
const ERROR = 'Das Tempo konnte nicht bestimmt werden. Versuche es näher am Lautsprecher.';

/** Shows the params a screen was opened with, so tests can check them. */
function ParamsProbe() {
  const params = useLocalSearchParams();
  return <Text testID="params">{JSON.stringify(params)}</Text>;
}

function renderListen() {
  return renderRouter(
    { _layout: () => <Stack />, listen: ListenScreen, measured: ParamsProbe },
    { initialUrl: '/listen' },
  );
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function pressListen() {
  await fireEvent.press(screen.getByRole('button', { name: 'Zuhören' }));
}

let announce: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  mockedGetAnalyzer.mockReturnValue(
    createMockAnalyzer([{ bpm: 87, meter: 'triple', confidence: 0.85 }]),
  );
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
});

afterEach(() => {
  jest.useRealTimers();
  announce.mockRestore();
});

describe('listen screen', () => {
  it('shows the listen button and the hint', async () => {
    await renderListen();

    expect(await screen.findByRole('button', { name: 'Zuhören' })).toBeOnTheScreen();
    expect(screen.getByText(HINT)).toBeOnTheScreen();
  });

  it('counts down the remaining seconds while listening', async () => {
    await renderListen();
    await pressListen();

    const ring = screen.getByRole('progressbar');
    expect(ring).toHaveAccessibleName('Zuhören, noch 15 Sekunden');
    expect(ring).toHaveAccessibilityValue({ min: 0, max: 15, now: 0 });
    expect(screen.getByText('Ich höre zu …')).toBeOnTheScreen();
    expect(announce).toHaveBeenCalledWith('Zuhören gestartet. Das dauert 15 Sekunden.');

    await advance(6_000);
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Zuhören, noch 9 Sekunden');
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 6 });

    await advance(8_000);
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Zuhören, noch 1 Sekunde');
  });

  it('opens the measured screen with the result after 15 seconds', async () => {
    const router = await renderListen();
    await pressListen();
    await advance(15_000);

    expect(router.getPathname()).toBe('/measured');
    expect(JSON.parse(screen.getByTestId('params').props.children)).toEqual({
      bpm: '87',
      meter: 'triple',
      confidence: '0.85',
    });
    expect(announce).toHaveBeenCalledWith('Zuhören beendet. Tempo erkannt.');
  });

  it('returns to idle on "Abbrechen" and does not navigate', async () => {
    const router = await renderListen();
    await pressListen();
    await advance(5_000);

    await fireEvent.press(screen.getByRole('button', { name: 'Abbrechen' }));

    expect(screen.getByRole('button', { name: 'Zuhören' })).toBeOnTheScreen();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(announce).toHaveBeenCalledWith('Zuhören abgebrochen.');

    await advance(15_000);
    expect(router.getPathname()).toBe('/listen');
  });

  it('shows an error with retry when the analysis fails', async () => {
    const failing: Analyzer = { analyze: () => Promise.reject(new Error('no signal')) };
    mockedGetAnalyzer.mockReturnValueOnce(failing);
    await renderListen();
    await pressListen();

    expect(await screen.findByText(ERROR)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(screen.getByRole('progressbar')).toBeOnTheScreen();
  });

  it('shows the error when no analyzer is available', async () => {
    mockedGetAnalyzer.mockImplementationOnce(() => {
      throw new Error('not implemented');
    });
    await renderListen();
    await pressListen();

    expect(await screen.findByText(ERROR)).toBeOnTheScreen();
  });
});
