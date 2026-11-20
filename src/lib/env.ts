import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.url({ protocol: /^https?$/ }),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  EXPO_PUBLIC_ANALYZER: z.enum(['mock', 'native']).default('mock'),
});

export type Env = z.infer<typeof envSchema>;

export type RawEnv = Record<keyof Env, string | undefined>;

export function parseEnv(raw: RawEnv): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment variables:\n${problems}\nCopy .env.example to .env and fill in the values.`,
    );
  }
  return result.data;
}

// Expo only inlines EXPO_PUBLIC_* variables that are accessed statically, so each one is listed explicitly.
export const env: Env = parseEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_ANALYZER: process.env.EXPO_PUBLIC_ANALYZER,
});
