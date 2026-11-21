import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

// On native, "focus" means the app is in the foreground, so stale queries
// refetch when the user comes back. The web keeps TanStack's default
// (window visibility).
if (Platform.OS !== 'web') {
  focusManager.setEventListener((handleFocus) => {
    const subscription = AppState.addEventListener('change', (state) => {
      handleFocus(state === 'active');
    });
    return () => subscription.remove();
  });
}

/** The app-wide TanStack Query client, provided in the root layout. */
export const queryClient = new QueryClient();
