import { UnrecoverableError, Worker } from 'bullmq';
import { prisma } from './infrastructure/database/prisma.js';
import { logger } from './infrastructure/logger/logger.js';
import { ANALYTICS_QUEUE } from './infrastructure/queue/queues.js';
import { createRedisConnection } from './infrastructure/redis/redis.js';
import { registerGracefulShutdown } from './shutdown.js';

// Handler cho các job (ghi click, purge, retention) được đăng ký ở Phase 6. Trước đó, job lạ
// thất bại không retry và nằm trong failed set để kiểm tra.
const analyticsWorker = new Worker(
  ANALYTICS_QUEUE,
  (job) => Promise.reject(new UnrecoverableError(`No handler for job "${job.name}"`)),
  { connection: createRedisConnection('analytics-worker', { maxRetriesPerRequest: null }) },
);

analyticsWorker.on('failed', (job, error) => {
  logger.error({ err: error, jobId: job?.id, jobName: job?.name }, 'analytics job failed');
});
analyticsWorker.on('ready', () => {
  logger.info({ queue: ANALYTICS_QUEUE }, 'worker ready');
});

registerGracefulShutdown('worker', [
  // close() chờ các job đang chạy xử lý xong.
  () => analyticsWorker.close(),
  () => prisma.$disconnect(),
]);
