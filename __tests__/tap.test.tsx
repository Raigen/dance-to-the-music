import { router, Stack, useLocalSearchParams } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo, Text } from 'react-native';

import TapScreen from '../app/tap';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');

/** Shows the params a screen was opened with, so tests can check them. */
function ParamsProbe() {
  const params = useLocalSearchParams();
  return <Text testID="params">{JSON.stringify(params)}</Text>;
}

function renderTap() {
  return renderRouter(
    { _layout: () => <Stack />, measured: ParamsProbe, tap: TapScreen },
    { initialUrl: '/measured?bpm=87&meter=triple&confidence=0.82' },
  );
}

async function openTap() {
  await renderTap();
  await act(async () => router.push({ pathname: '/tap', params: { meter: 'triple' } }));
}

/** Taps the area `count` times, each `intervalMs` after the previous tap. */
async function tapTimes(count: number, intervalMs: number) {
  for (let index = 0; index < count; index++) {
    jest.advanceTimersByTime(intervalMs);
    await fireEvent(screen.getByRole('button', { name: 'Im Takt tippen' }), 'pressIn');
  }
}

function applyButton() {
  return screen.getByRole('button', { name: 'Übernehmen' });
}

beforeEach(() => {
  jest.useFakeTimers({ now: 1_000_000 });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('tap tempo screen', () => {
  it('keeps "Übernehmen" disabled until there are enough taps', async () => {
    await openTap();

    expect(screen.getByText('– –')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();

    await tapTimes(3, 500);
    expect(screen.getByText('BPM · 3 Taps')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();

    await tapTimes(1, 500);
    expect(screen.getByText('120')).toBeOnTheScreen();
    expect(applyButton()).toBeEnabled();
  });

  it('hands the tapped tempo back to the result screen', async () => {
    await openTap();
    await tapTimes(5, 682);

    await fireEvent.press(applyButton());

    expect(screen).toHavePathname('/measured');
    const params = JSON.parse(String(screen.getByTestId('params').props.children));
    expect(params).toEqual({ bpm: '88', meter: 'triple' });
  });

  it('starts a new series after a pause', async () => {
    await openTap();
    await tapTimes(4, 500);
    await tapTimes(1, 2_500);

    expect(screen.getByText('BPM · 1 Tap')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('clears the series on "Zurücksetzen"', async () => {
    await openTap();
    await tapTimes(4, 500);

    await fireEvent.press(screen.getByRole('button', { name: 'Zurücksetzen' }));

    expect(screen.getByText('– –')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('does not accept a tempo outside the plausible range', async () => {
    await openTap();
    await tapTimes(4, 200);

    expect(screen.getByText('300')).toBeOnTheScreen();
    expect(screen.getByText('Nur 40 bis 260 BPM möglich')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('counts a screen reader activation as a tap', async () => {
    await openTap();
    const area = screen.getByRole('button', { name: 'Im Takt tippen' });
    expect(area.props.accessibilityHint).toBe('Mindestens 4 Mal tippen');

    await fireEvent(area, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });

    expect(screen.getByText('BPM · 1 Tap')).toBeOnTheScreen();
  });

  it('announces the tempo only every few taps', async () => {
    // The jest-expo mock is shared across tests, so drop earlier calls.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    const spoken = () =>
      announce.mock.calls
        .map(([message]) => message)
        .filter((message) => message.includes('Schläge'));
    await openTap();

    await tapTimes(7, 500);
    expect(screen.getByText('BPM · 7 Taps')).toBeOnTheScreen();
    expect(spoken()).toEqual(['120 Schläge pro Minute']);
    expect(screen.getByLabelText('120 Schläge pro Minute')).toBeOnTheScreen();

    await tapTimes(1, 500);
    expect(spoken()).toHaveLength(2);
    announce.mockRestore();
  });
});
