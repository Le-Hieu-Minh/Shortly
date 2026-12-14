import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../../src/common/errors/app-error.js';
import { signAccessToken, verifyAccessToken } from '../../../src/common/security/access-token.js';

const claims = { userId: randomUUID(), sessionId: randomUUID() };
const now = new Date('2026-12-14T03:00:00Z');
const minutes = (n: number) => new Date(now.getTime() + n * 60_000);

async function expectAuthError(promise: Promise<unknown>, code: string) {
  const error: unknown = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(AppError);
  expect(error).toMatchObject({ code, status: 401 });
}

describe('access token', () => {
  it('round-trips userId and sessionId and expires after ACCESS_TOKEN_TTL_MINUTES (15)', async () => {
    const { token, expiresAt } = await signAccessToken(claims, now);
    expect(expiresAt).toEqual(minutes(15));
    expect(await verifyAccessToken(token, minutes(14))).toEqual(claims);
  });

  it('uses HS256 with sub, sid, iat and exp claims', async () => {
    const { token } = await signAccessToken(claims, now);
    const [header, payload] = token
      .split('.')
      .slice(0, 2)
      .map((part) => JSON.parse(Buffer.from(part, 'base64url').toString()) as unknown);
    expect(header).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(payload).toEqual({
      sub: claims.userId,
      sid: claims.sessionId,
      iat: now.getTime() / 1000,
      exp: minutes(15).getTime() / 1000,
    });
  });

  it('rejects an expired token with TOKEN_EXPIRED', async () => {
    const { token } = await signAccessToken(claims, now);
    await expectAuthError(verifyAccessToken(token, minutes(16)), 'TOKEN_EXPIRED');
  });

  it('rejects a tampered token with UNAUTHENTICATED', async () => {
    const { token } = await signAccessToken(claims, now);
    const [header, , signature] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: randomUUID(), sid: claims.sessionId, iat: 0, exp: 4102444800 }),
    ).toString('base64url');
    await expectAuthError(
      verifyAccessToken(`${header ?? ''}.${forgedPayload}.${signature ?? ''}`, now),
      'UNAUTHENTICATED',
    );
  });

  it('rejects a token signed with another secret (e.g. the step-up secret)', async () => {
    const token = await new SignJWT({ sid: claims.sessionId })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(process.env.STEP_UP_TOKEN_SECRET));
    await expectAuthError(verifyAccessToken(token), 'UNAUTHENTICATED');
  });

  it('rejects an unsigned token (alg: none)', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const token = `${encode({ alg: 'none' })}.${encode({ sub: claims.userId, sid: claims.sessionId, iat: 1, exp: 4102444800 })}.`;
    await expectAuthError(verifyAccessToken(token), 'UNAUTHENTICATED');
  });

  it('rejects a correctly signed token without the sid claim', async () => {
    const token = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setIssuedAt()
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode(process.env.JWT_ACCESS_SECRET));
    await expectAuthError(verifyAccessToken(token), 'UNAUTHENTICATED');
  });

  it('rejects garbage input', async () => {
    await expectAuthError(verifyAccessToken('not-a-jwt'), 'UNAUTHENTICATED');
  });
});
