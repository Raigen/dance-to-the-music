import { router as appRouter, Stack, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, AppState, type AppStateStatus, Linking, Text } from 'react-native';

import ListenScreen from '../app/(tabs)/listen';
import { getAnalyzer } from '@/analyzer';
import { MicrophonePermissionError, NoMusicError } from '@/analyzer/errors';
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
    {
      _layout: () => <Stack />,
      listen: ListenScreen,
      measured: ParamsProbe,
      search: ParamsProbe,
      tap: ParamsProbe,
    },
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

  it('says it heard no music and offers to listen again or tap the tempo', async () => {
    const analyze = jest.fn(() => Promise.reject(new NoMusicError()));
    mockedGetAnalyzer.mockReturnValue({ analyze });
    const router = await renderListen();
    await pressListen();

    expect(
      await screen.findByText('Ich konnte keine Musik erkennen. Ist sie laut genug?'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(ERROR)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Nochmal zuhören' }));
    expect(analyze).toHaveBeenCalledTimes(2);

    expect(
      await screen.findByText('Ich konnte keine Musik erkennen. Ist sie laut genug?'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tempo tippen' }));
    expect(router.getPathname()).toBe('/tap');
  });

  it('asks for the microphone and opens the settings', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    try {
      mockedGetAnalyzer.mockReturnValueOnce({
        analyze: () => Promise.reject(new MicrophonePermissionError()),
      });
      await renderListen();
      await pressListen();

      expect(await screen.findByText('Ohne Mikrofon kann ich nicht zuhören.')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'Einstellungen öffnen' }));
      expect(openSettings).toHaveBeenCalledTimes(1);

      await fireEvent.press(screen.getByRole('button', { name: 'Nochmal zuhören' }));
      expect(screen.getByRole('progressbar')).toBeOnTheScreen();
    } finally {
      openSettings.mockRestore();
    }
  });

  it('shows the error when no analyzer is available', async () => {
    mockedGetAnalyzer.mockImplementationOnce(() => {
      throw new Error('not implemented');
    });
    await renderListen();
    await pressListen();

    expect(await screen.findByText(ERROR)).toBeOnTheScreen();
  });

  it('shows that it is evaluating when the analyzer needs longer than the countdown', async () => {
    mockedGetAnalyzer.mockReturnValueOnce({ analyze: () => new Promise(() => {}) });
    await renderListen();
    await pressListen();
    await advance(15_000);

    expect(screen.getByText('Wird ausgewertet …')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar')).toHaveAccessibleName('Wird ausgewertet …');
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toBeOnTheScreen();
  });

  it('stops listening when the screen loses focus', async () => {
    const router = await renderListen();
    await pressListen();
    await advance(5_000);

    await act(() => appRouter.push('/search'));
    await advance(15_000);
    expect(router.getPathname()).toBe('/search');
    expect(announce).not.toHaveBeenCalledWith('Zuhören beendet. Tempo erkannt.');

    await act(() => appRouter.back());
    expect(await screen.findByRole('button', { name: 'Zuhören' })).toBeOnTheScreen();
  });

  it('stops listening when the app goes to the background', async () => {
    const handlers: ((state: AppStateStatus) => void)[] = [];
    const addListener = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, handler) => {
        handlers.push(handler);
        return { remove: jest.fn() } as unknown as ReturnType<typeof AppState.addEventListener>;
      });
    try {
      const router = await renderListen();
      await pressListen();

      await act(async () => handlers.forEach((handler) => handler('background')));
      await advance(15_000);

      expect(screen.getByRole('button', { name: 'Zuhören' })).toBeOnTheScreen();
      expect(router.getPathname()).toBe('/listen');
    } finally {
      addListener.mockRestore();
    }
  });
});
