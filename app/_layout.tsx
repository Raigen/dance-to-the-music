import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { queryKeys } from '@/api/keys';
import { ErrorState } from '@/components/ErrorState';
import { LoadingState } from '@/components/LoadingState';
// Initialises i18next before anything renders.
import '@/i18n';
import { ensureSession } from '@/lib/auth';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

// Keep the native splash screen up until the session is ready (Expo's
// recommended pattern for async startup work). Called at module scope so it
// runs before the first render.
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const { t } = useTranslation('navigation');

  return (
    <QueryClientProvider client={queryClient}>
      <SessionGate>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="recording/[id]" options={{ title: t('screens.recording') }} />
          <Stack.Screen name="recording/new" options={{ title: t('screens.newRecording') }} />
          <Stack.Screen name="measured" options={{ title: t('screens.measured') }} />
          <Stack.Screen name="tap" options={{ title: t('screens.tap'), presentation: 'modal' }} />
        </Stack>
      </SessionGate>
    </QueryClientProvider>
  );
}

/** Renders its children once a (possibly anonymous) Supabase session exists. */
function SessionGate({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation('session');

  // Supabase keeps the session fresh itself, so the query never goes stale.
  // A failed sign-in is shown right away; the user retries by hand.
  const session = useQuery({
    queryKey: queryKeys.session,
    queryFn: () => ensureSession(supabase.auth),
    staleTime: Infinity,
    retry: false,
  });

  // After a sign-out or a rejected refresh token Supabase drops the session,
  // so start over with a fresh (anonymous) one. The reset runs outside the
  // callback because Supabase must not be called from inside it.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setTimeout(() => queryClient.resetQueries({ queryKey: queryKeys.session }), 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session.isPending) SplashScreen.hide();
  }, [session.isPending]);

  // Covered by the splash screen on start; visible on a retry or a new session.
  if (session.isPending || (session.isError && session.isFetching)) return <LoadingState />;
  if (session.isError) {
    return <ErrorState message={t('signInFailed')} onRetry={() => session.refetch()} />;
  }
  return children;
}
