import { timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/app-error.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { metricsRegistry } from '../../infrastructure/metrics/metrics.js';

function hasValidMetricsToken(header: string | undefined, expected: string): boolean {
  const provided = Buffer.from(header?.replace(/^Bearer /, '') ?? '');
  const wanted = Buffer.from(expected);
  return provided.length === wanted.length && timingSafeEqual(provided, wanted);
}

/** Chỉ dùng nội bộ: Nginx chặn từ Internet; METRICS_TOKEN là lớp bảo vệ thứ hai. */
export const metricsRouter = Router();

metricsRouter.get('/metrics', async (req, res) => {
  if (env.METRICS_TOKEN && !hasValidMetricsToken(req.get('authorization'), env.METRICS_TOKEN)) {
    throw new AppError(ErrorCode.NotFound, 404, 'Resource not found');
  }
  res.setHeader('Content-Type', metricsRegistry.contentType);
  res.send(await metricsRegistry.metrics());
});
