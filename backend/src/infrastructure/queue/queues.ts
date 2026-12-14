import { Queue } from 'bullmq';
import { createRedisConnection } from '../redis/redis.js';

export const ANALYTICS_QUEUE = 'analytics';

/** Tên job trên hàng đợi analytics (handler được thêm ở Phase 6). */
export const AnalyticsJob = {
  Click: 'click',
} as const;

let analyticsQueue: Queue | undefined;

/** Tạo khi cần lần đầu để process không bao giờ enqueue thì không mở kết nối Redis. */
export function getAnalyticsQueue(): Queue {
  analyticsQueue ??= new Queue(ANALYTICS_QUEUE, {
    connection: createRedisConnection('analytics-queue', { maxRetriesPerRequest: null }),
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: true,
      removeOnFail: { age: 7 * 24 * 3600 },
    },
  });
  return analyticsQueue;
}

export async function closeQueues(): Promise<void> {
  await analyticsQueue?.close();
}
