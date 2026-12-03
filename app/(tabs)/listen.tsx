import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AccessibilityInfo, AppState, Linking, StyleSheet, Text, View } from 'react-native';

import type { AnalyzerResult } from '@/analyzer';
import { MicrophonePermissionError, NoMusicError } from '@/analyzer/errors';
import { LISTEN_DURATION_MS, useListenSession } from '@/analyzer/useListenSession';
import { Button } from '@/components/Button';
import { ErrorState } from '@/components/ErrorState';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { colors, fontSizes, spacing } from '@/components/theme';

const LISTEN_SECONDS = Math.round(LISTEN_DURATION_MS / 1000);

const LISTEN_TEXTS = {
  start: 'Zuhören',
  hint: `Halte dein Handy in Richtung Lautsprecher. Das dauert ${LISTEN_SECONDS} Sekunden.`,
  listening: 'Ich höre zu …',
  evaluating: 'Wird ausgewertet …',
  cancel: 'Abbrechen',
  error: 'Das Tempo konnte nicht bestimmt werden. Versuche es näher am Lautsprecher.',
  noMusic: 'Ich konnte keine Musik erkennen. Ist sie laut genug?',
  listenAgain: 'Nochmal zuhören',
  tapTempo: 'Tempo tippen',
  noMicrophone: 'Ohne Mikrofon kann ich nicht zuhören.',
  openSettings: 'Einstellungen öffnen',
  announceStart: `Zuhören gestartet. Das dauert ${LISTEN_SECONDS} Sekunden.`,
  announceCancel: 'Zuhören abgebrochen.',
  announceDone: 'Zuhören beendet. Tempo erkannt.',
} as const;

export default function ListenScreen() {
  const router = useRouter();

  const onResult = useCallback(
    ({ bpm, meter, confidence }: AnalyzerResult) => {
      AccessibilityInfo.announceForAccessibility(LISTEN_TEXTS.announceDone);
      router.push({
        pathname: '/measured',
        params: { bpm: String(bpm), meter, confidence: String(confidence) },
      });
    },
    [router],
  );

  const { state, start, cancel } = useListenSession({ onResult });

  // Tabs stay mounted: stop listening when the user leaves the tab or the app,
  // so the microphone closes and a late result can't pull them back.
  useFocusEffect(useCallback(() => cancel, [cancel]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') cancel();
    });
    return () => subscription.remove();
  }, [cancel]);

  const listen = () => {
    AccessibilityInfo.announceForAccessibility(LISTEN_TEXTS.announceStart);
    start();
  };

  const stop = () => {
    cancel();
    AccessibilityInfo.announceForAccessibility(LISTEN_TEXTS.announceCancel);
  };

  const errorView = (error: unknown) => {
    if (error instanceof NoMusicError) {
      return (
        <ErrorState
          message={LISTEN_TEXTS.noMusic}
          actionLabel={LISTEN_TEXTS.listenAgain}
          onRetry={listen}
          secondaryAction={{ label: LISTEN_TEXTS.tapTempo, onPress: () => router.push('/tap') }}
        />
      );
    }
    if (error instanceof MicrophonePermissionError) {
      return (
        <ErrorState
          message={LISTEN_TEXTS.noMicrophone}
          actionLabel={LISTEN_TEXTS.openSettings}
          onRetry={() => void Linking.openSettings()}
          secondaryAction={{ label: LISTEN_TEXTS.listenAgain, onPress: listen }}
        />
      );
    }
    return <ErrorState message={LISTEN_TEXTS.error} onRetry={listen} />;
  };

  if (state.status === 'error') {
    return <Screen>{errorView(state.error)}</Screen>;
  }

  if (state.status === 'listening') {
    const remaining = state.totalSeconds - state.elapsedSeconds;
    // The analyzer may still be working after the countdown has run out.
    const evaluating = remaining === 0;
    return (
      <Screen>
        <View style={styles.center}>
          <ProgressRing
            progress={state.elapsedSeconds / state.totalSeconds}
            accessibilityLabel={
              evaluating
                ? LISTEN_TEXTS.evaluating
                : `Zuhören, noch ${remaining} ${remaining === 1 ? 'Sekunde' : 'Sekunden'}`
            }
            accessibilityValue={{ min: 0, max: state.totalSeconds, now: state.elapsedSeconds }}
          >
            <Text style={styles.remaining}>{remaining} s</Text>
            <Text style={styles.remainingLabel}>verbleibend</Text>
          </ProgressRing>
          <Text style={styles.listening}>
            {evaluating ? LISTEN_TEXTS.evaluating : LISTEN_TEXTS.listening}
          </Text>
          <Button label={LISTEN_TEXTS.cancel} variant="secondary" onPress={stop} />
        </View>
      </Screen>
    );
  }

  // `idle`, and `done` once the user comes back from the result screen.
  return (
    <Screen>
      <View style={styles.center}>
        <View style={styles.backdrop}>
          <Button label={LISTEN_TEXTS.start} size="large" onPress={listen} />
        </View>
        <Text style={styles.hint}>{LISTEN_TEXTS.hint}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  backdrop: {
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: {
    maxWidth: 320,
    fontSize: fontSizes.md,
    color: colors.textMuted,
    textAlign: 'center',
  },
  remaining: {
    fontSize: 40,
    fontWeight: '700',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  remainingLabel: {
    fontSize: fontSizes.sm,
    color: colors.textMuted,
  },
  listening: {
    fontSize: fontSizes.lg,
    fontWeight: '600',
    color: colors.text,
  },
});
