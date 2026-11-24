import { createClient } from '@supabase/supabase-js';

import { ensureSession } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

/** Bypasses Row Level Security; only used to clean up after the tests. */
function adminClient() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('globalSetup did not set the local Supabase URL and keys.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

let userId: string | undefined;

// Every test file signs in like the app does: as a new anonymous user.
beforeAll(async () => {
  const session = await ensureSession(supabase.auth);
  userId = session.user.id;
});

// Removes the anonymous user and everything it wrote, even when a test failed
// halfway, so runs leave no trace and can be repeated.
afterAll(async () => {
  if (!userId) return;
  const admin = adminClient();
  for (const table of ['dance_votes', 'measurements'] as const) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error) throw error;
  }
  const recordings = await admin.from('recordings').delete().eq('created_by', userId);
  if (recordings.error) throw recordings.error;
  const deleted = await admin.auth.admin.deleteUser(userId);
  if (deleted.error) throw deleted.error;
});
