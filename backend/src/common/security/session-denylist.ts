import { env } from '../../config/env.js';
import { prisma } from '../../infrastructure/database/prisma.js';
import { logger } from '../../infrastructure/logger/logger.js';
import { redis } from '../../infrastructure/redis/redis.js';

/**
 * Denylist phiên đã thu hồi (docs/SECURITY.md §2 "Thu hồi phiên"). Key sống bằng thời hạn access
 * token: sau đó mọi access token cấp trước khi thu hồi đều đã hết hạn, còn refresh thì bị chặn ở DB.
 */
const keyOf = (sessionId: string) => `revoked-session:${sessionId}`;

/**
 * Ghi denylist **sau khi** transaction đặt `sessions.revoked_at` đã commit.
 * Redis lỗi → trả `false` và log: thu hồi trong DB vẫn có hiệu lực (refresh bị chặn), chỉ access
 * token còn hạn chưa bị chặn ngay. Nơi gọi không được rollback thu hồi vì lỗi này.
 */
export async function markSessionRevoked(sessionId: string): Promise<boolean> {
  try {
    await redis.set(keyOf(sessionId), '1', 'EX', env.ACCESS_TOKEN_TTL_MINUTES * 60);
    return true;
  } catch (error) {
    logger.error({ err: error, sessionId }, 'failed to write revoked session to denylist');
    return false;
  }
}

/**
 * Phiên đã bị thu hồi chưa. Redis lỗi → **fail-closed về DB** (docs/ARCHITECTURE.md §6): đọc
 * `sessions.revoked_at`; phiên không còn tồn tại cũng coi là đã thu hồi.
 */
export async function isSessionRevoked(sessionId: string): Promise<boolean> {
  try {
    return (await redis.exists(keyOf(sessionId))) === 1;
  } catch (error) {
    logger.warn({ err: error, sessionId }, 'denylist unavailable, checking session in database');
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      select: { revokedAt: true },
    });
    return session === null || session.revokedAt !== null;
  }
}
