import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  type AccessibilityActionEvent,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { colors, fontSizes, spacing } from '@/components/theme';
import { bpmFromTaps, MAX_INTERVAL_MS, MIN_TAPS } from '@/domain/tapTempo';
import { isPlausibleBpm, MAX_PLAUSIBLE_BPM, MIN_PLAUSIBLE_BPM, roundBpm } from '@/domain/tempo';

/** Screen readers hear the live BPM only every this many taps. */
const ANNOUNCE_EVERY_TAPS = 4;

/** Presses closer than this are one tap (faster than any plausible tempo). */
const MIN_TAP_GAP_MS = 100;

const PAUSE_SECONDS = MAX_INTERVAL_MS / 1000;

const TAP_TEXTS = {
  cancel: 'Abbrechen',
  apply: 'Übernehmen',
  reset: 'Zurücksetzen',
  areaLabel: 'Im Takt tippen',
  areaHint: `Mindestens ${MIN_TAPS} Mal tippen`,
  idleTitle: 'Hier im Takt tippen',
  idleHint: `Mindestens ${MIN_TAPS} Mal`,
  tappingTitle: 'Tippen',
  tappingHint: `Pause über ${PAUSE_SECONDS} s startet neu`,
  outOfRange: `Nur ${MIN_PLAUSIBLE_BPM} bis ${MAX_PLAUSIBLE_BPM} BPM möglich`,
} as const;

type TapParams = {
  /** The meter of the measurement being corrected, handed back unchanged. */
  meter?: string | string[];
};

function tapCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'Tap' : 'Taps'}`;
}

export default function TapScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<TapParams>();
  const meter = (Array.isArray(params.meter) ? params.meter[0] : params.meter) ?? 'unknown';

  // The ref holds the series for the handlers, so two presses between renders
  // both count; the state mirrors it for rendering.
  const tapsRef = useRef<number[]>([]);
  const [taps, setTaps] = useState<number[]>([]);
  const [announced, setAnnounced] = useState<string | undefined>(undefined);

  const bpm = bpmFromTaps(taps);
  const rounded = bpm === null ? null : Math.round(bpm);
  const plausible = bpm !== null && isPlausibleBpm(bpm);

  const tap = () => {
    const now = Date.now();
    const previous = tapsRef.current;
    const last = previous.at(-1);
    // One physical tap can reach us twice (touch plus screen reader action).
    if (last !== undefined && now - last < MIN_TAP_GAP_MS) return;
    // A long pause starts a new series, so the tap count matches the BPM.
    const continues = last !== undefined && now - last <= MAX_INTERVAL_MS;
    const next = continues ? [...previous, now] : [now];
    tapsRef.current = next;
    setTaps(next);
    if (!continues) setAnnounced(undefined);

    const nextBpm = bpmFromTaps(next);
    if (nextBpm !== null && next.length % ANNOUNCE_EVERY_TAPS === 0) {
      // The tap count keeps the text changing, so Android's live region speaks
      // again even when the tempo stays the same.
      const tempo = isPlausibleBpm(nextBpm)
        ? `${Math.round(nextBpm)} Schläge pro Minute`
        : TAP_TEXTS.outOfRange;
      const message = `${tempo}, ${tapCountLabel(next.length)}`;
      setAnnounced(message);
      // Android reads the live region below; iOS has none.
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    }
  };

  // Screen readers activate instead of touching, so count that as a tap too.
  // With a custom `activate` action, VoiceOver and TalkBack send no touch.
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'activate') tap();
  };

  const reset = () => {
    tapsRef.current = [];
    setTaps([]);
    setAnnounced(undefined);
  };

  const apply = () => {
    if (bpm === null || !plausible) return;
    router.dismissTo({ pathname: '/measured', params: { bpm: String(roundBpm(bpm)), meter } });
  };

  const started = taps.length > 0;

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable accessibilityRole="button" onPress={() => router.back()} hitSlop={12}>
              <Text style={styles.cancel}>{TAP_TEXTS.cancel}</Text>
            </Pressable>
          ),
        }}
      />

      <View
        style={styles.tempo}
        accessible
        accessibilityLabel={announced ?? 'Noch kein Tempo'}
        accessibilityLiveRegion="polite"
      >
        <Text style={[styles.bpm, rounded === null && styles.bpmEmpty]}>{rounded ?? '– –'}</Text>
        <Text style={styles.bpmUnit}>
          {started ? `BPM · ${tapCountLabel(taps.length)}` : 'BPM'}
        </Text>
        {bpm !== null && !plausible && <Text style={styles.warning}>{TAP_TEXTS.outOfRange}</Text>}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={TAP_TEXTS.areaLabel}
        accessibilityHint={TAP_TEXTS.areaHint}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={onAccessibilityAction}
        onPressIn={tap}
        style={({ pressed }) => [
          styles.area,
          started ? styles.areaStarted : styles.areaIdle,
          pressed && styles.areaPressed,
        ]}
      >
        <Text style={styles.areaTitle}>
          {started ? TAP_TEXTS.tappingTitle : TAP_TEXTS.idleTitle}
        </Text>
        <Text style={styles.areaHint}>{started ? TAP_TEXTS.tappingHint : TAP_TEXTS.idleHint}</Text>
      </Pressable>

      <View style={styles.actions}>
        {started && <Button label={TAP_TEXTS.reset} variant="secondary" onPress={reset} />}
        <Button label={TAP_TEXTS.apply} onPress={apply} disabled={!plausible} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.md,
    gap: spacing.lg,
  },
  cancel: {
    fontSize: fontSizes.md,
    color: colors.primary,
  },
  tempo: {
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  bpm: {
    // The big BPM has no font size token yet (docs/designs/README.md).
    fontSize: 56,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  bpmEmpty: {
    color: colors.textMuted,
  },
  bpmUnit: {
    fontSize: fontSizes.md,
    fontWeight: '600',
    color: colors.textMuted,
  },
  warning: {
    marginTop: spacing.xs,
    fontSize: fontSizes.sm,
    color: colors.error,
  },
  area: {
    // The tap area has no size token yet (docs/designs/README.md).
    height: 300,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  areaIdle: {
    borderStyle: 'dashed',
  },
  areaStarted: {
    borderStyle: 'solid',
  },
  areaPressed: {
    backgroundColor: colors.track,
  },
  areaTitle: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.primary,
  },
  areaHint: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  actions: {
    marginTop: 'auto',
    gap: spacing.sm + spacing.xs,
  },
});
