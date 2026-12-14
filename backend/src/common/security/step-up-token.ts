import { randomUUID } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

/** Scope theo docs/API.md §7. */
export const StepUpScope = {
  PasswordSet: 'password:set',
  AccountDelete: 'account:delete',
  SessionsRevokeAll: 'sessions:revoke_all',
  OAuthLink: 'oauth:link',
  OAuthUnlink: 'oauth:unlink',
} as const;
export type StepUpScope = (typeof StepUpScope)[keyof typeof StepUpScope];

export const STEP_UP_TTL_SECONDS = 5 * 60;

// Secret riêng (env bắt buộc khác JWT_ACCESS_SECRET) nên access token không thể dùng thay step-up token.
const secret = new TextEncoder().encode(env.STEP_UP_TOKEN_SECRET);
const scopeValues = Object.values(StepUpScope) as [StepUpScope, ...StepUpScope[]];
const claimsSchema = z.object({
  sub: z.uuid(),
  sid: z.uuid(),
  scope: z.enum(scopeValues),
  jti: z.uuid(),
  exp: z.number().int(),
});

export interface StepUpClaims {
  userId: string;
  sessionId: string;
  scope: StepUpScope;
  jti: string;
  expiresAt: Date;
}

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** Step-up token JWT HS256, hạn 5 phút, gắn với user + phiên + một scope, `jti` dùng một lần. */
export async function signStepUpToken(
  input: { userId: string; sessionId: string; scope: StepUpScope },
  now = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = toSeconds(now);
  const expiresAtSeconds = issuedAt + STEP_UP_TTL_SECONDS;
  const token = await new SignJWT({ sid: input.sessionId, scope: input.scope })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(input.userId)
    .setJti(randomUUID())
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAtSeconds)
    .sign(secret);
  return { token, expiresAt: new Date(expiresAtSeconds * 1000) };
}

/** Mọi lỗi (chữ ký, hết hạn, sai cấu trúc) → `403 STEP_UP_INVALID`. Chưa kiểm tra one-time. */
export async function verifyStepUpToken(token: string, now = new Date()): Promise<StepUpClaims> {
  let payload: unknown;
  try {
    ({ payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      currentDate: now,
      requiredClaims: ['sub', 'sid', 'scope', 'jti', 'exp'],
    }));
  } catch {
    throw new AppError(ErrorCode.StepUpInvalid, 403, 'Step-up token is invalid or expired');
  }
  const claims = claimsSchema.safeParse(payload);
  if (!claims.success) {
    throw new AppError(ErrorCode.StepUpInvalid, 403, 'Step-up token is invalid or expired');
  }
  const { sub, sid, scope, jti, exp } = claims.data;
  return { userId: sub, sessionId: sid, scope, jti, expiresAt: new Date(exp * 1000) };
}
