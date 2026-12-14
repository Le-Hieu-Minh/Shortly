import type { Request } from 'express';
import {
  ipKeyGenerator,
  type Options,
  rateLimit,
  type RateLimitRequestHandler,
  type Store,
} from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import { logger } from '../../infrastructure/logger/logger.js';
import { redis } from '../../infrastructure/redis/redis.js';
import { AppError } from '../errors/app-error.js';
import { ErrorCode } from '../errors/error-codes.js';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * - `open`: Redis lỗi → cho request đi tiếp và log (redirect, API chung đã có xác thực).
 * - `closed`: Redis lỗi → 503 (login, register, step-up: không mở cửa cho brute force).
 * Bảng hành vi: docs/ARCHITECTURE.md §6.
 */
export type RateLimitFailMode = 'open' | 'closed';

/** Định danh client để đếm: IP, IP + email trong body (login), hoặc user đã xác thực. */
export type RateLimitKey = 'ip' | 'ip-email' | 'user';

export interface RateLimitPolicy {
  /** Tiền tố key Redis `rl:<name>:`; mỗi policy một tên riêng. */
  name: string;
  limit: number;
  windowMs: number;
  key: RateLimitKey;
  failMode: RateLimitFailMode;
}

/**
 * Giới hạn của Phase 4. Nguồn duy nhất của các con số: docs/SECURITY.md §8.
 * `refresh` không có trong danh sách fail-closed của ARCHITECTURE §6: refresh token 256 bit không
 * brute force được, nên Redis lỗi không được làm mọi người dùng bị đăng xuất.
 */
export const rateLimitPolicies = {
  loginPerIpEmail: {
    name: 'login-ip-email',
    limit: 10,
    windowMs: 15 * MINUTE_MS,
    key: 'ip-email',
    failMode: 'closed',
  },
  loginPerIp: {
    name: 'login-ip',
    limit: 50,
    windowMs: 15 * MINUTE_MS,
    key: 'ip',
    failMode: 'closed',
  },
  register: { name: 'register', limit: 5, windowMs: HOUR_MS, key: 'ip', failMode: 'closed' },
  refresh: { name: 'refresh', limit: 60, windowMs: 15 * MINUTE_MS, key: 'ip', failMode: 'open' },
  stepUp: { name: 'step-up', limit: 5, windowMs: 15 * MINUTE_MS, key: 'user', failMode: 'closed' },
  authenticatedApi: {
    name: 'api',
    limit: 600,
    windowMs: 15 * MINUTE_MS,
    key: 'user',
    failMode: 'open',
  },
} as const satisfies Record<string, RateLimitPolicy>;

function clientIp(req: Request): string {
  // ipKeyGenerator gom IPv6 theo subnet /56, tránh lách giới hạn bằng cách đổi địa chỉ trong subnet.
  return req.ip ? ipKeyGenerator(req.ip) : 'unknown';
}

function bodyEmail(req: Request): string {
  const body: unknown = req.body;
  if (
    typeof body === 'object' &&
    body !== null &&
    'email' in body &&
    typeof body.email === 'string'
  ) {
    return body.email.trim().toLowerCase();
  }
  return '';
}

const keyGenerators: Record<RateLimitKey, (req: Request) => string> = {
  ip: clientIp,
  'ip-email': (req) => `${clientIp(req)}:${bodyEmail(req)}`,
  // Không có req.auth (đặt nhầm trước requireAuth) → vẫn giới hạn theo IP thay vì bỏ qua.
  user: (req) => (req.auth ? `user:${req.auth.userId}` : `ip:${clientIp(req)}`),
};

/**
 * Bọc RedisStore để lỗi Redis thành `503 SERVICE_UNAVAILABLE` thay vì 500.
 * `init` không ném lỗi: Redis chưa sẵn sàng lúc khởi động thì script Lua được nạp lại ở lần gọi đầu.
 */
class ResilientRedisStore implements Store {
  readonly prefix: string;

  constructor(private readonly store: RedisStore) {
    this.prefix = store.prefix;
  }

  async init(options: Options): Promise<void> {
    try {
      await this.store.init(options);
    } catch (error) {
      logger.debug({ err: error, prefix: this.prefix }, 'rate limit script not loaded yet');
    }
  }

  increment(key: string) {
    return this.guard(() => this.store.increment(key));
  }

  decrement(key: string) {
    return this.guard(() => this.store.decrement(key));
  }

  resetKey(key: string) {
    return this.guard(() => this.store.resetKey(key));
  }

  get(key: string) {
    return this.guard(() => this.store.get(key));
  }

  private async guard<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      throw new AppError(
        ErrorCode.ServiceUnavailable,
        503,
        'Service temporarily unavailable',
        undefined,
        {
          cause: error,
        },
      );
    }
  }
}

/** Middleware rate limit dùng Redis store chung; vượt giới hạn → `429 RATE_LIMITED` + `Retry-After`. */
export function createRateLimiter(policy: RateLimitPolicy): RateLimitRequestHandler {
  const store = new ResilientRedisStore(
    new RedisStore({
      prefix: `rl:${policy.name}:`,
      sendCommand: (...args: string[]) =>
        redis.call(...(args as [string, ...string[]])) as Promise<RedisReply>,
    }),
  );

  return rateLimit({
    windowMs: policy.windowMs,
    limit: policy.limit,
    store,
    keyGenerator: keyGenerators[policy.key],
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // fail-open: express-rate-limit bắt lỗi store, log qua `logger` rồi cho request đi tiếp.
    // fail-closed: lỗi (đã là AppError 503) được ném tiếp tới error handler.
    passOnStoreError: policy.failMode === 'open',
    logger: {
      error: (error, message) => {
        logger.warn({ err: error, limiter: policy.name }, message ?? 'rate limit store error');
      },
      warn: (error, message) => {
        logger.warn({ err: error, limiter: policy.name }, message ?? 'rate limit warning');
      },
    },
    handler: (_req, _res, next) => {
      next(new AppError(ErrorCode.RateLimited, 429, 'Too many requests, please try again later'));
    },
  });
}
