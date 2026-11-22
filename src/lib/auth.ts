import type { Session, SupabaseClient } from '@supabase/supabase-js';

/** The part of the Supabase auth client that `ensureSession` needs. */
export type SessionAuth = Pick<SupabaseClient['auth'], 'getSession' | 'signInAnonymously'>;

/**
 * Returns the stored session, or signs in anonymously when there is none.
 * Throws when either step fails, so callers can show an error state.
 */
export async function ensureSession(auth: SessionAuth): Promise<Session> {
  const stored = await auth.getSession();
  if (stored.error) throw stored.error;
  if (stored.data.session) return stored.data.session;

  const signIn = await auth.signInAnonymously();
  if (signIn.error) throw signIn.error;
  if (!signIn.data.session) throw new Error('Anonymous sign-in returned no session.');
  return signIn.data.session;
}
