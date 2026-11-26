import { useRouter, useLocalSearchParams } from 'expo-router';
import debounce from 'lodash/debounce';
import { useEffect, useMemo, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MIN_SEARCH_LENGTH, type Recording, useRecordingSearch } from '@/api/recordings';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { Screen } from '@/components/Screen';
import { colors, fontSizes, radius, spacing } from '@/components/theme';

const SEARCH_DEBOUNCE_MS = 300;

const METER_LABELS = {
  triple: '3/4-Takt',
  duple: 'gerader Takt',
  unknown: 'Takt unbekannt',
} as const;

type MeasurementMeter = keyof typeof METER_LABELS;

/** A measurement handed over from `measured`, carried on to the next screen. */
type Measurement = { measurementBpm: string; meter: MeasurementMeter };

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Reads the measurement params; `null` when there is no valid BPM. */
function parseMeasurement(params: Record<string, string | string[] | undefined>) {
  const bpm = Number(first(params.measurementBpm));
  if (!Number.isFinite(bpm) || bpm <= 0) return null;
  const meter = first(params.meter);
  const measurement: Measurement = {
    measurementBpm: String(bpm),
    meter: meter && Object.hasOwn(METER_LABELS, meter) ? (meter as MeasurementMeter) : 'unknown',
  };
  return measurement;
}

function hitCountLabel(count: number) {
  return `${count} Treffer`;
}

export default function SearchScreen() {
  const router = useRouter();
  const measurement = parseMeasurement(useLocalSearchParams());
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const updateQuery = useMemo(
    () => debounce((value: string) => setQuery(value.trim()), SEARCH_DEBOUNCE_MS),
    [],
  );
  useEffect(() => () => updateQuery.cancel(), [updateQuery]);

  const changeText = (value: string) => {
    setText(value);
    updateQuery(value);
  };
  const search = useRecordingSearch(query);

  // Below two characters there is nothing to search, also while the debounce runs.
  const tooShort = text.trim().length < MIN_SEARCH_LENGTH || query.length < MIN_SEARCH_LENGTH;
  const results = search.data;
  const count = search.isPlaceholderData ? undefined : results?.length;

  // iOS has no live regions, and "Keine Treffer" has none either: announce explicitly.
  useEffect(() => {
    if (!tooShort && count !== undefined) {
      AccessibilityInfo.announceForAccessibility(
        count === 0 ? 'Keine Treffer' : hitCountLabel(count),
      );
    }
  }, [tooShort, count, query]);

  const openRecording = (recording: Recording) =>
    router.push({ pathname: '/recording/[id]', params: { id: recording.id, ...measurement } });

  const createRecording = () =>
    router.push({ pathname: '/recording/new', params: { title: text.trim(), ...measurement } });

  let content;
  if (tooShort) {
    content = (
      <EmptyState
        title="Lied suchen"
        description={`Gib mindestens ${MIN_SEARCH_LENGTH} Zeichen ein, um die Datenbank zu durchsuchen.`}
      />
    );
  } else if (search.isError && !search.isFetching) {
    content = (
      <ErrorState
        message="Suche fehlgeschlagen. Bitte prüfe deine Internetverbindung."
        onRetry={() => search.refetch()}
      />
    );
  } else if (results?.length === 0 && !search.isPlaceholderData) {
    content = (
      <EmptyState
        title="Keine Treffer"
        description={`„${query}“ ist noch nicht in der Datenbank.`}
        action={<Button label="Lied anlegen" onPress={createRecording} />}
      />
    );
  } else {
    content = (
      <View style={styles.results}>
        <View style={styles.countRow}>
          {count === undefined ? (
            <ActivityIndicator
              size="small"
              color={colors.primary}
              accessibilityLabel="Suche läuft"
            />
          ) : (
            <Text style={styles.count} accessibilityLiveRegion="polite">
              {hitCountLabel(count)}
            </Text>
          )}
        </View>
        <FlatList
          data={results ?? []}
          keyExtractor={(recording) => recording.id}
          renderItem={({ item }) => (
            <ResultRow recording={item} onPress={() => openRecording(item)} />
          )}
          keyboardShouldPersistTaps="handled"
        />
      </View>
    );
  }

  return (
    <Screen>
      {measurement && (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Messung: {Math.round(Number(measurement.measurementBpm))} BPM ·{' '}
            {METER_LABELS[measurement.meter]}
          </Text>
        </View>
      )}
      <SearchField value={text} onChangeText={changeText} />
      {content}
    </Screen>
  );
}

function SearchField({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (text: string) => void;
}) {
  return (
    <View style={styles.field}>
      <View style={styles.magnifier} importantForAccessibility="no-hide-descendants">
        <View style={styles.magnifierLens} />
        <View style={styles.magnifierHandle} />
      </View>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        placeholder="Titel oder Interpret"
        placeholderTextColor={colors.textMuted}
        accessibilityLabel="Lied suchen"
        testID="search-input"
        autoCorrect={false}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Pressable
          style={styles.clear}
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel="Suche löschen"
          hitSlop={spacing.sm}
        >
          <View style={styles.clearCircle}>
            <Text style={styles.clearGlyph}>×</Text>
          </View>
        </Pressable>
      )}
    </View>
  );
}

function ResultRow({ recording, onPress }: { recording: Recording; onPress: () => void }) {
  const subtitle = [recording.artist, recording.versionLabel].filter(Boolean).join(' · ');
  const label = `${recording.title} von ${recording.artist}${
    recording.versionLabel ? `, ${recording.versionLabel}` : ''
  }`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {recording.title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.surface,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  bannerText: {
    fontSize: fontSizes.sm,
    color: colors.text,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingLeft: spacing.md,
  },
  magnifier: {
    width: 18,
    height: 18,
  },
  magnifierLens: {
    width: 13,
    height: 13,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  magnifierHandle: {
    position: 'absolute',
    right: 1,
    bottom: 2,
    width: 6,
    height: 2,
    backgroundColor: colors.textMuted,
    transform: [{ rotate: '45deg' }],
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    fontSize: fontSizes.md,
    color: colors.text,
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearCircle: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearGlyph: {
    color: colors.surface,
    fontSize: fontSizes.sm,
    fontWeight: '700',
    lineHeight: fontSizes.sm + 2,
  },
  results: {
    flex: 1,
  },
  countRow: {
    minHeight: 20,
    justifyContent: 'center',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  count: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.track,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.text,
  },
  rowSubtitle: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  chevron: {
    fontSize: fontSizes.lg,
    color: colors.textMuted,
    paddingLeft: spacing.sm,
  },
});
