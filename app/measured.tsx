import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { isUncertain } from '@/analyzer/quality';
import { useDances } from '@/api/dances';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { DanceCandidateRow } from '@/components/DanceCandidateRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Screen } from '@/components/Screen';
import { colors, fontSizes, spacing } from '@/components/theme';
import { DANCES } from '@/domain/dances';
import { meterLabel, parseMeasurementParams } from '@/domain/measurement';
import { type DanceCandidate, rankDances } from '@/domain/rankDances';

type Param = string | string[];

type MeasuredParams = {
  bpm?: Param;
  /** `triple`, `duple` or `unknown`. */
  meter?: Param;
  /** Analyzer confidence from 0 to 1; missing after a tapped correction. */
  confidence?: Param;
};

function firstParam(value: Param | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Confidence from 0 to 1, or `null` when the param is missing or invalid. */
function parseConfidence(value: string | undefined): number | null {
  if (!value?.trim()) return null;
  const confidence = Number(value);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) return null;
  return confidence;
}

/** The first shown candidate that matched at half or double the measured tempo. */
function octaveCandidate(candidates: readonly DanceCandidate[]): DanceCandidate | undefined {
  return candidates.find((candidate) => candidate.octave !== 1);
}

export default function MeasuredScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<MeasuredParams>();
  const meterParam = firstParam(params.meter);
  const measurement = parseMeasurementParams(firstParam(params.bpm), meterParam);
  const confidence = parseConfidence(firstParam(params.confidence));
  const percent = confidence === null ? null : Math.round(confidence * 100);
  // A tapped correction has no confidence and is always trusted.
  const uncertain = confidence !== null && isUncertain({ confidence });
  // The built-in list stands in until the database answers (and on failure).
  const { data: dances = DANCES } = useDances();

  if (!measurement) {
    return (
      <Screen>
        <ErrorState
          message="Messung ungültig."
          actionLabel="Zurück zum Hören"
          onRetry={() => router.navigate('/listen')}
        />
      </Screen>
    );
  }

  const meter = measurement.meter ?? 'unknown';
  const candidates = rankDances({ bpm: measurement.bpm, meter }, dances);
  const names = new Map(dances.map((dance) => [dance.slug, dance.nameDe]));
  const nameOf = (slug: string) => names.get(slug) ?? slug;
  const octave = octaveCandidate(candidates);

  const bpm = Math.round(measurement.bpm);
  const meterText = meterLabel(measurement.meter);
  const details = percent === null ? meterText : `${meterText} · Sicherheit ${percent} %`;
  const detailsLabel = percent === null ? meterText : `${meterText}, Sicherheit ${percent} Prozent`;

  const correctTempo = () => router.push({ pathname: '/tap', params: { meter } });
  // An uncertain measurement is not passed on, so it is never stored as one.
  const assignSong = () =>
    uncertain
      ? router.push('/search')
      : router.push({
          pathname: '/search',
          params: { measurementBpm: String(measurement.bpm), meter },
        });

  return (
    <Screen>
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <View
          style={styles.tempo}
          accessible
          accessibilityLabel={`${bpm} Schläge pro Minute, ${detailsLabel}`}
        >
          <Text style={styles.bpm}>{bpm}</Text>
          <Text style={styles.bpmUnit}>BPM</Text>
          <Text style={styles.details}>{details}</Text>
        </View>

        {uncertain && <Banner message="Unsichere Messung – tippe das Tempo zur Kontrolle" />}

        {octave && (
          <Banner
            title="Evtl. doppeltes/halbes Tempo"
            message={`Bei ${Math.round(octave.matchedBpm)} BPM passt ${nameOf(octave.slug)}.`}
          />
        )}

        {candidates.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionLabel} accessibilityRole="header">
              Passende Tänze
            </Text>
            {candidates.map((candidate) => (
              <DanceCandidateRow
                key={candidate.slug}
                name={nameOf(candidate.slug)}
                confidence={candidate.score}
              />
            ))}
          </View>
        ) : (
          <EmptyState
            title="Kein passender Tanz"
            description="Korrigiere das Tempo per Tippen oder miss noch einmal."
          />
        )}
      </ScrollView>

      <View style={styles.actions}>
        {/* An uncertain measurement makes tapping the main action. */}
        <Button
          label="Tempo per Tippen korrigieren"
          variant={uncertain ? 'primary' : 'secondary'}
          onPress={correctTempo}
        />
        <Button
          label="Lied zuordnen"
          variant={uncertain ? 'secondary' : 'primary'}
          onPress={assignSong}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
  },
  bodyContent: {
    flexGrow: 1,
    gap: spacing.lg,
  },
  tempo: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  bpm: {
    // The big BPM has no font size token yet (docs/designs/README.md).
    fontSize: 64,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  bpmUnit: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textMuted,
  },
  details: {
    marginTop: spacing.sm,
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
  section: {
    gap: spacing.xs,
  },
  sectionLabel: {
    // Section labels have no font size token yet (docs/designs/README.md).
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  actions: {
    gap: spacing.sm + spacing.xs,
  },
});
