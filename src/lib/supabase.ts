import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from './env';

// Web static rendering runs this module in Node, where there is no
// localStorage for AsyncStorage to use; the session only lives in the browser.
const isServerRender = Platform.OS === 'web' && typeof window === 'undefined';

// TODO(T-212): pass the generated `Database` type as `createClient<Database>`.
/** The app-wide Supabase client. The session is persisted in AsyncStorage. */
export const supabase = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      storage: isServerRender ? undefined : AsyncStorage,
      persistSession: !isServerRender,
      autoRefreshToken: !isServerRender,
      detectSessionInUrl: false,
    },
  },
);

// On native, Supabase cannot tell whether the app is in the foreground, so
// token refresh is started and stopped with the app state. The web handles
// this itself through the page visibility.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
