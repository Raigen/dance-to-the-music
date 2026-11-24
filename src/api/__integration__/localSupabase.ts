import { createClient } from '@supabase/supabase-js';

/** Client options for scripts: no storage, no background token refresh. */
export const scriptAuthOptions = {
  auth: { persistSession: false, autoRefreshToken: false },
} as const;

/**
 * Checks a variable that globalSetup sets; throws when it is missing. Takes
 * the value too, because Expo's lint rule forbids `process.env[name]`.
 */
export function requireEnv(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} is not set; it comes from globalSetup.ts.`);
  return value;
}

/** Bypasses Row Level Security; only used to clean up after the tests. */
export function adminClient() {
  return createClient(
    requireEnv('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
    requireEnv('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY),
    scriptAuthOptions,
  );
}
