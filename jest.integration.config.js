// Integration tests: run the API layer against the local Supabase stack
// (`npm run db:start`), see src/api/__integration__/. `npm test` skips them.
/** @type {import('jest').Config} */
module.exports = {
  // Node's own fetch talks to the real server; the native preset stubs
  // `expo/fetch`. The app's client then keeps the session in memory.
  preset: 'jest-expo/node',
  roots: ['<rootDir>/src/api/__integration__'],
  testMatch: ['**/*.test.ts'],
  globalSetup: '<rootDir>/src/api/__integration__/globalSetup.ts',
  globalTeardown: '<rootDir>/src/api/__integration__/globalTeardown.ts',
  setupFilesAfterEnv: ['<rootDir>/src/api/__integration__/setup.ts'],
  // Real network calls; a cold local stack can take a moment to answer.
  testTimeout: 15000,
};
