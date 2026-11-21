import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { colors, spacing } from './theme';

type ScreenProps = {
  children: ReactNode;
  /** Wrap the content in a ScrollView for screens taller than the viewport. */
  scroll?: boolean;
};

export function Screen({ children, scroll = false }: ScreenProps) {
  if (scroll) {
    return (
      <ScrollView
        testID="screen"
        style={styles.root}
        contentContainerStyle={[styles.content, styles.scrollContent]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    );
  }
  return (
    <View testID="screen" style={[styles.root, styles.content]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  // Lets centred states (EmptyState, ErrorState, LoadingState) fill the viewport.
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    padding: spacing.md,
    gap: spacing.md,
  },
});
