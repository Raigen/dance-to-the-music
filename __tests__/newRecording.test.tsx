import { PostgrestError } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AccessibilityInfo, Text, TextInput } from 'react-native';
import type { ReactNode } from 'react';
import { Stack } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import NewRecordingScreen from '../app/recording/new';
import { supabase } from '@/lib/supabase';

// jest.setup.ts stubs out Stack; the screen needs a real header for its height.
jest.unmock('expo-router');
jest.mock('@/lib/supabase', () => ({
  supabase: { rpc: jest.fn(), from: jest.fn() },
}));

const rpc = supabase.rpc as unknown as jest.Mock;
const from = supabase.from as unknown as jest.Mock;
const insert = jest.fn();

const RECORDING_ID = '0b9a4c1e-5f7d-4e8a-9c2b-1d3e5f7a9b0c';

function RecordingStub() {
  return <Text>Lied-Detail</Text>;
}

function Providers({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false, gcTime: Infinity } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function renderNewRecording(initialUrl = '/recording/new') {
  return renderRouter(
    {
      _layout: () => <Stack />,
      'recording/new': NewRecordingScreen,
      'recording/[id]': RecordingStub,
    },
    { initialUrl, wrapper: Providers },
  );
}

function field(name: string) {
  return screen.getByLabelText(name);
}

async function fillRequired() {
  await fireEvent.changeText(field('Titel'), 'Demo: Xylofon');
  await fireEvent.changeText(field('Interpret'), 'Die Beispiele');
}

async function save() {
  await fireEvent.press(screen.getByRole('button', { name: 'Speichern' }));
}

// The jest-expo TextInput mock shares one `focus` mock across instances; its
// call contexts are the focused inputs.
const focusMock = (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype.focus;

function focusedLabels(): string[] {
  return focusMock.mock.contexts.map(
    (input: { props: { accessibilityLabel: string } }) => input.props.accessibilityLabel,
  );
}

const dbError = () => new PostgrestError({ message: 'boom', details: '', hint: '', code: 'XX000' });

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

beforeEach(() => {
  rpc.mockReset();
  insert.mockReset().mockResolvedValue({ error: null });
  from.mockReset().mockReturnValue({ insert });
  focusMock.mockClear();
  announce.mockClear();
});

describe('NewRecordingScreen', () => {
  it('shows an error under each empty required field and does not save', async () => {
    await renderNewRecording();

    await save();

    expect(screen.getByText('Bitte gib einen Titel ein.')).toBeOnTheScreen();
    expect(screen.getByText('Bitte gib einen Interpreten ein.')).toBeOnTheScreen();
    expect(field('Titel')).toHaveProp('accessibilityHint', 'Bitte gib einen Titel ein.');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('focuses the first invalid field and announces the errors', async () => {
    await renderNewRecording();
    await fireEvent.changeText(field('Titel'), 'Demo: Xylofon');

    await save();

    expect(focusedLabels()).toEqual(['Interpret']);
    expect(announce).toHaveBeenCalledWith('Bitte gib einen Interpreten ein.');
  });

  it('focuses the ISRC when it is the only invalid field', async () => {
    await renderNewRecording();
    await fillRequired();
    await fireEvent.changeText(field('ISRC'), 'DE-123');

    await save();

    expect(focusedLabels()).toEqual(['ISRC']);
  });

  it('rejects a malformed ISRC', async () => {
    await renderNewRecording();
    await fillRequired();
    await fireEvent.changeText(field('ISRC'), 'DE-123');

    await save();

    expect(
      screen.getByText('Die ISRC besteht aus 12 Zeichen, z. B. DEDEM2600001.'),
    ).toBeOnTheScreen();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('rejects a title over 200 characters', async () => {
    await renderNewRecording();
    await fillRequired();
    await fireEvent.changeText(field('Titel'), 'a'.repeat(201));

    await save();

    expect(screen.getByText('Der Titel darf höchstens 200 Zeichen lang sein.')).toBeOnTheScreen();
    expect(focusedLabels()).toEqual(['Titel']);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('clears a field error as soon as the input becomes valid', async () => {
    await renderNewRecording();
    await save();

    await fireEvent.changeText(field('Titel'), 'Demo: Xylofon');

    expect(screen.queryByText('Bitte gib einen Titel ein.')).not.toBeOnTheScreen();
    expect(screen.getByText('Bitte gib einen Interpreten ein.')).toBeOnTheScreen();
  });

  it('saves the recording and replaces the screen with its result', async () => {
    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    const router = await renderNewRecording();
    await fillRequired();
    await fireEvent.changeText(field('Version'), 'Radio Edit');
    await fireEvent.changeText(field('ISRC'), 'dedem2600042');

    await save();

    expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
    expect(router.getPathname()).toBe(`/recording/${RECORDING_ID}`);
    expect(rpc).toHaveBeenCalledWith('upsert_recording', {
      p_title: 'Demo: Xylofon',
      p_artist: 'Die Beispiele',
      p_isrc: 'DEDEM2600042',
      p_version_label: 'Radio Edit',
    });
  });

  it('keeps the input and shows an error banner when saving fails', async () => {
    rpc.mockResolvedValue({
      data: null,
      error: dbError(),
    });
    await renderNewRecording();
    await fillRequired();

    await save();

    expect(
      await screen.findByText('Speichern fehlgeschlagen. Bitte erneut versuchen.'),
    ).toBeOnTheScreen();
    expect(field('Titel')).toHaveDisplayValue('Demo: Xylofon');

    rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
    await save();
    expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
  });

  it('prefills the title from the search', async () => {
    await renderNewRecording('/recording/new?title=Xylofon');

    expect(field('Titel')).toHaveDisplayValue('Xylofon');
  });

  it('uses the first value of a repeated param', async () => {
    await renderNewRecording(
      '/recording/new?title=Xylofon&title=Zither&measurementBpm=126&measurementBpm=90',
    );

    expect(field('Titel')).toHaveDisplayValue('Xylofon');
    expect(screen.getByText('Messung: 126 BPM · Takt unbekannt')).toBeOnTheScreen();
  });

  it.each([
    ['duple', 'Messung: 126 BPM · gerader Takt'],
    ['triple', 'Messung: 126 BPM · 3/4-Takt'],
    ['unknown', 'Messung: 126 BPM · Takt unbekannt'],
  ])('shows the measurement banner for meter "%s"', async (meter, text) => {
    await renderNewRecording(`/recording/new?measurementBpm=126&meter=${meter}`);

    expect(screen.getByText(text)).toBeOnTheScreen();
  });

  it('shows no measurement banner without a valid BPM', async () => {
    await renderNewRecording('/recording/new?measurementBpm=abc&meter=duple');

    expect(screen.queryByText(/^Messung:/)).not.toBeOnTheScreen();
  });

  describe('with a measurement', () => {
    const MEASURED_URL = '/recording/new?measurementBpm=86.96&meter=triple';

    it.each([
      ['triple', 'triple'],
      ['duple', 'duple'],
      ['unknown', null],
    ])('attaches the measurement for meter "%s" to the new song', async (meter, sent) => {
      rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
      const router = await renderNewRecording(`/recording/new?measurementBpm=86.96&meter=${meter}`);
      await fillRequired();

      await save();

      expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
      expect(router.getPathname()).toBe(`/recording/${RECORDING_ID}`);
      expect(from).toHaveBeenCalledWith('measurements');
      expect(insert).toHaveBeenCalledWith({
        recording_id: RECORDING_ID,
        bpm: 87,
        meter: sent,
        confidence: null,
        source: 'device',
      });
    });

    it('sends nothing without a measurement', async () => {
      rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
      await renderNewRecording();
      await fillRequired();

      await save();

      expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
      expect(from).not.toHaveBeenCalled();
    });

    it('sends nothing for an invalid BPM', async () => {
      rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
      await renderNewRecording('/recording/new?measurementBpm=abc&meter=duple');
      await fillRequired();

      await save();

      expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
      expect(from).not.toHaveBeenCalled();
    });

    it('sends nothing when saving the song fails', async () => {
      rpc.mockResolvedValue({ data: null, error: dbError() });
      await renderNewRecording(MEASURED_URL);
      await fillRequired();

      await save();

      expect(
        await screen.findByText('Speichern fehlgeschlagen. Bitte erneut versuchen.'),
      ).toBeOnTheScreen();
      expect(from).not.toHaveBeenCalled();
    });

    describe('when attaching it fails', () => {
      const FAILED = 'Das Lied ist gespeichert, die Messung aber nicht. Bitte erneut versuchen.';

      async function saveWithFailingMeasurement() {
        rpc.mockResolvedValue({ data: RECORDING_ID, error: null });
        insert.mockResolvedValueOnce({ error: dbError() });
        const router = await renderNewRecording(MEASURED_URL);
        await fillRequired();
        await save();
        expect(await screen.findByText(FAILED)).toBeOnTheScreen();
        return router;
      }

      it('stays on the screen with the song locked', async () => {
        const router = await saveWithFailingMeasurement();

        expect(router.getPathname()).toBe('/recording/new');
        expect(field('Titel')).toHaveProp('editable', false);
        expect(field('Titel')).toBeDisabled();
        expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeOnTheScreen();
        expect(announce).toHaveBeenCalledWith(FAILED);
      });

      it('retries only the measurement, then opens the song', async () => {
        const router = await saveWithFailingMeasurement();

        await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));

        expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
        expect(router.getPathname()).toBe(`/recording/${RECORDING_ID}`);
        expect(rpc).toHaveBeenCalledTimes(1);
        expect(insert).toHaveBeenCalledTimes(2);
        expect(insert).toHaveBeenLastCalledWith(
          expect.objectContaining({ recording_id: RECORDING_ID, bpm: 87, meter: 'triple' }),
        );
      });

      it('stays locked when the retry fails too', async () => {
        const router = await saveWithFailingMeasurement();
        insert.mockResolvedValueOnce({ error: dbError() });

        await fireEvent.press(screen.getByRole('button', { name: 'Erneut versuchen' }));

        await waitFor(() => expect(insert).toHaveBeenCalledTimes(2));
        expect(await screen.findByRole('button', { name: 'Erneut versuchen' })).toBeEnabled();
        expect(screen.getByText(FAILED)).toBeOnTheScreen();
        expect(router.getPathname()).toBe('/recording/new');
      });

      it('opens the song without the measurement on request', async () => {
        const router = await saveWithFailingMeasurement();

        await fireEvent.press(screen.getByRole('button', { name: 'Ohne Messung weiter' }));

        expect(await screen.findByText('Lied-Detail')).toBeOnTheScreen();
        expect(router.getPathname()).toBe(`/recording/${RECORDING_ID}`);
        expect(insert).toHaveBeenCalledTimes(1);
      });
    });
  });

  it('disables the button while saving', async () => {
    rpc.mockReturnValue(new Promise(() => {}));
    await renderNewRecording();
    await fillRequired();

    await save();

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Wird gespeichert …' })).toBeDisabled(),
    );
  });
});
