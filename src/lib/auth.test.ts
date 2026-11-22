import { AuthError, type Session } from '@supabase/supabase-js';

import { ensureSession, type SessionAuth } from './auth';

const SESSION: Session = {
  access_token: 'access-token',
  refresh_token: 'refresh-token',
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: 'user-1',
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-11-22T00:00:00Z',
    is_anonymous: true,
  },
};

function mockAuth(overrides: Partial<SessionAuth> = {}) {
  const auth = {
    getSession: jest.fn<ReturnType<SessionAuth['getSession']>, []>(async () => ({
      data: { session: null },
      error: null,
    })),
    signInAnonymously: jest.fn<ReturnType<SessionAuth['signInAnonymously']>, []>(async () => ({
      data: { user: SESSION.user, session: SESSION },
      error: null,
    })),
    ...overrides,
  };
  return auth;
}

describe('ensureSession', () => {
  it('returns the existing session without signing in', async () => {
    const auth = mockAuth({
      getSession: async () => ({ data: { session: SESSION }, error: null }),
    });

    await expect(ensureSession(auth)).resolves.toBe(SESSION);
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('signs in anonymously when there is no session', async () => {
    const auth = mockAuth();

    await expect(ensureSession(auth)).resolves.toBe(SESSION);
    expect(auth.signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('throws when reading the stored session fails', async () => {
    const auth = mockAuth({
      getSession: async () => ({
        data: { session: null },
        error: new AuthError('storage broken'),
      }),
    });

    await expect(ensureSession(auth)).rejects.toThrow('storage broken');
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });

  it('throws when the anonymous sign-in fails', async () => {
    const auth = mockAuth({
      signInAnonymously: async () => ({
        data: { user: null, session: null },
        error: new AuthError('anonymous sign-ins are disabled'),
      }),
    });

    await expect(ensureSession(auth)).rejects.toThrow('anonymous sign-ins are disabled');
  });

  it('throws when the sign-in returns no session', async () => {
    const auth = mockAuth({
      signInAnonymously: async () => ({
        data: { user: SESSION.user, session: null },
        error: null,
      }),
    });

    await expect(ensureSession(auth)).rejects.toThrow(/no session/);
  });
});
