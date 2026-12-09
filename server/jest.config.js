module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setEnv.js'],
  testTimeout: 60000, // first run downloads a MongoDB binary for the in-memory server
  collectCoverageFrom: ['src/**/*.js', '!src/server.js', '!src/seed.js'],
};
