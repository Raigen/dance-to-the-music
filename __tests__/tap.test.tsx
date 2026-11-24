import { router, Stack } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import MeasuredScreen from '../app/measured';
import TapScreen from '../app/tap';

// jest.setup.ts stubs out Stack; these tests need the real navigator.
jest.unmock('expo-router');
// The measured screen would otherwise query Supabase for the dances.
jest.mock('@/api/dances', () => ({ useDances: () => ({ data: undefined }) }));

function renderApp(initialUrl: string) {
  return renderRouter(
    { _layout: () => <Stack />, measured: MeasuredScreen, tap: TapScreen },
    { initialUrl },
  );
}

/** Opens tap tempo from the measured screen, like the user does. */
async function openTapFromMeasured() {
  await renderApp('/measured?bpm=87&meter=triple&confidence=0.82');
  await fireEvent.press(
    await screen.findByRole('button', { name: 'Tempo per Tippen korrigieren' }),
  );
}

function tapArea() {
  return screen.getByRole('button', { name: 'Im Takt tippen' });
}

/** Taps the area `count` times, each `intervalMs` after the previous tap. */
async function tapTimes(count: number, intervalMs: number) {
  for (let index = 0; index < count; index++) {
    jest.advanceTimersByTime(intervalMs);
    await fireEvent(tapArea(), 'pressIn');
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
    await openTapFromMeasured();

    expect(screen.getByText('– –')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();

    await tapTimes(3, 500);
    expect(screen.getByText('BPM · 3 Taps')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();

    await tapTimes(1, 500);
    expect(screen.getByText('120')).toBeOnTheScreen();
    expect(applyButton()).toBeEnabled();
  });

  it('applies the tapped tempo to the result screen, keeping the meter', async () => {
    await openTapFromMeasured();
    await tapTimes(5, 682);

    await fireEvent.press(applyButton());

    expect(screen).toHavePathnameWithParams('/measured?bpm=88&meter=triple');
    expect(screen.getByText('88')).toBeOnTheScreen();
    // The analyzer's confidence does not apply to a tapped tempo.
    expect(screen.getByText('3/4-Takt')).toBeOnTheScreen();
    expect(screen.queryByText(/Sicherheit/)).not.toBeOnTheScreen();
    // The modal was dismissed, not covered by a second result screen.
    expect(
      screen.queryByRole('button', { name: 'Im Takt tippen' }, { includeHiddenElements: true }),
    ).not.toBeOnTheScreen();
    expect(router.canGoBack()).toBe(false);
  });

  it('opens the result screen when tap tempo was opened on its own', async () => {
    await renderApp('/tap?meter=duple');
    await tapTimes(4, 500);

    await fireEvent.press(applyButton());

    expect(screen).toHavePathname('/measured');
    expect(screen.getByText('120')).toBeOnTheScreen();
    expect(screen.getByText('gerader Takt')).toBeOnTheScreen();
  });

  it('goes back unchanged on "Abbrechen"', async () => {
    await openTapFromMeasured();
    await tapTimes(4, 500);

    await fireEvent.press(screen.getByRole('button', { name: 'Abbrechen' }));

    expect(screen).toHavePathnameWithParams('/measured?bpm=87&meter=triple&confidence=0.82');
    expect(screen.getByText('3/4-Takt · Sicherheit 82 %')).toBeOnTheScreen();
  });

  it('starts a new series after a pause', async () => {
    await openTapFromMeasured();
    await tapTimes(4, 500);
    await tapTimes(1, 2_500);

    expect(screen.getByText('BPM · 1 Tap')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('clears the series on "Zurücksetzen"', async () => {
    await openTapFromMeasured();
    await tapTimes(4, 500);

    await fireEvent.press(screen.getByRole('button', { name: 'Zurücksetzen' }));

    expect(screen.getByText('– –')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('does not accept a tempo outside the plausible range', async () => {
    await openTapFromMeasured();
    await tapTimes(4, 200);

    expect(screen.getByText('300')).toBeOnTheScreen();
    expect(screen.getByText('Nur 40 bis 260 BPM möglich')).toBeOnTheScreen();
    expect(screen.getByLabelText('Nur 40 bis 260 BPM möglich, 4 Taps')).toBeOnTheScreen();
    expect(applyButton()).toBeDisabled();
  });

  it('counts a screen reader activation as a tap', async () => {
    await openTapFromMeasured();
    expect(tapArea().props.accessibilityHint).toBe('Mindestens 4 Mal tippen');

    await fireEvent(tapArea(), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });

    expect(screen.getByText('BPM · 1 Tap')).toBeOnTheScreen();
  });

  it('counts a touch and an activation of the same tap once', async () => {
    await openTapFromMeasured();

    await fireEvent(tapArea(), 'pressIn');
    await fireEvent(tapArea(), 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });

    expect(screen.getByText('BPM · 1 Tap')).toBeOnTheScreen();
  });

  it('updates the spoken tempo only every few taps, with the tap count', async () => {
    // The jest-expo mock is shared across tests, so drop earlier calls.
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    announce.mockClear();
    const spoken = () =>
      announce.mock.calls
        .map(([message]) => message)
        .filter((message) => message.includes('Schläge'));
    await openTapFromMeasured();

    await tapTimes(7, 500);
    expect(screen.getByText('BPM · 7 Taps')).toBeOnTheScreen();
    expect(spoken()).toEqual(['120 Schläge pro Minute, 4 Taps']);
    // Android: the live region's label, which changes only on announcements.
    expect(screen.getByLabelText('120 Schläge pro Minute, 4 Taps')).toBeOnTheScreen();

    await tapTimes(1, 500);
    expect(spoken()).toEqual(['120 Schläge pro Minute, 4 Taps', '120 Schläge pro Minute, 8 Taps']);
    expect(screen.getByLabelText('120 Schläge pro Minute, 8 Taps')).toBeOnTheScreen();
    announce.mockRestore();
  });
});
