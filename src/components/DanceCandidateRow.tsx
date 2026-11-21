import { StyleSheet, Text, View } from 'react-native';

import { colors, fontSizes, radius, spacing } from './theme';

type DanceCandidateRowProps = {
  /** Display name of the dance (German). */
  name: string;
  /** Confidence between 0 and 1; values outside are clamped. */
  confidence: number;
  /** Shows the "Bestätigt" badge when dancers confirmed this dance. */
  confirmed?: boolean;
};

export function DanceCandidateRow({ name, confidence, confirmed = false }: DanceCandidateRowProps) {
  const percent = toPercent(confidence);
  const label = `${name}, Übereinstimmung ${percent} Prozent${confirmed ? ', bestätigt' : ''}`;

  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={label}>
      <View style={styles.header}>
        <Text style={styles.name}>{name}</Text>
        {confirmed && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Bestätigt</Text>
          </View>
        )}
        <Text style={styles.percent}>{percent} %</Text>
      </View>
      <View style={styles.track}>
        <View testID="confidence-bar" style={[styles.bar, { width: `${percent}%` }]} />
      </View>
    </View>
  );
}

function toPercent(confidence: number): number {
  if (!Number.isFinite(confidence)) return 0;
  return Math.round(Math.min(1, Math.max(0, confidence)) * 100);
}

const styles = StyleSheet.create({
  row: {
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.text,
  },
  badge: {
    backgroundColor: colors.success,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeText: {
    color: colors.onSuccess,
    fontSize: fontSizes.sm,
    fontWeight: '600',
  },
  percent: {
    fontSize: fontSizes.md,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    backgroundColor: colors.primary,
  },
});
