import { adminClient } from './localSupabase';

/**
 * Removes the run's anonymous user and everything it wrote, even when a test
 * failed halfway, so runs leave no trace and can be repeated. Every step runs
 * even when an earlier one fails; the first error is thrown at the end.
 */
export default async function globalTeardown(): Promise<void> {
  const userId = process.env.INTEGRATION_USER_ID;
  if (!userId) return;
  const admin = adminClient();
  const results = await Promise.all([
    admin.from('dance_votes').delete().eq('user_id', userId),
    admin.from('measurements').delete().eq('user_id', userId),
  ]);
  // Recordings go after the rows that reference them.
  results.push(await admin.from('recordings').delete().eq('created_by', userId));
  const deleted = await admin.auth.admin.deleteUser(userId);
  const error = [...results.map((r) => r.error), deleted.error].find((e) => e !== null);
  if (error) {
    throw new Error(`Cleanup of test user ${userId} failed: ${error.message}`, { cause: error });
  }
}
