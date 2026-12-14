import { promisify } from 'node:util';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './infrastructure/database/prisma.js';
import { logger } from './infrastructure/logger/logger.js';
import { closeQueues } from './infrastructure/queue/queues.js';
import { redis } from './infrastructure/redis/redis.js';
import { registerGracefulShutdown } from './shutdown.js';

const server = createApp().listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'API listening');
});

registerGracefulShutdown('API', [
  // Ngừng nhận kết nối trước, sau đó mới giải phóng các phụ thuộc mà request đang xử lý còn dùng.
  () => promisify(server.close.bind(server))(),
  closeQueues,
  () => redis.quit(),
  () => prisma.$disconnect(),
]);
