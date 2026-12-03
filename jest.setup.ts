import i18n from '@/i18n';

// src/lib/env.ts validates these on import. Tests get local placeholder values
// so that modules importing the Supabase client can load.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-router', () => {
  const actual = jest.requireActual<typeof import('expo-router')>('expo-router');
  const Stack = Object.assign(() => null, { Screen: () => null });
  return { ...actual, Stack };
});

// expo-localization's mock reports an English device; tests run in German, the
// source language, so their assertions match the UI texts as written.
// Resources are bundled, so the switch takes effect synchronously at import time.
void i18n.changeLanguage('de');
