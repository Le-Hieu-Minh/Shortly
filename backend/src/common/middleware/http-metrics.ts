import type { RequestHandler } from 'express';
import { httpRequestDuration } from '../../infrastructure/metrics/metrics.js';

/** Gắn nhãn theo mẫu route đã khớp (không dùng URL thô) để giới hạn số chuỗi metric. */
export const httpMetrics: RequestHandler = (req, res, next) => {
  const stopTimer = httpRequestDuration.startTimer();
  res.on('finish', () => {
    const matchedRoute = req.route as { path?: unknown } | undefined;
    const routePath = matchedRoute?.path;
    const route = typeof routePath === 'string' ? `${req.baseUrl}${routePath}` : 'unmatched';
    stopTimer({ route, method: req.method, status: String(res.statusCode) });
  });
  next();
};
