/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts'],
  clearMocks: true,
  moduleNameMapper: {
    // @actions/github v9+ is an ESM-only package; map it to a manual mock so
    // that Jest (running in CJS mode) can resolve and mock it cleanly.
    '^@actions/github$': '<rootDir>/__mocks__/@actions/github.ts',
  },
};
