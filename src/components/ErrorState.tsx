import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from './PrimaryButton';
import { colors, fontSizes, spacing } from './theme';

type ErrorStateProps = {
  message?: string;
  onRetry?: () => void;
};

export function ErrorState({ message = 'Etwas ist schiefgelaufen.', onRetry }: ErrorStateProps) {
  // iOS has no live regions, so announce the error explicitly.
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View style={styles.container}>
      <Text style={styles.message} accessibilityRole="alert" accessibilityLiveRegion="assertive">
        {message}
      </Text>
      {onRetry && <PrimaryButton label="Erneut versuchen" onPress={onRetry} />}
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
