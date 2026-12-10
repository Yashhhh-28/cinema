/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  transform: { '^.+\\.ts$': ['ts-jest', { isolatedModules: true }] },
  testMatch: ['**/tests/**/*.test.ts'],
  globalSetup: './tests/globalSetup.ts',
  setupFiles: ['./tests/env.ts'],
  testTimeout: 30000,
};
