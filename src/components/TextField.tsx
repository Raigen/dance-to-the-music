import type { Ref } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';

import { colors, fontSizes, radius, spacing } from './theme';

type TextFieldProps = Omit<TextInputProps, 'style' | 'accessibilityLabel' | 'accessibilityHint'> & {
  /** Visible label above the input; also its accessibility label. */
  label: string;
  /** Required fields get "*", the others "(optional)". */
  required?: boolean;
  /** Hint below the input, hidden while an error is shown. */
  helper?: string;
  /** Validation message below the input; also turns the border red. */
  error?: string;
  ref?: Ref<TextInputInstance>;
};

/** A labelled single-line text input with helper and error text. */
export function TextField({
  label,
  required = false,
  helper,
  error,
  ref,
  ...inputProps
}: TextFieldProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label} importantForAccessibility="no" accessibilityElementsHidden>
        {label} {required ? '*' : '(optional)'}
      </Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        // RN has no "required" accessibility state, so say it in the hint.
        accessibilityHint={error ?? (required ? 'Pflichtfeld' : undefined)}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error ? styles.inputError : null]}
        {...inputProps}
      />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: fontSizes.sm,
    fontWeight: '600',
    color: colors.text,
  },
  input: {
    height: 48,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.textMuted,
    borderRadius: radius.md,
    fontSize: fontSizes.md,
    color: colors.text,
    backgroundColor: colors.background,
  },
  inputError: {
    borderWidth: 2,
    borderColor: colors.error,
  },
  helper: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  error: {
    fontSize: fontSizes.sm,
    color: colors.error,
  },
});
