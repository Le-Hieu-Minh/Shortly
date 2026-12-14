import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createRateLimiter } from '../../src/common/middleware/rate-limit.js';
import { requireAuth } from '../../src/common/middleware/require-auth.js';
import { requireStepUp } from '../../src/common/middleware/require-step-up.js';
import { signAccessToken } from '../../src/common/security/access-token.js';
import { markSessionRevoked } from '../../src/common/security/session-denylist.js';
import { signStepUpToken, StepUpScope } from '../../src/common/security/step-up-token.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';
import { buildTestApp } from '../helpers/app.js';
import { createSession, createUserWithSession, resetState } from '../helpers/db.js';
import { waitForRedis } from '../helpers/redis.js';

// Redis failure modes (docs/ARCHITECTURE.md §6). Redis "sập" bằng cách đóng client dùng chung:
// offline queue đã tắt nên mọi lệnh thất bại ngay như khi Redis không truy cập được.
const app = buildTestApp((a) => {
  const ok = (_req: unknown, res: { status: (code: number) => { end: () => void } }) => {
    res.status(204).end();
  };
  a.get('/protected', requireAuth, ok);
  a.delete('/account', requireAuth, requireStepUp(StepUpScope.AccountDelete), ok);
  a.post(
    '/login-like',
    createRateLimiter({
      name: 'down-closed',
      limit: 5,
      windowMs: 60_000,
      key: 'ip',
      failMode: 'closed',
    }),
    ok,
  );
  a.post(
    '/api-like',
    createRateLimiter({
      name: 'down-open',
      limit: 5,
      windowMs: 60_000,
      key: 'ip',
      failMode: 'open',
    }),
    ok,
  );
});

const bearer = async (userId: string, sessionId: string) =>
  `Bearer ${(await signAccessToken({ userId, sessionId })).token}`;

beforeAll(async () => {
  await waitForRedis();
  await resetState();
  redis.disconnect();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('when Redis is down', () => {
  it('requireAuth falls back to the database and accepts an active session', async () => {
    const { user, session } = await createUserWithSession();
    const res = await request(app)
      .get('/protected')
      .set('Authorization', await bearer(user.id, session.id));
    expect(res.status).toBe(204);
  });

  it('requireAuth fails closed to the database: a session revoked in DB is rejected', async () => {
    const { user } = await createUserWithSession();
    const revoked = await createSession(user.id, { revokedAt: new Date() });
    const res = await request(app)
      .get('/protected')
      .set('Authorization', await bearer(user.id, revoked.id));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
  });

  it('requireAuth rejects a token whose session no longer exists', async () => {
    const { user, session } = await createUserWithSession();
    const authorization = await bearer(user.id, session.id);
    await prisma.session.delete({ where: { id: session.id } });
    const res = await request(app).get('/protected').set('Authorization', authorization);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
  });

  it('markSessionRevoked reports failure instead of throwing', async () => {
    const { session } = await createUserWithSession();
    expect(await markSessionRevoked(session.id)).toBe(false);
  });

  it('requireStepUp fails closed with 503 because the one-time jti cannot be recorded', async () => {
    const { user, session } = await createUserWithSession();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    const res = await request(app)
      .delete('/account')
      .set('Authorization', await bearer(user.id, session.id))
      .set('X-Step-Up-Token', token);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  it('a fail-closed rate limiter (login, register, step-up) returns 503', async () => {
    const res = await request(app).post('/login-like');
    expect(res.status).toBe(503);
    expect(res.body.error).toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      requestId: expect.any(String),
    });
  });

  it('a fail-open rate limiter (general API) lets the request through', async () => {
    expect((await request(app).post('/api-like')).status).toBe(204);
  });
});
