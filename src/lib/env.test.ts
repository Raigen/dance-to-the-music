import type { Env, RawEnv } from './env';

const VALID: RawEnv = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
  EXPO_PUBLIC_ANALYZER: 'native',
};

function importEnv(raw: RawEnv): Env {
  const original = process.env;
  process.env = { ...original, ...raw };
  try {
    let env: Env | undefined;
    jest.isolateModules(() => {
      env = jest.requireActual<typeof import('./env')>('./env').env;
    });
    if (!env) throw new Error('env module did not load');
    return env;
  } finally {
    process.env = original;
  }
}

describe('env', () => {
  it('exports typed values when all variables are valid', () => {
    expect(importEnv(VALID)).toEqual({
      EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
      EXPO_PUBLIC_ANALYZER: 'native',
    });
  });

  it('defaults the analyzer to mock', () => {
    expect(importEnv({ ...VALID, EXPO_PUBLIC_ANALYZER: undefined }).EXPO_PUBLIC_ANALYZER).toBe(
      'mock',
    );
  });

  it('throws an understandable error on import when the URL is missing', () => {
    expect(() => importEnv({ ...VALID, EXPO_PUBLIC_SUPABASE_URL: undefined })).toThrow(
      /Invalid environment variables:\n {2}- EXPO_PUBLIC_SUPABASE_URL: .*\nCopy \.env\.example to \.env/,
    );
  });

  it('rejects a URL without http or https scheme', () => {
    expect(() => importEnv({ ...VALID, EXPO_PUBLIC_SUPABASE_URL: 'localhost:54321' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
  });

  it('rejects an invalid analyzer value', () => {
    expect(() => importEnv({ ...VALID, EXPO_PUBLIC_ANALYZER: 'magic' })).toThrow(
      /EXPO_PUBLIC_ANALYZER/,
    );
  });
});
