import { Router } from 'express';
import { checkDatabase } from '../../infrastructure/database/prisma.js';
import { checkRedis } from '../../infrastructure/redis/redis.js';

type DependencyStatus = 'up' | 'down';

async function checkDependencies() {
  const [database, redis] = await Promise.all([checkDatabase(), checkRedis()]);
  return {
    database: (database ? 'up' : 'down') satisfies DependencyStatus,
    redis: (redis ? 'up' : 'down') satisfies DependencyStatus,
  };
}

/** docs/API.md §3: Redis lỗi chỉ làm liveness thành degraded; readiness cần cả DB và Redis. */
export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const checks = await checkDependencies();
  const status = checks.redis === 'up' ? 'ok' : 'degraded';
  res.status(checks.database === 'up' ? 200 : 503).json({ status, checks });
});

healthRouter.get('/health/ready', async (_req, res) => {
  const checks = await checkDependencies();
  const ready = checks.database === 'up' && checks.redis === 'up';
  res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable', checks });
});
