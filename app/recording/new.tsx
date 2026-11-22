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

import { recordingInputSchema, useUpsertRecording } from '@/api/recordings';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { TextField } from '@/components/TextField';
import { colors, spacing } from '@/components/theme';
import { formatBpm, meterLabel, parseMeasurementParams } from '@/domain/measurement';

/** Form fields in screen order; validation focuses the first invalid one. */
const FIELDS = ['title', 'artist', 'versionLabel', 'isrc'] as const;
type Field = (typeof FIELDS)[number];
type Values = Record<Field, string>;
type Errors = Partial<Record<Field, string>>;

const SAVE_FAILED = 'Speichern fehlgeschlagen. Bitte erneut versuchen.';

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

function validate(values: Values): Errors {
  const result = recordingInputSchema.safeParse(values);
  if (result.success) return {};
  const errors: Errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as Field;
    errors[field] ??= issue.message;
  }
  return errors;
}

export default function NewRecordingScreen() {
  const params = useLocalSearchParams<SearchParams>();
  const measurement = parseMeasurementParams(
    firstParam(params.measurementBpm),
    firstParam(params.meter),
  );
  const upsert = useUpsertRecording();
  // Expo apps are edge-to-edge, so the window does not resize for the
  // keyboard on Android either: pad on both platforms, below the header.
  const headerHeight = useHeaderHeight();
  // The keyboard covers the home indicator / gesture bar, so only pad for
  // them while it is hidden.
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const footerPaddingBottom = keyboardVisible ? spacing.md : Math.max(insets.bottom, spacing.md);

  const [values, setValues] = useState<Values>({
    title: firstParam(params.title) ?? '',
    artist: '',
    versionLabel: '',
    isrc: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const titleInput = useRef<TextInputInstance>(null);
  const artistInput = useRef<TextInputInstance>(null);
  const versionLabelInput = useRef<TextInputInstance>(null);
  const isrcInput = useRef<TextInputInstance>(null);

  function change(field: Field, text: string) {
    const next = { ...values, [field]: text };
    setValues(next);
    // Once a field shows an error, re-check it on every change.
    if (errors[field]) setErrors((current) => ({ ...current, [field]: validate(next)[field] }));
  }

  function submit() {
    if (upsert.isPending) return;
    const nextErrors = validate(values);
    setErrors(nextErrors);
    const invalid = FIELDS.filter((field) => nextErrors[field]);
    if (invalid.length > 0) {
      const inputs = {
        title: titleInput,
        artist: artistInput,
        versionLabel: versionLabelInput,
        isrc: isrcInput,
      };
      inputs[invalid[0]].current?.focus();
      AccessibilityInfo.announceForAccessibility(
        invalid.map((field) => nextErrors[field]).join(' '),
      );
      return;
    }
    upsert.mutate(values, {
      onSuccess: (id) => router.replace({ pathname: '/recording/[id]', params: { id } }),
      // Android reads the error banner's live region; iOS has none.
      onError: () => {
        if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(SAVE_FAILED);
      },
    });
  }

  function fieldProps(field: Field) {
    return {
      value: values[field],
      onChangeText: (text: string) => change(field, text),
      error: errors[field],
    };
  }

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
        <TextField
          ref={titleInput}
          label="Titel"
          required
          {...fieldProps('title')}
          {...nextFieldProps}
          onSubmitEditing={() => artistInput.current?.focus()}
        />
        <TextField
          ref={artistInput}
          label="Interpret"
          required
          {...fieldProps('artist')}
          {...nextFieldProps}
          onSubmitEditing={() => versionLabelInput.current?.focus()}
        />
        <TextField
          ref={versionLabelInput}
          label="Version"
          placeholder="z. B. Radio Edit, Live"
          {...fieldProps('versionLabel')}
          {...nextFieldProps}
          onSubmitEditing={() => isrcInput.current?.focus()}
        />
        <TextField
          ref={isrcInput}
          label="ISRC"
          helper="12 Zeichen, z. B. DEDEM2600001"
          autoCapitalize="characters"
          autoCorrect={false}
          {...fieldProps('isrc')}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: footerPaddingBottom }]}>
        {upsert.isError && <Banner tone="error" message={SAVE_FAILED} />}
        <Button
          label={upsert.isPending ? 'Wird gespeichert …' : 'Speichern'}
          onPress={submit}
          disabled={upsert.isPending}
        />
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
