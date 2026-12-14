import type { Request, RequestHandler } from 'express';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';
import { type AccessTokenClaims, verifyAccessToken } from '../security/access-token.js';
import { isSessionRevoked } from '../security/session-denylist.js';

const bearerPattern = /^Bearer ([A-Za-z0-9._-]+)$/;

/**
 * Xác thực Bearer access token (docs/ARCHITECTURE.md §3 bước 3):
 * thiếu/sai → 401 UNAUTHENTICATED, hết hạn → 401 TOKEN_EXPIRED, phiên đã thu hồi → 401 SESSION_REVOKED.
 * Thành công → `req.auth = { userId, sessionId }`.
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = bearerPattern.exec(req.get('authorization') ?? '')?.[1];
  if (!token) throw new AppError(ErrorCode.Unauthenticated, 401, 'Authentication required');

  const claims = await verifyAccessToken(token);
  if (await isSessionRevoked(claims.sessionId)) {
    throw new AppError(ErrorCode.SessionRevoked, 401, 'Session has been revoked');
  }

  req.auth = claims;
  next();
};

/** Thông tin xác thực của request; chỉ gọi trong handler đứng sau `requireAuth`. */
export function getAuth(req: Request): AccessTokenClaims {
  if (!req.auth) throw new Error('getAuth() called on a route without requireAuth');
  return req.auth;
}
