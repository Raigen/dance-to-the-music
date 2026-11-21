import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';

import { queryClient } from '@/lib/queryClient';
import { SCREEN_TITLES } from '@/lib/screenTitles';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="recording/[id]" options={{ title: SCREEN_TITLES.recording }} />
        <Stack.Screen name="recording/new" options={{ title: SCREEN_TITLES.newRecording }} />
        <Stack.Screen name="measured" options={{ title: SCREEN_TITLES.measured }} />
        <Stack.Screen name="tap" options={{ title: SCREEN_TITLES.tap, presentation: 'modal' }} />
      </Stack>
    </QueryClientProvider>
  );
}
