import { execSync } from 'node:child_process';

/**
 * Points the tests at the local Supabase stack. The URL and keys always come
 * from `supabase status`, never from the shell, so an environment that
 * targets a hosted project cannot be written to by accident.
 * Test workers start after this and inherit `process.env`.
 */
export default function globalSetup(): void {
  let output: string;
  try {
    output = execSync('npx supabase status -o env', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    throw new Error(
      'Local Supabase is not running. Start it with `npm run db:start` ' +
        '(and `npm run db:reset` for fresh seed data).',
      { cause: error },
    );
  }

  const status = new Map<string, string>();
  for (const line of output.split(/\r?\n/)) {
    const match = /^([A-Z_]+)="(.*)"$/.exec(line.trim());
    if (match) status.set(match[1], match[2]);
  }

  const read = (key: string): string => {
    const value = status.get(key);
    if (!value) throw new Error(`\`supabase status -o env\` printed no ${key}.`);
    return value;
  };

  process.env.EXPO_PUBLIC_SUPABASE_URL = read('API_URL');
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = read('ANON_KEY');
  process.env.SUPABASE_SERVICE_ROLE_KEY = read('SERVICE_ROLE_KEY');
}
