import { pino } from 'pino';
import { env } from '../../config/env.js';

// Danh sách field cần che: docs/SECURITY.md §9.
const sensitiveKeys = [
  'password',
  'newPassword',
  'currentPassword',
  'token',
  'refreshToken',
  'accessToken',
  'authorization',
  'cookie',
  'set-cookie',
];

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: [
      ...sensitiveKeys,
      ...sensitiveKeys.map((key) => `*.${key}`),
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-step-up-token"]',
      'res.headers["set-cookie"]',
    ],
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
});
