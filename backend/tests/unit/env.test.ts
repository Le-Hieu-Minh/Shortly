import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env.js';

const validEnv = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  STEP_UP_TOKEN_SECRET: 'b'.repeat(32),
  LINK_ACCESS_SECRET: 'c'.repeat(32),
  COOKIE_SIGNING_SECRET: 'd'.repeat(32),
  VISITOR_HASH_SECRET: 'e'.repeat(32),
  FRONTEND_URL: 'http://localhost:5173',
  SHORT_BASE_URL: 'http://localhost:5000',
};

describe('parseEnv', () => {
  it('applies documented defaults', () => {
    const env = parseEnv(validEnv);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 5000,
      ACCESS_TOKEN_TTL_MINUTES: 15,
      REFRESH_TOKEN_TTL_DAYS: 30,
      SESSION_MAX_AGE_DAYS: 90,
      REFRESH_REUSE_GRACE_SECONDS: 10,
      CLICK_RETENTION_DAYS: 395,
      REDIRECT_RATE_LIMIT_PER_MINUTE: 3000,
      TRUST_PROXY_HOPS: 0,
      BLOCKED_DESTINATION_DOMAINS: [],
    });
  });

  it('treats empty strings as unset so a copied .env.example uses defaults', () => {
    expect(parseEnv({ ...validEnv, PORT: '', GOOGLE_CLIENT_ID: '' }).PORT).toBe(5000);
  });

  it('normalizes the blocked domain list', () => {
    const env = parseEnv({ ...validEnv, BLOCKED_DESTINATION_DOMAINS: ' Evil.com, ,bad.org ' });
    expect(env.BLOCKED_DESTINATION_DOMAINS).toEqual(['evil.com', 'bad.org']);
  });

  it('rejects a missing required variable without printing any value', () => {
    const { DATABASE_URL: _omitted, ...rest } = validEnv;
    expect(() => parseEnv({ ...rest, JWT_ACCESS_SECRET: 'short-secret-value' })).toThrow(
      /DATABASE_URL[\s\S]*JWT_ACCESS_SECRET/,
    );
    try {
      parseEnv({ ...rest, JWT_ACCESS_SECRET: 'short-secret-value' });
    } catch (error) {
      expect(String(error)).not.toContain('short-secret-value');
    }
  });

  it('rejects identical access and step-up secrets', () => {
    expect(() =>
      parseEnv({ ...validEnv, STEP_UP_TOKEN_SECRET: validEnv.JWT_ACCESS_SECRET }),
    ).toThrow(/STEP_UP_TOKEN_SECRET/);
  });

  it('requires the Google variables to be set together', () => {
    expect(() => parseEnv({ ...validEnv, GOOGLE_CLIENT_ID: 'id-only' })).toThrow(
      /GOOGLE_CLIENT_ID/,
    );
  });

  it('rejects a non-postgres DATABASE_URL', () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });
});
