import { once } from 'node:events';
import { redis } from '../../src/infrastructure/redis/redis.js';

/** Client dùng chung thất bại ngay khi đang kết nối; test phải chờ kết nối ban đầu xong. */
export async function waitForRedis(): Promise<void> {
  if (redis.status !== 'ready') await once(redis, 'ready');
}
