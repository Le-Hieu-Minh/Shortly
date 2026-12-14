import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createRateLimiter,
  rateLimitPolicies,
  type RateLimitPolicy,
} from '../../src/common/middleware/rate-limit.js';
import { requireAuth } from '../../src/common/middleware/require-auth.js';
import { signAccessToken } from '../../src/common/security/access-token.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';
import { buildTestApp } from '../helpers/app.js';
import { createUserWithSession, resetState } from '../helpers/db.js';
import { waitForRedis } from '../helpers/redis.js';

const policy = (overrides: Partial<RateLimitPolicy>): RateLimitPolicy => ({
  name: 'test',
  limit: 2,
  windowMs: 60_000,
  key: 'ip',
  failMode: 'closed',
  ...overrides,
});

const app = buildTestApp((a) => {
  a.post('/by-ip', createRateLimiter(policy({ name: 'test-ip' })), (_req, res) => {
    res.status(204).end();
  });
  a.post(
    '/by-ip-email',
    createRateLimiter(policy({ name: 'test-ip-email', key: 'ip-email' })),
    (_req, res) => {
      res.status(204).end();
    },
  );
  a.get(
    '/by-user',
    requireAuth,
    createRateLimiter(policy({ name: 'test-user', key: 'user' })),
    (_req, res) => {
      res.status(204).end();
    },
  );
});

beforeAll(waitForRedis);
beforeEach(resetState);
afterAll(async () => {
  await redis.quit();
  await prisma.$disconnect();
});

async function bearer() {
  const { user, session } = await createUserWithSession();
  const { token } = await signAccessToken({ userId: user.id, sessionId: session.id });
  return `Bearer ${token}`;
}

describe('createRateLimiter (real Redis store)', () => {
  it('allows requests up to the limit, then returns 429 RATE_LIMITED with Retry-After', async () => {
    expect((await request(app).post('/by-ip')).status).toBe(204);
    expect((await request(app).post('/by-ip')).status).toBe(204);

    const res = await request(app).post('/by-ip');
    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED', requestId: expect.any(String) });
    const retryAfter = Number(res.headers['retry-after']);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
  });

  it('stores counters in Redis under the policy prefix with the window as TTL', async () => {
    await request(app).post('/by-ip');
    const keys = await redis.keys('rl:test-ip:*');
    expect(keys).toHaveLength(1);
    const ttl = await redis.pttl(keys[0] ?? '');
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(60_000);
  });

  it('counts IP + email separately, case-insensitively', async () => {
    const send = (email: string) => request(app).post('/by-ip-email').send({ email });
    expect((await send('an@example.com')).status).toBe(204);
    expect((await send(' AN@example.com ')).status).toBe(204);
    expect((await send('an@example.com')).status).toBe(429);
    // Email khác từ cùng IP chưa bị chặn bởi giới hạn IP + email.
    expect((await send('binh@example.com')).status).toBe(204);
  });

  it('counts per authenticated user, so one user cannot exhaust another user’s quota', async () => {
    const [alice, bob] = await Promise.all([bearer(), bearer()]);
    const call = (authorization: string) =>
      request(app).get('/by-user').set('Authorization', authorization);
    expect((await call(alice)).status).toBe(204);
    expect((await call(alice)).status).toBe(204);
    expect((await call(alice)).status).toBe(429);
    expect((await call(bob)).status).toBe(204);
  });
});

describe('rateLimitPolicies', () => {
  it('matches the limits in docs/SECURITY.md §8 and the fail modes in ARCHITECTURE.md §6', () => {
    const minutes = (n: number) => n * 60_000;
    expect(rateLimitPolicies).toEqual({
      loginPerIpEmail: {
        name: 'login-ip-email',
        limit: 10,
        windowMs: minutes(15),
        key: 'ip-email',
        failMode: 'closed',
      },
      loginPerIp: {
        name: 'login-ip',
        limit: 50,
        windowMs: minutes(15),
        key: 'ip',
        failMode: 'closed',
      },
      register: {
        name: 'register',
        limit: 5,
        windowMs: minutes(60),
        key: 'ip',
        failMode: 'closed',
      },
      refresh: { name: 'refresh', limit: 60, windowMs: minutes(15), key: 'ip', failMode: 'open' },
      stepUp: { name: 'step-up', limit: 5, windowMs: minutes(15), key: 'user', failMode: 'closed' },
      authenticatedApi: {
        name: 'api',
        limit: 600,
        windowMs: minutes(15),
        key: 'user',
        failMode: 'open',
      },
    });
  });

  it('gives every policy a unique Redis prefix', () => {
    const names = Object.values(rateLimitPolicies).map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
