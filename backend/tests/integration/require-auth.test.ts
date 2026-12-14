import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getAuth, requireAuth } from '../../src/common/middleware/require-auth.js';
import { signAccessToken } from '../../src/common/security/access-token.js';
import {
  isSessionRevoked,
  markSessionRevoked,
} from '../../src/common/security/session-denylist.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';
import { buildTestApp } from '../helpers/app.js';
import { createSession, createUserWithSession, resetState } from '../helpers/db.js';
import { waitForRedis } from '../helpers/redis.js';

const app = buildTestApp((a) => {
  a.get('/protected', requireAuth, (req, res) => {
    res.json({ data: getAuth(req) });
  });
});

beforeAll(waitForRedis);
beforeEach(resetState);
afterAll(async () => {
  await redis.quit();
  await prisma.$disconnect();
});

async function bearerFor(userId: string, sessionId: string, now?: Date) {
  const { token } = await signAccessToken({ userId, sessionId }, now);
  return `Bearer ${token}`;
}

describe('requireAuth (real Redis + PostgreSQL)', () => {
  it('attaches userId and sessionId for a valid access token', async () => {
    const { user, session } = await createUserWithSession();
    const res = await request(app)
      .get('/protected')
      .set('Authorization', await bearerFor(user.id, session.id));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { userId: user.id, sessionId: session.id } });
  });

  it.each([
    ['no Authorization header', undefined],
    ['an empty Bearer value', 'Bearer '],
    ['another scheme', 'Basic dXNlcjpwYXNz'],
    ['a lowercase scheme', 'bearer abc.def.ghi'],
    ['a malformed token', 'Bearer not-a-jwt'],
  ])('returns 401 UNAUTHENTICATED for %s', async (_case, header) => {
    const req = request(app).get('/protected');
    if (header !== undefined) req.set('Authorization', header);
    const res = await req;
    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      requestId: expect.any(String),
    });
  });

  it('returns 401 TOKEN_EXPIRED for an access token issued more than 15 minutes ago', async () => {
    const { user, session } = await createUserWithSession();
    const issuedAt = new Date(Date.now() - 16 * 60_000);
    const res = await request(app)
      .get('/protected')
      .set('Authorization', await bearerFor(user.id, session.id, issuedAt));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('returns 401 SESSION_REVOKED immediately after the session is put on the denylist', async () => {
    const { user, session } = await createUserWithSession();
    const authorization = await bearerFor(user.id, session.id);
    expect((await request(app).get('/protected').set('Authorization', authorization)).status).toBe(
      200,
    );

    expect(await markSessionRevoked(session.id)).toBe(true);

    const res = await request(app).get('/protected').set('Authorization', authorization);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_REVOKED');
  });

  it('only blocks the revoked session, not other sessions of the same user', async () => {
    const { user, session } = await createUserWithSession();
    const other = await createSession(user.id);
    await markSessionRevoked(session.id);

    const res = await request(app)
      .get('/protected')
      .set('Authorization', await bearerFor(user.id, other.id));
    expect(res.status).toBe(200);
  });
});

describe('session denylist', () => {
  it('stores the revoked session with a TTL equal to the access token lifetime', async () => {
    const sessionId = randomUUID();
    await markSessionRevoked(sessionId);
    const ttl = await redis.ttl(`revoked-session:${sessionId}`);
    expect(ttl).toBeGreaterThan(15 * 60 - 5);
    expect(ttl).toBeLessThanOrEqual(15 * 60);
    expect(await isSessionRevoked(sessionId)).toBe(true);
    expect(await isSessionRevoked(randomUUID())).toBe(false);
  });
});
