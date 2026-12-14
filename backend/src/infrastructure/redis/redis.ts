import { Redis, type RedisOptions } from 'ioredis';
import { env } from '../../config/env.js';
import { logger } from '../logger/logger.js';

/**
 * Client dùng chung (cache, rate limit, denylist). Lệnh thất bại ngay khi mất kết nối
 * để nơi gọi áp dụng được bảng Redis failure modes trong docs/ARCHITECTURE.md §6.
 */
export const redis = createRedisConnection('app', { enableOfflineQueue: false });

/** BullMQ yêu cầu kết nối của nó đặt `maxRetriesPerRequest: null`. */
export function createRedisConnection(name: string, options: RedisOptions = {}): Redis {
  const connection = new Redis(env.REDIS_URL, { connectionName: name, ...options });
  connection.on('error', (error) => {
    logger.warn({ err: error, connection: name }, 'redis connection error');
  });
  return connection;
}

export async function checkRedis(): Promise<boolean> {
  try {
    await redis.ping();
    return true;
  } catch (error) {
    logger.warn({ err: error }, 'redis health check failed');
    return false;
  }
}
