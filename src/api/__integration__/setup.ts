import { supabase } from '@/lib/supabase';

import { requireEnv } from './localSupabase';

// The app's client takes over the anonymous session that globalSetup.ts
// signed in, as if the app had stored it from an earlier launch.
beforeAll(async () => {
  const { error } = await supabase.auth.setSession({
    access_token: requireEnv('INTEGRATION_ACCESS_TOKEN', process.env.INTEGRATION_ACCESS_TOKEN),
    refresh_token: requireEnv('INTEGRATION_REFRESH_TOKEN', process.env.INTEGRATION_REFRESH_TOKEN),
  });
  if (error) throw error;
});
