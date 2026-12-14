import { defineConfig } from 'vitest/config';

// Integration test dùng container postgres-test thật (5433) và Redis DB 1 (docs/TESTING.md).
// Các giá trị dưới đây là dữ liệu test local, không phải secret.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: 'postgresql://shortlink:shortlink_test@localhost:5433/shortlink_test',
      REDIS_URL: 'redis://localhost:6379/1',
      JWT_ACCESS_SECRET: 'test-jwt-access-secret-0123456789abcdef',
      STEP_UP_TOKEN_SECRET: 'test-step-up-token-secret-0123456789abcdef',
      LINK_ACCESS_SECRET: 'test-link-access-secret-0123456789abcdef',
      COOKIE_SIGNING_SECRET: 'test-cookie-signing-secret-0123456789abcdef',
      VISITOR_HASH_SECRET: 'test-visitor-hash-secret-0123456789abcdef',
      FRONTEND_URL: 'http://localhost:5173',
      SHORT_BASE_URL: 'http://localhost:5000',
    },
  },
});
