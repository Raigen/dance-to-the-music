import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fontSizes, radius, spacing } from './theme';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `large` for prominent single actions such as "Zuhören". */
  size?: 'regular' | 'large';
  /** Overrides the visible label for screen readers. */
  accessibilityLabel?: string;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  size = 'regular',
  accessibilityLabel,
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'large' && styles.buttonLarge,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text style={[styles.label, size === 'large' && styles.labelLarge]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLarge: {
    minHeight: 72,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
  },
  disabled: {
    backgroundColor: colors.primaryDisabled,
  },
  pressed: {
    opacity: 0.85,
  },
  label: {
    color: colors.onPrimary,
    fontSize: fontSizes.md,
    fontWeight: '600',
  },
  labelLarge: {
    fontSize: fontSizes.xl,
  },
});
