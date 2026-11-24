import { revalidateLogic, useForm } from '@tanstack/react-form';
import { router, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSubmitMeasurement } from '@/api/feedback';
import { recordingInputSchema, useUpsertRecording, type RecordingInput } from '@/api/recordings';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { colors, spacing } from '@/components/theme';
import { formatBpm, meterLabel, parseMeasurementParams } from '@/domain/measurement';

/** Form fields in screen order; validation focuses the first invalid one. */
const FIELDS = ['title', 'artist', 'versionLabel', 'isrc'] as const;

const SAVE_FAILED = 'Speichern fehlgeschlagen. Bitte erneut versuchen.';
const MEASUREMENT_FAILED =
  'Das Lied ist gespeichert, die Messung aber nicht. Bitte erneut versuchen.';

type Param = string | string[] | undefined;

type SearchParams = {
  /** Prefills the title, e.g. with the search text. */
  title?: Param;
  measurementBpm?: Param;
  /** `triple`, `duple` or `unknown`. */
  meter?: Param;
};

/** A repeated query param (`?a=1&a=2`) arrives as an array: use the first. */
function firstParam(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Android reads the error banner's live region; iOS has none, so announce there. */
function announceError(message: string) {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
}

/** True while the software keyboard is shown. */
function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/** First message of a field's errors (zod issues via Standard Schema). */
function firstError(errors: readonly unknown[] | undefined): string | undefined {
  const [error] = errors ?? [];
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) return String(error.message);
  return undefined;
}

export default function NewRecordingScreen() {
  const params = useLocalSearchParams<SearchParams>();
  const measurement = parseMeasurementParams(
    firstParam(params.measurementBpm),
    firstParam(params.meter),
  );
  const upsert = useUpsertRecording();
  const attach = useSubmitMeasurement();
  // Set when the song was saved but attaching the measurement failed: the
  // form is then locked and the footer offers a retry or to go on without it.
  const [savedId, setSavedId] = useState<string | null>(null);
  // Set synchronously, so a double tap can't send the measurement twice
  // before `attach.isPending` re-renders the button as disabled.
  const attaching = useRef(false);
  // Expo apps are edge-to-edge, so the window does not resize for the
  // keyboard on Android either: pad on both platforms, below the header.
  const headerHeight = useHeaderHeight();
  // The keyboard covers the home indicator / gesture bar, so only pad for
  // them while it is hidden.
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const footerPaddingBottom = keyboardVisible ? spacing.md : Math.max(insets.bottom, spacing.md);

  const titleInput = useRef<TextInputInstance>(null);
  const artistInput = useRef<TextInputInstance>(null);
  const versionLabelInput = useRef<TextInputInstance>(null);
  const isrcInput = useRef<TextInputInstance>(null);

  // Typed as the schema's input so the form validates with it directly;
  // read once so later param changes don't reset what the user typed.
  const [defaultValues] = useState<RecordingInput>(() => ({
    title: firstParam(params.title) ?? '',
    artist: '',
    versionLabel: '',
    isrc: '',
  }));
  const form = useForm({
    defaultValues,
    // Validate on submit; after the first submit, re-validate on every change.
    validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
    validators: { onDynamic: recordingInputSchema },
    // Awaited so `isSubmitting` covers the save, not just validation.
    onSubmit: async ({ value }) => {
      let id: string;
      try {
        id = await upsert.mutateAsync(value);
      } catch {
        // The error banner shows `upsert.isError`.
        announceError(SAVE_FAILED);
        return;
      }
      await attachAndOpen(id);
    },
    onSubmitInvalid: ({ formApi }) => {
      const messages = FIELDS.map((field) => firstError(formApi.getFieldMeta(field)?.errors));
      const firstInvalid = FIELDS.find((_, index) => messages[index]);
      // The schema is flat, so every error belongs to one of FIELDS. A future
      // form-level refine needs its own message here.
      if (!firstInvalid) return;
      const inputs = {
        title: titleInput,
        artist: artistInput,
        versionLabel: versionLabelInput,
        isrc: isrcInput,
      };
      inputs[firstInvalid].current?.focus();
      AccessibilityInfo.announceForAccessibility(messages.filter(Boolean).join(' '));
    },
  });

  const openRecording = (id: string) =>
    router.replace({ pathname: '/recording/[id]', params: { id } });

  // Attaches the measurement from the params (if any), then opens the song.
  // On failure the song stays saved and the user decides how to go on.
  async function attachAndOpen(id: string) {
    if (measurement) {
      if (attaching.current) return;
      attaching.current = true;
      try {
        await attach.mutateAsync({
          recordingId: id,
          bpm: measurement.bpm,
          meter: measurement.meter,
          source: 'device',
        });
      } catch {
        Keyboard.dismiss();
        setSavedId(id);
        announceError(MEASUREMENT_FAILED);
        return;
      } finally {
        attaching.current = false;
      }
    }
    openRecording(id);
  }

  const retryMeasurement = () => {
    if (savedId) void attachAndOpen(savedId);
  };

  // `form.state` is read live (not from the last render), so a second tap
  // while validating or saving is ignored.
  const submit = () => {
    if (!savedId && !form.state.isSubmitting) void form.handleSubmit();
  };

  const nextFieldProps = { returnKeyType: 'next', submitBehavior: 'submit' } as const;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        {measurement && (
          <Banner
            message={`Messung: ${formatBpm(measurement.bpm)} BPM · ${meterLabel(measurement.meter)}`}
          />
        )}
        <form.Field name="title">
          {(field) => (
            <TextField
              ref={titleInput}
              editable={!savedId}
              accessibilityState={{ disabled: !!savedId }}
              label="Titel"
              required
              value={field.state.value ?? ''}
              onChangeText={field.handleChange}
              error={firstError(field.state.meta.errors)}
              {...nextFieldProps}
              onSubmitEditing={() => artistInput.current?.focus()}
            />
          )}
        </form.Field>
        <form.Field name="artist">
          {(field) => (
            <TextField
              ref={artistInput}
              editable={!savedId}
              accessibilityState={{ disabled: !!savedId }}
              label="Interpret"
              required
              value={field.state.value ?? ''}
              onChangeText={field.handleChange}
              error={firstError(field.state.meta.errors)}
              {...nextFieldProps}
              onSubmitEditing={() => versionLabelInput.current?.focus()}
            />
          )}
        </form.Field>
        <form.Field name="versionLabel">
          {(field) => (
            <TextField
              ref={versionLabelInput}
              editable={!savedId}
              accessibilityState={{ disabled: !!savedId }}
              label="Version"
              placeholder="z. B. Radio Edit, Live"
              value={field.state.value ?? ''}
              onChangeText={field.handleChange}
              error={firstError(field.state.meta.errors)}
              {...nextFieldProps}
              onSubmitEditing={() => isrcInput.current?.focus()}
            />
          )}
        </form.Field>
        <form.Field name="isrc">
          {(field) => (
            <TextField
              ref={isrcInput}
              editable={!savedId}
              accessibilityState={{ disabled: !!savedId }}
              label="ISRC"
              helper="12 Zeichen, z. B. DEDEM2600001"
              autoCapitalize="characters"
              autoCorrect={false}
              value={field.state.value ?? ''}
              onChangeText={field.handleChange}
              error={firstError(field.state.meta.errors)}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          )}
        </form.Field>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
        {upsert.isError && <Banner tone="error" message={SAVE_FAILED} />}
        {savedId ? (
          <>
            {/* Kept during a retry so the layout doesn't jump. */}
            <Banner tone="error" message={MEASUREMENT_FAILED} />
            <Button
              label={attach.isPending ? 'Wird gespeichert …' : 'Erneut versuchen'}
              onPress={retryMeasurement}
              disabled={attach.isPending}
            />
            <Button
              variant="secondary"
              label="Ohne Messung weiter"
              onPress={() => openRecording(savedId)}
              disabled={attach.isPending}
            />
          </>
        ) : (
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button
                label={isSubmitting ? 'Wird gespeichert …' : 'Speichern'}
                onPress={submit}
                disabled={isSubmitting}
              />
            )}
          </form.Subscribe>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  form: {
    padding: spacing.md,
    gap: spacing.md,
  },
  footer: {
    padding: spacing.md,
    gap: spacing.md,
  },
});
