import { errors, jwtVerify, SignJWT } from 'jose';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

const secret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const claimsSchema = z.object({ sub: z.uuid(), sid: z.uuid() });

export interface AccessTokenClaims {
  userId: string;
  sessionId: string;
}

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

/** Access token JWT HS256, hạn `ACCESS_TOKEN_TTL_MINUTES`, claims `sub`, `sid`, `iat`, `exp`. */
export async function signAccessToken(
  { userId, sessionId }: AccessTokenClaims,
  now = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = toSeconds(now);
  const expiresAtSeconds = issuedAt + env.ACCESS_TOKEN_TTL_MINUTES * 60;
  const token = await new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAtSeconds)
    .sign(secret);
  return { token, expiresAt: new Date(expiresAtSeconds * 1000) };
}

/**
 * Xác minh chữ ký (chỉ HS256), hạn và cấu trúc claims.
 * Hết hạn → `401 TOKEN_EXPIRED` (frontend gọi refresh); mọi lỗi khác → `401 UNAUTHENTICATED`.
 */
export async function verifyAccessToken(
  token: string,
  now = new Date(),
): Promise<AccessTokenClaims> {
  let payload: unknown;
  try {
    ({ payload } = await jwtVerify(token, secret, {
      algorithms: ['HS256'],
      currentDate: now,
      requiredClaims: ['sub', 'sid', 'iat', 'exp'],
    }));
  } catch (error) {
    if (error instanceof errors.JWTExpired) {
      throw new AppError(ErrorCode.TokenExpired, 401, 'Access token expired');
    }
    throw new AppError(ErrorCode.Unauthenticated, 401, 'Authentication required');
  }
  const claims = claimsSchema.safeParse(payload);
  if (!claims.success)
    throw new AppError(ErrorCode.Unauthenticated, 401, 'Authentication required');
  return { userId: claims.data.sub, sessionId: claims.data.sid };
}
