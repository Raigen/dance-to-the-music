import { createClient } from '@supabase/supabase-js';
import { execSync } from 'node:child_process';

import { scriptAuthOptions } from './localSupabase';

function supabaseStatus(): string {
  try {
    return execSync('npx supabase status -o env', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    // The CLI prints some errors to stdout (as JSON), others to stderr.
    const { stdout, stderr } = error as { stdout?: unknown; stderr?: unknown };
    const details = [stdout, stderr]
      .filter((text): text is string => typeof text === 'string' && text.trim() !== '')
      .map((text) => `\n${text.trim()}`)
      .join('');
    throw new Error(
      '`supabase status` failed. Is local Supabase running? Start it with `npm run db:start` ' +
        `(and \`npm run db:reset\` for fresh seed data).${details}`,
      { cause: error },
    );
  }
}

/**
 * Points the tests at the local Supabase stack and signs in one anonymous
 * user for the whole run. The URL and keys always come from `supabase status`,
 * never from the shell, so an environment that targets a hosted project
 * cannot be written to by accident. Test workers start after this and inherit
 * `process.env`; globalTeardown.ts deletes the user again.
 */
export default async function globalSetup(): Promise<void> {
  const status = new Map<string, string>();
  for (const line of supabaseStatus().split(/\r?\n/)) {
    const match = /^([A-Z_]+)="(.*)"$/.exec(line.trim());
    if (match) status.set(match[1], match[2]);
  }

  const read = (key: string): string => {
    const value = status.get(key);
    if (!value) throw new Error(`\`supabase status -o env\` printed no ${key}.`);
    return value;
  };

  const url = read('API_URL');
  const anonKey = read('ANON_KEY');
  process.env.EXPO_PUBLIC_SUPABASE_URL = url;
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = anonKey;
  process.env.SUPABASE_SERVICE_ROLE_KEY = read('SERVICE_ROLE_KEY');

  // Local anonymous sign-ins are limited to 30 per hour (config.toml), so the
  // whole run shares one user instead of signing in per test file.
  const { data, error } = await createClient(
    url,
    anonKey,
    scriptAuthOptions,
  ).auth.signInAnonymously();
  if (error) throw error;
  if (!data.session) throw new Error('Anonymous sign-in returned no session.');
  process.env.INTEGRATION_USER_ID = data.session.user.id;
  process.env.INTEGRATION_ACCESS_TOKEN = data.session.access_token;
  process.env.INTEGRATION_REFRESH_TOKEN = data.session.refresh_token;
}
