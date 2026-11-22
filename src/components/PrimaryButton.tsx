import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, fontSizes, radius, spacing } from './theme';

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** `large` for prominent single actions such as "Zuhören". */
  size?: 'regular' | 'large';
  /**
   * `secondary` is an outlined, low-emphasis button for actions next to a
   * primary one, such as "Abbrechen" or "Zurücksetzen".
   */
  variant?: 'primary' | 'secondary';
  /** Overrides the visible label for screen readers. */
  accessibilityLabel?: string;
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  size = 'regular',
  variant = 'primary',
  accessibilityLabel,
}: PrimaryButtonProps) {
  const secondary = variant === 'secondary';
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
        secondary && styles.secondary,
        disabled && (secondary ? styles.secondaryDisabled : styles.disabled),
        pressed && !disabled && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.label,
          size === 'large' && styles.labelLarge,
          secondary && styles.secondaryLabel,
          secondary && disabled && styles.secondaryLabelDisabled,
        ]}
      >
        {label}
      </Text>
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
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  secondaryDisabled: {
    borderColor: colors.primaryDisabled,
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
  secondaryLabel: {
    color: colors.primary,
  },
  secondaryLabelDisabled: {
    color: colors.primaryDisabled,
  },
});
