import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { logger } from '../../infrastructure/logger/logger.js';

const incomingIdPattern = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Log request + request id. Dùng lại `X-Request-Id` hợp lệ từ proxy, nếu không thì sinh mới;
 * trả về ở header response và trong mọi body lỗi.
 */
export const httpLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const incoming = req.headers['x-request-id'];
    const id =
      typeof incoming === 'string' && incomingIdPattern.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel: (_req, res, error) => {
    if (error || res.statusCode >= 500) return 'error';
    return 'info';
  },
  // Lưu lượng redirect rất lớn; health probe chỉ gây nhiễu log.
  autoLogging: { ignore: (req) => req.url?.startsWith('/health') ?? false },
});
