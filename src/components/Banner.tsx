import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSizes, radius, spacing } from './theme';

type BannerProps = {
  message: string;
  /** Optional bold first line above the message. */
  title?: string;
  /** `info` for neutral context, `error` for a failure the user should notice. */
  tone?: 'info' | 'error';
};

/** An inline message box with a coloured accent bar on the left. */
export function Banner({ message, title, tone = 'info' }: BannerProps) {
  const error = tone === 'error';
  return (
    <View style={[styles.banner, error && styles.bannerError]}>
      {title ? <Text style={[styles.title, error && styles.messageError]}>{title}</Text> : null}
      <Text
        style={[styles.message, error && styles.messageError]}
        accessibilityRole={error ? 'alert' : undefined}
        accessibilityLiveRegion={error ? 'assertive' : undefined}
      >
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    paddingVertical: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  bannerError: {
    borderLeftColor: colors.error,
  },
  title: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.text,
  },
  message: {
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  messageError: {
    color: colors.error,
  },
});
