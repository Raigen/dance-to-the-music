import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';

import { DanceCandidateRow } from './DanceCandidateRow';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';
import { ringRotations } from './ProgressRing';
import { Button } from './Button';
import { Screen } from './Screen';
import { colors } from './theme';

describe('Screen', () => {
  it.each([false, true])('renders its children (scroll: %s)', async (scroll) => {
    await render(
      <Screen scroll={scroll}>
        <Text>Inhalt</Text>
      </Screen>,
    );
    expect(screen.getByText('Inhalt')).toBeOnTheScreen();
  });
});

describe('Button', () => {
  it('is an accessible button that calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Zuhören" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Zuhören' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Zuhören" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Zuhören' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('renders the secondary variant as an outlined accessible button that calls onPress', async () => {
    const onPress = jest.fn();
    await render(<Button label="Abbrechen" onPress={onPress} variant="secondary" />);
    const button = screen.getByRole('button', { name: 'Abbrechen' });
    expect(button).toHaveStyle({
      backgroundColor: 'transparent',
      borderColor: colors.primary,
      borderWidth: 1.5,
    });
    expect(screen.getByText('Abbrechen')).toHaveStyle({ color: colors.primary });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when the secondary variant is disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Abbrechen" onPress={onPress} variant="secondary" disabled />);
    const button = screen.getByRole('button', { name: 'Abbrechen' });
    expect(button).toBeDisabled();
    expect(button).toHaveStyle({ borderColor: colors.primaryDisabled });
    expect(screen.getByText('Abbrechen')).toHaveStyle({ color: colors.primaryDisabled });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('DanceCandidateRow', () => {
  it('shows name, percentage, bar width and the confirmed badge', async () => {
    await render(<DanceCandidateRow name="Tango" confidence={0.824} confirmed />);
    expect(screen.getByLabelText('Tango, Übereinstimmung 82 Prozent, bestätigt')).toBeOnTheScreen();
    expect(screen.getByText('82 %')).toBeOnTheScreen();
    expect(screen.getByText('Bestätigt')).toBeOnTheScreen();
    expect(screen.getByTestId('confidence-bar')).toHaveStyle({ width: '82%' });
  });

  it('hides the badge when not confirmed and clamps out-of-range confidence', async () => {
    await render(<DanceCandidateRow name="Jive" confidence={1.7} />);
    expect(screen.getByLabelText('Jive, Übereinstimmung 100 Prozent')).toBeOnTheScreen();
    expect(screen.queryByText('Bestätigt')).not.toBeOnTheScreen();
  });

  it('treats a non-finite confidence as 0 %', async () => {
    await render(<DanceCandidateRow name="Rumba" confidence={Number.NaN} />);
    expect(screen.getByText('0 %')).toBeOnTheScreen();
  });
});

describe('LoadingState', () => {
  it('renders an accessible busy indicator with a message', async () => {
    await render(<LoadingState />);
    expect(screen.getByRole('progressbar', { name: 'Wird geladen …' })).toBeOnTheScreen();
  });
});

describe('ErrorState', () => {
  it('shows the message and calls onRetry', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState message="Keine Verbindung." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Keine Verbindung.');
    await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('shows a custom action label and calls onRetry', async () => {
    const onRetry = jest.fn();
    await render(
      <ErrorState message="Messung ungültig." actionLabel="Zurück zum Hören" onRetry={onRetry} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Zurück zum Hören' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Erneut versuchen' })).not.toBeOnTheScreen();
  });

  it('shows a secondary action next to the main one', async () => {
    const onRetry = jest.fn();
    const onTap = jest.fn();
    await render(
      <ErrorState
        message="Keine Musik."
        onRetry={onRetry}
        secondaryAction={{ label: 'Tempo tippen', onPress: onTap }}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Tempo tippen' }));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('announces the message to screen readers', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await render(<ErrorState message="Keine Verbindung." />);
    expect(announce).toHaveBeenCalledWith('Keine Verbindung.');
    announce.mockRestore();
  });

  it('hides the retry button without onRetry', async () => {
    await render(<ErrorState />);
    expect(screen.queryByRole('button')).not.toBeOnTheScreen();
  });
});

describe('EmptyState', () => {
  it('renders without a description when it is empty', async () => {
    await render(<EmptyState title="Keine Treffer" description="" />);
    expect(screen.getByRole('header', { name: 'Keine Treffer' })).toBeOnTheScreen();
  });

  it('renders title, description and action', async () => {
    await render(
      <EmptyState
        title="Noch keine Daten"
        description="Hilf mit!"
        action={<Button label="Lied anlegen" onPress={jest.fn()} />}
      />,
    );
    expect(screen.getByRole('header', { name: 'Noch keine Daten' })).toBeOnTheScreen();
    expect(screen.getByText('Hilf mit!')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lied anlegen' })).toBeOnTheScreen();
  });
});

describe('ringRotations', () => {
  it.each([
    [0, 0, 0],
    [0.25, 90, 0],
    [0.5, 180, 0],
    [0.75, 180, 90],
    [1, 180, 180],
    [-0.5, 0, 0],
    [1.5, 180, 180],
  ])('progress %p fills right %p° and left %p°', (progress, right, left) => {
    expect(ringRotations(progress)).toEqual({ right, left });
  });
});
