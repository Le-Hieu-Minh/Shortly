import { randomUUID } from 'node:crypto';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';

/**
 * Xóa toàn bộ dữ liệu DB test và Redis DB 1 giữa các file test.
 * Chỉ chạy khi NODE_ENV=test để không bao giờ chạm vào DB dev.
 */
export async function resetState(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') throw new Error('resetState() only runs with NODE_ENV=test');
  // CASCADE xóa theo oauth_accounts, sessions, refresh_tokens, links, click_events.
  await prisma.$executeRaw`TRUNCATE TABLE "users", "slugs", "audit_logs" CASCADE`;
  await redis.flushdb();
}

export async function createUser(overrides: { email?: string; passwordHash?: string | null } = {}) {
  return prisma.user.create({
    data: {
      email: overrides.email ?? `user-${randomUUID()}@example.com`,
      passwordHash: overrides.passwordHash ?? null,
      displayName: 'Test User',
    },
  });
}

export async function createSession(userId: string, overrides: { revokedAt?: Date } = {}) {
  const now = new Date();
  return prisma.session.create({
    data: {
      userId,
      browser: 'Chrome',
      os: 'Windows',
      deviceType: 'DESKTOP',
      authenticatedAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + 90 * 24 * 3600 * 1000),
      ...(overrides.revokedAt ? { revokedAt: overrides.revokedAt, revokedReason: 'LOGOUT' } : {}),
    },
  });
}

/** User + phiên còn hiệu lực, dùng cho test cần access token thật. */
export async function createUserWithSession() {
  const user = await createUser();
  const session = await createSession(user.id);
  return { user, session };
}
