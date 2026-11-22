import { useMemo } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { useDances } from '@/api/dances';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { colors, fontSizes, spacing } from '@/components/theme';
import type { Dance, DanceCategory } from '@/domain/dances';
import { tpmToBpm } from '@/domain/tempo';

const CATEGORY_TITLES: Record<DanceCategory, string> = {
  standard: 'Standard',
  latin: 'Latein',
  social: 'Gesellschaftstänze',
};

const CATEGORY_ORDER: readonly DanceCategory[] = ['standard', 'latin', 'social'];

const NO_TEMPO = 'Tempo noch nicht hinterlegt';

/** Spelled out so screen readers don't read "3/4" as a date or fraction. */
const SPOKEN_TIME_SIGNATURES: Record<Dance['beatsPerBar'], string> = {
  2: 'Zweivierteltakt',
  3: 'Dreivierteltakt',
  4: 'Viervierteltakt',
};

type DanceSection = { title: string; data: Dance[] };

/** Groups the dances by category, keeping their order within each category. */
function toSections(dances: readonly Dance[]): DanceSection[] {
  return CATEGORY_ORDER.map((category) => ({
    title: CATEGORY_TITLES[category],
    data: dances.filter((dance) => dance.category === category),
  })).filter((section) => section.data.length > 0);
}

/** One decimal place at most, with a German decimal comma. */
function formatTempo(value: number): string {
  return String(Math.round(value * 10) / 10).replace('.', ',');
}

type TempoRanges = { tpm: [string, string]; bpm: [string, string] };

function tempoRanges(dance: Dance): TempoRanges | null {
  if (dance.tpmMin === null || dance.tpmMax === null) return null;
  return {
    tpm: [formatTempo(dance.tpmMin), formatTempo(dance.tpmMax)],
    bpm: [
      formatTempo(tpmToBpm(dance.tpmMin, dance.beatsPerBar)),
      formatTempo(tpmToBpm(dance.tpmMax, dance.beatsPerBar)),
    ],
  };
}

function DanceRow({ dance }: { dance: Dance }) {
  const timeSignature = `${dance.beatsPerBar}/4`;
  const tempo = tempoRanges(dance);
  const tempoText = tempo
    ? `${tempo.tpm[0]}–${tempo.tpm[1]} TPM · ${tempo.bpm[0]}–${tempo.bpm[1]} BPM`
    : NO_TEMPO;
  const tempoLabel = tempo
    ? `${tempo.tpm[0]} bis ${tempo.tpm[1]} Takte pro Minute, ${tempo.bpm[0]} bis ${tempo.bpm[1]} Schläge pro Minute`
    : NO_TEMPO;

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${dance.nameDe}, ${SPOKEN_TIME_SIGNATURES[dance.beatsPerBar]}, ${tempoLabel}`}
    >
      <View style={styles.rowHeader}>
        <Text style={styles.name}>{dance.nameDe}</Text>
        <Text style={styles.muted}>{timeSignature}</Text>
      </View>
      <Text style={[styles.muted, !tempo && styles.noTempo]}>{tempoText}</Text>
    </View>
  );
}

export default function DancesScreen() {
  const { data: dances } = useDances();
  const sections = useMemo(() => (dances ? toSections(dances) : []), [dances]);

  if (!dances) {
    return (
      <Screen>
        <LoadingState message="Tänze werden geladen …" />
      </Screen>
    );
  }

  return (
    <SectionList
      style={styles.root}
      sections={sections}
      keyExtractor={(dance) => dance.slug}
      stickySectionHeadersEnabled
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionHeader} accessibilityRole="header">
          {section.title}
        </Text>
      )}
      renderItem={({ item }) => <DanceRow dance={item} />}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  sectionHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    // Section labels have no font size token yet (docs/designs/README.md).
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  row: {
    marginHorizontal: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    gap: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.track,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.text,
  },
  muted: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  noTempo: {
    fontStyle: 'italic',
  },
});
