import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { requireAuth } from '../../src/common/middleware/require-auth.js';
import { requireStepUp } from '../../src/common/middleware/require-step-up.js';
import { signAccessToken } from '../../src/common/security/access-token.js';
import { signStepUpToken, StepUpScope } from '../../src/common/security/step-up-token.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';
import { buildTestApp } from '../helpers/app.js';
import { createSession, createUserWithSession, resetState } from '../helpers/db.js';
import { waitForRedis } from '../helpers/redis.js';

const app = buildTestApp((a) => {
  a.delete('/account', requireAuth, requireStepUp(StepUpScope.AccountDelete), (_req, res) => {
    res.status(204).end();
  });
});

beforeAll(waitForRedis);
beforeEach(resetState);
afterAll(async () => {
  await redis.quit();
  await prisma.$disconnect();
});

async function setup() {
  const { user, session } = await createUserWithSession();
  const { token: accessToken } = await signAccessToken({ userId: user.id, sessionId: session.id });
  return { user, session, authorization: `Bearer ${accessToken}` };
}

function deleteAccount(authorization: string, stepUpToken?: string) {
  const req = request(app).delete('/account').set('Authorization', authorization);
  if (stepUpToken !== undefined) req.set('X-Step-Up-Token', stepUpToken);
  return req;
}

describe('requireStepUp (real Redis)', () => {
  it('lets the request through with a valid token for the right user, session and scope', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    expect((await deleteAccount(authorization, token)).status).toBe(204);
  });

  it('returns 403 STEP_UP_REQUIRED when the header is missing', async () => {
    const { authorization } = await setup();
    const res = await deleteAccount(authorization);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_REQUIRED');
  });

  it('rejects the second use of the same token (one-time jti)', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    expect((await deleteAccount(authorization, token)).status).toBe(204);

    const replay = await deleteAccount(authorization, token);
    expect(replay.status).toBe(403);
    expect(replay.body.error.code).toBe('STEP_UP_INVALID');
  });

  it('accepts only one of two concurrent requests with the same token', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    const statuses = (
      await Promise.all([deleteAccount(authorization, token), deleteAccount(authorization, token)])
    ).map((res) => res.status);
    expect(statuses.sort()).toEqual([204, 403]);
  });

  it('returns 403 STEP_UP_INVALID for a token with another scope', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.SessionsRevokeAll,
    });
    const res = await deleteAccount(authorization, token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_INVALID');
  });

  it('returns 403 STEP_UP_INVALID for a token issued to another session of the same user', async () => {
    const { user, session, authorization } = await setup();
    const otherSession = await createSession(user.id);
    expect(otherSession.id).not.toBe(session.id);
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: otherSession.id,
      scope: StepUpScope.AccountDelete,
    });
    const res = await deleteAccount(authorization, token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_INVALID');
  });

  it("returns 403 STEP_UP_INVALID for another user's token (IDOR)", async () => {
    const { authorization } = await setup();
    const victim = await createUserWithSession();
    const { token } = await signStepUpToken({
      userId: victim.user.id,
      sessionId: victim.session.id,
      scope: StepUpScope.AccountDelete,
    });
    const res = await deleteAccount(authorization, token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_INVALID');
  });

  it('does not burn the token when it is rejected for a mismatch', async () => {
    const { user, session, authorization } = await setup();
    const attacker = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    expect((await deleteAccount(attacker.authorization, token)).status).toBe(403);
    expect((await deleteAccount(authorization, token)).status).toBe(204);
  });

  it('returns 403 STEP_UP_INVALID for an expired token', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken(
      { userId: user.id, sessionId: session.id, scope: StepUpScope.AccountDelete },
      new Date(Date.now() - 6 * 60_000),
    );
    const res = await deleteAccount(authorization, token);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_INVALID');
  });

  it('never accepts the access token in place of a step-up token', async () => {
    const { authorization } = await setup();
    const res = await deleteAccount(authorization, authorization.replace('Bearer ', ''));
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('STEP_UP_INVALID');
  });

  it('authenticates before checking step-up (no access token → 401)', async () => {
    const { token } = await signStepUpToken({
      userId: randomUUID(),
      sessionId: randomUUID(),
      scope: StepUpScope.AccountDelete,
    });
    const res = await request(app).delete('/account').set('X-Step-Up-Token', token);
    expect(res.status).toBe(401);
  });

  it('keeps the used jti only until the token would have expired', async () => {
    const { user, session, authorization } = await setup();
    const { token } = await signStepUpToken({
      userId: user.id,
      sessionId: session.id,
      scope: StepUpScope.AccountDelete,
    });
    await deleteAccount(authorization, token);
    const [key] = await redis.keys('step-up-used:*');
    expect(key).toBeDefined();
    const ttl = await redis.ttl(key ?? '');
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(5 * 60);
  });
});
