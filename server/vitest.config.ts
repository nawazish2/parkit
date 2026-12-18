import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    testTimeout: 20000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'sqlite::memory:',
      AUTO_SEED_DEMO: 'false',
      ALLOW_MOCK_PAYMENTS: 'true',
      LOG_LEVEL: 'silent',
    },
  },
});
