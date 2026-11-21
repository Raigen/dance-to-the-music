import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, fontSizes, spacing } from './theme';

type LoadingStateProps = {
  message?: string;
};

export function LoadingState({ message = 'Wird geladen …' }: LoadingStateProps) {
  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.message}>{message}</Text>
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
    color: colors.textMuted,
  },
});
