import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { type TempoSummary, useRecommendation } from '@/api/recommendation';
import { type Recording, useRecording } from '@/api/recordings';
import { Button } from '@/components/Button';
import { DanceCandidateRow } from '@/components/DanceCandidateRow';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
import { Screen } from '@/components/Screen';
import { colors, fontSizes, radius, spacing } from '@/components/theme';
import { DANCES } from '@/domain/dances';
import { formatBpm, meterLabel } from '@/domain/measurement';
import type { DbDanceScore, Recommendation } from '@/domain/mergeRecommendation';

/** The result screen shows at most this many dances. */
const MAX_CANDIDATES = 3;

/** Visual only: screen readers would read the check mark aloud. */
const VERIFIED_MARK = '✓ ';

const DANCE_NAMES = new Map(DANCES.map((dance) => [dance.slug, dance.nameDe]));

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Says where the recommendation comes from, e.g. "✓ Von 5 Tänzern bestätigt". */
function sourceText(source: Recommendation['source'], scores: readonly DbDanceScore[]): string {
  if (source === 'measurement') return 'Geschätzt aus Tempo';
  if (source === 'combined') return 'Kombiniert';
  const verifiedVotes = Math.max(0, ...scores.filter((s) => s.verified).map((s) => s.votes));
  // A verified dance has at least VERIFIED_MIN_VOTES (3) votes, so always plural.
  if (verifiedVotes > 0) return `${VERIFIED_MARK}Von ${verifiedVotes} Tänzern bestätigt`;
  const votes = scores.reduce((sum, score) => sum + score.votes, 0);
  return `${plural(votes, 'Stimme', 'Stimmen')}, noch nicht bestätigt`;
}

function RecordingHeader({ recording }: { recording: Recording }) {
  const subtitle = [recording.artist, recording.versionLabel].filter(Boolean).join(' · ');
  return (
    <View style={styles.header}>
      <Text style={styles.title} accessibilityRole="header">
        {recording.title}
      </Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
    </View>
  );
}

function RecommendationCard({
  recommendation,
  scores,
}: {
  recommendation: Recommendation;
  scores: readonly DbDanceScore[];
}) {
  const verified = new Set(scores.filter((s) => s.verified).map((s) => s.slug));
  const source = sourceText(recommendation.source, scores);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Empfehlung</Text>
      <View style={styles.card}>
        <Text style={styles.source} accessibilityLabel={source.replace(VERIFIED_MARK, '')}>
          {source}
        </Text>
        {recommendation.candidates.slice(0, MAX_CANDIDATES).map((candidate) => (
          <DanceCandidateRow
            key={candidate.slug}
            name={DANCE_NAMES.get(candidate.slug) ?? candidate.slug}
            confidence={candidate.confidence}
            confirmed={verified.has(candidate.slug)}
          />
        ))}
      </View>
    </View>
  );
}

function TempoSection({ tempo }: { tempo: TempoSummary }) {
  const bpm = formatBpm(tempo.medianBpm);
  const meter = meterLabel(tempo.meter);
  const count = plural(tempo.measurementCount, 'Messung', 'Messungen');
  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Tempo (Median)</Text>
      <Text
        style={styles.tempo}
        accessibilityLabel={`${bpm} Schläge pro Minute, ${meter}, ${count}`}
      >
        {`${bpm} BPM · ${meter} · ${count}`}
      </Text>
    </View>
  );
}

/** Reserves the space of the feedback component (T-409); hidden from screen readers. */
function FeedbackPlaceholder() {
  return (
    <View
      style={styles.placeholder}
      testID="feedback-placeholder"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

export default function RecordingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const recording = useRecording(id);
  const recommendation = useRecommendation(id);

  if (recording.isError || recommendation.isError) {
    return (
      <Screen>
        <ErrorState
          message="Das Lied konnte nicht geladen werden. Bitte prüfe deine Internetverbindung."
          onRetry={() => {
            void recording.refetch();
            void recommendation.refetch();
          }}
        />
      </Screen>
    );
  }

  if (recording.isPending || recommendation.isPending) {
    return (
      <Screen>
        <LoadingState message="Lied wird geladen …" />
      </Screen>
    );
  }

  if (recording.data === null) {
    return (
      <Screen>
        <EmptyState
          title="Lied nicht gefunden"
          description="Vielleicht wurde der Link falsch kopiert. Suche das Lied über die Suche."
        />
      </Screen>
    );
  }

  const { data, scores = [], tempo } = recommendation;
  const hasCandidates = data !== undefined && data.candidates.length > 0;

  return (
    <Screen scroll>
      <RecordingHeader recording={recording.data} />
      {hasCandidates ? (
        <>
          <RecommendationCard recommendation={data} scores={scores} />
          {tempo && tempo.measurementCount > 0 && <TempoSection tempo={tempo} />}
          <FeedbackPlaceholder />
        </>
      ) : (
        <EmptyState
          title="Noch keine Daten – hilf mit"
          description="Miss das Tempo oder sag uns, welcher Tanz passt."
          action={<Button label="Zuhören" onPress={() => router.navigate('/listen')} />}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  title: {
    // The song title has no font size token yet (docs/designs/README.md).
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: fontSizes.md,
    color: colors.textMuted,
  },
  section: {
    gap: spacing.sm,
  },
  sectionLabel: {
    // Section labels have no font size token yet (docs/designs/README.md).
    fontSize: 13,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  source: {
    fontSize: fontSizes.sm,
    fontWeight: '500',
    color: colors.text,
  },
  tempo: {
    fontSize: fontSizes.md,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  placeholder: {
    minHeight: 96,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.textMuted,
    borderRadius: radius.md,
  },
});
