import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler.js';
import { httpLogger } from './common/middleware/http-logger.js';
import { httpMetrics } from './common/middleware/http-metrics.js';
import { buildOpenApiDocument } from './docs/openapi.js';
import { healthRouter } from './modules/health/health.routes.js';
import { metricsRouter } from './modules/health/metrics.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(httpLogger);
  app.use(httpMetrics);
  app.use(
    helmet({
      hsts: env.NODE_ENV === 'production',
      contentSecurityPolicy: { directives: { frameAncestors: ["'none'"] } },
    }),
  );
  // Không dùng CORS middleware: API phục vụ cùng origin với app (ADR-024, docs/ARCHITECTURE.md §8).
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use(healthRouter);
  app.use(metricsRouter);

  const openApiDocument = buildOpenApiDocument();
  app.get('/api/docs.json', (_req, res) => {
    res.json(openApiDocument);
  });
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

  // Router của các module (/api/v1/*, /:slug) được gắn vào đây từ Phase 4.

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
