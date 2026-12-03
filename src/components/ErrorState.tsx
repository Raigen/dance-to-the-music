import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { Button } from './Button';
import { colors, fontSizes, spacing } from './theme';

type ErrorStateProps = {
  message?: string;
  /** Called by the action button; without it no button is shown. */
  onRetry?: () => void;
  /** Label of the action button, e.g. "Zurück zum Hören". */
  actionLabel?: string;
  /** An optional second, low-emphasis way out, e.g. "Tempo tippen". */
  secondaryAction?: { label: string; onPress: () => void };
};

export function ErrorState({
  message = 'Etwas ist schiefgelaufen.',
  onRetry,
  actionLabel = 'Erneut versuchen',
  secondaryAction,
}: ErrorStateProps) {
  // iOS has no live regions, so announce the error explicitly.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View style={styles.container}>
      <Text style={styles.message} accessibilityRole="alert" accessibilityLiveRegion="assertive">
        {message}
      </Text>
      {onRetry && <Button label={actionLabel} onPress={onRetry} />}
      {secondaryAction && (
        <Button
          label={secondaryAction.label}
          variant="secondary"
          onPress={secondaryAction.onPress}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  message: {
    fontSize: fontSizes.md,
    color: colors.error,
    textAlign: 'center',
  },
});
