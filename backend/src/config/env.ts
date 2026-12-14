import { z } from 'zod';

// Danh sách biến và giá trị mặc định: docs/DEPLOYMENT.md §2 (phải khớp .env.example).
const secret = z.string().min(32, 'must be at least 32 characters');
const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),

    JWT_ACCESS_SECRET: secret,
    STEP_UP_TOKEN_SECRET: secret,
    LINK_ACCESS_SECRET: secret,
    COOKIE_SIGNING_SECRET: secret,
    VISITOR_HASH_SECRET: secret,

    ACCESS_TOKEN_TTL_MINUTES: positiveInt(15),
    REFRESH_TOKEN_TTL_DAYS: positiveInt(30),
    SESSION_MAX_AGE_DAYS: positiveInt(90),
    REFRESH_REUSE_GRACE_SECONDS: positiveInt(10),

    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    GOOGLE_CALLBACK_URL: z.url().optional(),

    FRONTEND_URL: z.url(),
    SHORT_BASE_URL: z.url(),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    GEOIP_DATABASE_PATH: z.string().min(1).optional(),
    CLICK_RETENTION_DAYS: positiveInt(395),
    BLOCKED_DESTINATION_DOMAINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((domain) => domain.trim().toLowerCase())
          .filter(Boolean),
      ),
    LINK_CREATE_LIMIT_PER_HOUR: positiveInt(60),
    REDIRECT_RATE_LIMIT_PER_MINUTE: positiveInt(3000),
    METRICS_TOKEN: z.string().min(16).optional(),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.STEP_UP_TOKEN_SECRET, {
    path: ['STEP_UP_TOKEN_SECRET'],
    error: 'must differ from JWT_ACCESS_SECRET',
  })
  .refine(
    (env) => {
      const googleVars = [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_CALLBACK_URL];
      return googleVars.every((v) => v === undefined) || googleVars.every((v) => v !== undefined);
    },
    {
      path: ['GOOGLE_CLIENT_ID'],
      error: 'GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_CALLBACK_URL must be set together',
    },
  );

export type Env = z.infer<typeof envSchema>;

/** Parse các biến môi trường; thông báo lỗi chỉ nêu tên biến và lý do, không bao giờ in giá trị. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  // Chuỗi rỗng (khi copy nguyên từ .env.example) được coi là "chưa đặt".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(cleaned);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}

export const env: Env = parseEnv(process.env);
