import express, { type Express } from 'express';
import { errorHandler, notFoundHandler } from '../../src/common/middleware/error-handler.js';
import { httpLogger } from '../../src/common/middleware/http-logger.js';

/**
 * App tối giản có đủ middleware nền (request id, JSON body, 404, error handler chuẩn) để test
 * một middleware riêng lẻ trước khi có endpoint nghiệp vụ dùng nó.
 */
export function buildTestApp(registerRoutes: (app: Express) => void): Express {
  const app = express();
  app.use(httpLogger);
  app.use(express.json({ limit: '100kb' }));
  registerRoutes(app);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
