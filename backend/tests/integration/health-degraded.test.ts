import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/infrastructure/database/prisma.js';
import { redis } from '../../src/infrastructure/redis/redis.js';
import { waitForRedis } from '../helpers/redis.js';

// Giả lập Redis bị mất bằng cách đóng client dùng chung (offline queue đã tắt,
// nên lệnh thất bại ngay như khi Redis sập thật).
describe('health when Redis is down', () => {
  const app = createApp();

  beforeAll(async () => {
    await waitForRedis();
    redis.disconnect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('GET /health stays 200 but reports degraded', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'degraded', checks: { database: 'up', redis: 'down' } });
  });

  it('GET /health/ready returns 503', async () => {
    const res = await request(app).get('/health/ready');
    expect(res.status).toBe(503);
    expect(res.body.checks.redis).toBe('down');
  });
});
