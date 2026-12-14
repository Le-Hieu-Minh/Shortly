import type { RequestHandler } from 'express';
import { logger } from '../../infrastructure/logger/logger.js';
import { redis } from '../../infrastructure/redis/redis.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';
import { type StepUpScope, verifyStepUpToken } from '../security/step-up-token.js';
import { getAuth } from './require-auth.js';

const invalid = () =>
  new AppError(ErrorCode.StepUpInvalid, 403, 'Step-up token is invalid or expired');

/**
 * Bảo vệ endpoint nhạy cảm bằng step-up token (docs/SECURITY.md §5). Đặt **sau** `requireAuth`.
 * - Thiếu header `X-Step-Up-Token` → 403 STEP_UP_REQUIRED.
 * - Sai chữ ký / hết hạn / khác user, phiên hoặc scope / đã dùng → 403 STEP_UP_INVALID.
 * - Redis lỗi khi đánh dấu `jti` → 503 (fail-closed, docs/ARCHITECTURE.md §6).
 * Token bị tiêu thụ ngay khi qua middleware, kể cả khi handler phía sau thất bại.
 */
export function requireStepUp(scope: StepUpScope): RequestHandler {
  return async (req, _res, next) => {
    const auth = getAuth(req);
    const token = req.get('x-step-up-token');
    if (!token) {
      throw new AppError(ErrorCode.StepUpRequired, 403, 'Step-up verification required');
    }

    const claims = await verifyStepUpToken(token);
    if (
      claims.userId !== auth.userId ||
      claims.sessionId !== auth.sessionId ||
      claims.scope !== scope
    ) {
      throw invalid();
    }

    const ttlSeconds = Math.max(1, Math.ceil((claims.expiresAt.getTime() - Date.now()) / 1000));
    let firstUse: string | null;
    try {
      firstUse = await redis.set(`step-up-used:${claims.jti}`, '1', 'EX', ttlSeconds, 'NX');
    } catch (error) {
      logger.error({ err: error }, 'step-up one-time check unavailable');
      throw new AppError(ErrorCode.ServiceUnavailable, 503, 'Service temporarily unavailable');
    }
    if (firstUse !== 'OK') throw invalid();

    next();
  };
}
