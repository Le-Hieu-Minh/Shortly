# Architecture

## 1. Tổng quan hệ thống

Modular Monolith: một codebase backend, chạy thành **2 process** từ cùng mã nguồn:

- **API** (`src/server.ts`): REST `/api/v1/*`, redirect `/:slug`, SSE, Swagger.
- **Worker** (`src/worker.ts`): tiêu thụ hàng đợi BullMQ — enrich & lưu click event, job dọn dữ liệu.

```mermaid
flowchart LR
  B[Browser / Visitor] -->|HTTPS| N[Nginx / Cloudflare]
  N -->|app domain| FE[Frontend SPA - static]
  N -->|/api/*| API
  N -->|short domain /:slug| API
  API --> PG[(PostgreSQL)]
  API --> R[(Redis: cache, rate limit, queue, pub/sub)]
  R --> W[Analytics Worker]
  W --> PG
  W -->|publish click.processed| R
  R -->|subscribe| API -->|SSE| FE
```

API và worker đều stateless (trạng thái trong Postgres/Redis) → scale ngang được độc lập.

## 2. Trách nhiệm các module backend

| Module      | Trách nhiệm                                                                |
| ----------- | -------------------------------------------------------------------------- |
| `auth`      | Register/login/logout/refresh, Google OIDC, access/refresh token.          |
| `users`     | Hồ sơ, đổi mật khẩu, xóa tài khoản.                                        |
| `sessions`  | Liệt kê/thu hồi phiên.                                                     |
| `security`  | Step-up authentication.                                                    |
| `links`     | CRUD link, slug, URL validation, password, expiration, cache invalidation. |
| `redirect`  | Resolve slug, password gate, phát click event.                             |
| `analytics` | Truy vấn tổng hợp, SSE stream, xử lý event (dùng bởi worker).              |
| `qrcodes`   | Sinh PNG QR từ short URL.                                                  |
| `admin`     | Khóa/mở link, khóa/mở user (chỉ role ADMIN).                               |

Lớp trong module: `routes` (khai báo + middleware) → `controller` (HTTP ↔ service) → `service` (nghiệp vụ) → `repository` (Prisma).

### Quy tắc phụ thuộc giữa module (một chiều, không vòng)

```
common, infrastructure            (không import module nghiệp vụ nào)
  ↑
sessions                          (tạo/thu hồi phiên, denylist Redis)
  ↑
users                             (hồ sơ, mật khẩu — gọi sessions để thu hồi phiên)
  ↑
auth, security                    (đăng nhập, OAuth, step-up — gọi users, sessions)

links                             (CRUD, slug, URL validation, link-cache, computeLinkStatus)
  ↑
redirect, analytics, qrcodes      (đọc link qua links service / link-cache)

admin                             (gọi links, users, sessions — không module nào import admin)
```

- Module chỉ import **service** công khai của module khác (`links.service.ts`, `link-cache.ts`), không import repository của module khác.
- Không dùng DI container hay `BaseRepository` chung: 8 module, import trực tiếp là đủ.
- Cấu trúc thư mục kiểm tra bằng ESLint rule `import-x/no-cycle`.

### Logic dùng chung (một nơi duy nhất)

| Logic                                                                                                    | Vị trí                             | Dùng bởi                                                                               |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------- |
| `computeLinkStatus(link, now)` — ưu tiên `blocked` > `expired` > `disabled` > `active`                   | `links/link-status.ts` (hàm thuần) | API links, redirect, filter `status` (điều kiện SQL tương ứng sinh từ cùng định nghĩa) |
| `validateDestinationUrl(url)`                                                                            | `links/url-policy.ts`              | Tạo và sửa link                                                                        |
| `normalizeSlug(raw)`                                                                                     | `links/slug.ts`                    | Tạo link, redirect                                                                     |
| Schema dùng chung (`uuidParam`, `pagination`, `cursorPagination`, `analyticsRange`, `email`, `password`) | `common/validation/`               | Mọi module                                                                             |

### Transaction bắt buộc

| Nghiệp vụ                            | Bước trong cùng transaction                                                                     | Sau commit                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | --------------------------------- |
| Tạo link                             | insert `slugs` → insert `links`                                                                 | ghi cache                         |
| Sửa / tắt / xóa link, đặt mật khẩu   | update `links` (tăng `version`)                                                                 | ghi đè cache                      |
| Xoay refresh token                   | CAS `used_at` → insert token mới → update `last_used_at`                                        | —                                 |
| Đổi mật khẩu                         | update `users` → thu hồi các phiên khác                                                         | denylist Redis                    |
| Google claim tài khoản chưa xác minh | gắn `oauth_accounts` → xóa `password_hash`, đặt `email_verified_at` → thu hồi mọi phiên → audit | denylist Redis                    |
| Đánh dấu xóa tài khoản               | đặt `deleted_at` → thu hồi mọi phiên → audit                                                    | xóa cache link, enqueue job purge |
| Ghi lô click (worker)                | insert `click_events` → tăng `click_count`                                                      | publish SSE                       |

Cache Redis và queue **chỉ** được cập nhật sau khi transaction commit.

### Xử lý lỗi Prisma
Repository chuyển lỗi Prisma thành `AppError` (P2002 unique → 409 theo ngữ cảnh, P2025 không tìm thấy → 404, P2003 FK → 409/400). Controller không bao giờ thấy lỗi Prisma.

`common/`: errors (`AppError`), middleware (`requireAuth`, `requireStepUp`, `validate`, error handler, rate limit, CSRF origin check), security (access/step-up token, Argon2id, opaque token + SHA-256, denylist phiên), validation (schema dùng chung).
`infrastructure/`: database (Prisma client), redis, queue (BullMQ), geoip, user-agent, logger.

## 3. Request flow (API có xác thực)

1. Nginx → Express: `helmet`, CORS (chỉ `FRONTEND_URL`, credentials), JSON body limit 100kb, request-id, pino-http.
2. Rate limiter (Redis store) theo nhóm route.
3. `requireAuth`: verify JWT access token → kiểm tra session chưa bị thu hồi (Redis denylist) → `req.auth = { userId, sessionId }`.
4. `validate(schema)` cho body/query/params.
5. Controller → Service → Repository. Lỗi ném `AppError` → error handler chuẩn hóa response.

## 4. Redirect flow

```mermaid
sequenceDiagram
  participant V as Visitor
  participant A as API /:slug
  participant C as Redis cache
  participant D as PostgreSQL
  participant Q as BullMQ
  V->>A: GET /abc1234
  A->>C: GET link:slug:abc1234
  alt cache miss
    A->>D: SELECT link by slug
    A->>C: Lua set-if-newer (TTL 60s; cache cả "not found" 30s)
  end
  A->>A: kiểm tra deleted / blocked / owner suspended / isActive / expiresAt (mỗi request)
  alt có password và chưa có access cookie hợp lệ
    A-->>V: 200 HTML password gate
  else hợp lệ
    A->>Q: add click job (jobId = eventId) — không await
    A-->>V: 302 Location: destination, Cache-Control: private, no-store
  end
```

- Slug được chuẩn hóa trước khi tra (`normalizeSlug`: lowercase, bỏ `/` cuối).
- `HEAD /:slug` đi cùng luồng nhưng **không** enqueue click.
- Query string của visitor không được chuyển tiếp sang URL đích; `utm_*` chỉ lấy cho analytics.
- Dữ liệu cache chỉ gồm: `id, userId, version, destinationUrl, isActive, expiresAt, blocked, ownerSuspended, hasPassword, passwordVersion`. Không cache password hash.
- **Chống ghi lại dữ liệu cũ (cache-aside race)**: mọi UPDATE link tăng `Link.version`. Sau khi commit DB, service ghi đè cache bằng bản mới (không chỉ xóa). Khi redirect cache-miss đọc DB rồi ghi cache, Lua script chỉ ghi nếu `version` mới ≥ `version` đang có trong cache. Vì vậy một request đọc DB cũ không thể đè lên trạng thái vừa tắt/xóa.
- Khóa user (suspend) đổi cờ trên nhiều link → xóa cache theo danh sách slug của user + TTL 60s làm lớp bảo vệ thứ hai.
- Nếu Redis lỗi: fallback đọc DB trực tiếp; redirect vẫn hoạt động.

## 5. Analytics pipeline

1. Redirect trích metadata thô: `eventId (UUID v7), linkId, userId, occurredAt, ip, userAgent, referer, query (utm_*)`.
2. `queue.add('click', payload, { jobId: eventId, attempts: 5, backoff: exponential })`.
   Nếu add thất bại → `setImmediate` ghi thẳng `ClickEvent` với **enrich nhẹ** (UA parse, bot, visitor HMAC, referrer, UTM; `country_code`/`city` = NULL; `ingest_path = FALLBACK`), tăng metric `click_ingest_fallback_total`. API **không nạp file GeoIP** (tiết kiệm ~100MB RAM mỗi instance). Nếu cả DB cũng lỗi → log error `click_ingest_lost` kèm eventId/linkId (không chứa IP) + metric `click_ingest_lost_total`.
3. Worker: enrich đầy đủ (GeoIP, UA parse, bot detect, visitor HMAC, referrer domain) → gom theo lô (tối đa 100 event hoặc 500 ms) → transaction: `INSERT ... ON CONFLICT (id) DO NOTHING RETURNING link_id`; với mỗi link có n row thực sự được insert → `UPDATE links SET click_count = click_count + n` (SQL thuần, không đụng `version`/`updated_at`) → publish `analytics:user:<userId>` lên Redis. Gom lô tránh tranh chấp khóa dòng khi một link viral.
4. API instance nào đang giữ kết nối SSE của user đó sẽ đẩy event `click` → frontend invalidate query liên quan.
5. Job thất bại hết retry → nằm ở failed set của BullMQ (giữ 7 ngày) để điều tra và retry thủ công.

Payload trong queue chứa IP thô trong thời gian ngắn (tới khi worker xử lý; job hoàn thành bị xóa ngay — `removeOnComplete: true`).

## 6. Redis failure modes

Redis gánh nhiều vai trò; hành vi khi Redis không khả dụng được định nghĩa rõ cho từng vai trò:

| Vai trò                                      | Khi Redis lỗi                                 | Lý do                                |
| -------------------------------------------- | --------------------------------------------- | ------------------------------------ |
| Cache link (redirect)                        | Đọc DB trực tiếp                              | Redirect là chức năng cốt lõi.       |
| Queue click event                            | Fallback ghi DB (enrich nhẹ)                  | Không mất dữ liệu âm thầm.           |
| Rate limit redirect                          | Fail-open                                     | Không chặn visitor thật.             |
| Rate limit login / register / gate / step-up | Fail-closed (503)                             | Không mở cửa cho brute force.        |
| Rate limit API chung                         | Fail-open + log                               | Đã có xác thực.                      |
| Denylist session bị thu hồi                  | Fail-closed về DB (`Session.revokedAt`)       | Không bỏ qua thu hồi.                |
| Step-up `jti` one-time                       | Fail-closed (503)                             | Không cho replay.                    |
| Password gate lockout                        | Fail-closed (503)                             | Không cho brute force mật khẩu link. |
| Pub/Sub SSE                                  | Không có realtime; frontend tự chuyển polling | Chỉ ảnh hưởng trải nghiệm.           |

Health check `/health` báo `redis: down` → trạng thái `degraded` (HTTP 200 nếu DB ok, để load balancer không rút toàn bộ instance), `/health/ready` trả 503.

## 7. Observability

- Log: pino JSON, có `requestId`, redact secret.
- Metrics: `prom-client`, endpoint `/metrics` chỉ mở trong mạng nội bộ (Nginx chặn từ ngoài hoặc yêu cầu `METRICS_TOKEN`).
  - `http_request_duration_seconds` (label route, method, status) — gồm redirect.
  - `redirect_total{result=redirected|gate|not_found|expired|disabled|blocked}`
  - `redirect_cache_total{result=hit|miss|error}`
  - `click_ingest_total{path=queue|fallback|lost}`
  - `analytics_job_total{result=completed|failed}`, `analytics_queue_waiting` (gauge)
- Lỗi worker: BullMQ failed set + log error.

## 8. Topology domain (production)

| Domain           | Phục vụ                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `app.<domain>`   | Frontend static (Nginx) + `/api/*` proxy sang API → **cùng origin**, không cần CORS, cookie refresh là first-party `SameSite=Strict`. |
| `<short-domain>` | Chỉ `/:slug`, `/:slug/verify-password`; mọi path khác 404.                                                                            |

Dev: frontend Vite `:5173` proxy `/api` sang `:5000` (cùng origin như production); short link dùng `http://localhost:5000/<slug>`.

## 9. Authentication

- Access token: JWT HS256, 15 phút, claims `sub` (userId), `sid` (sessionId). Gửi qua `Authorization: Bearer`.
- Refresh token: opaque 256-bit, cookie HttpOnly path `/api/v1/auth`, DB lưu SHA-256. Rotation + reuse detection (xem `SECURITY.md`).
- Thu hồi session: set `revokedAt` trong DB + ghi `revoked-session:<sid>` vào Redis TTL 15 phút để access token còn hạn cũng bị chặn ngay.

## 10. Frontend

SPA React, tách theo `features/*` (api hooks + components + pages). Access token trong memory (Zustand store); khi reload trang gọi `/auth/refresh` (cookie) để lấy access token mới. Axios interceptor tự refresh khi 401 (single-flight).

## 11. Hạ tầng

- Dev: Docker Compose (postgres, postgres-test, redis); API/worker/frontend chạy bằng `npm run dev`.
- Production (Phase 10): Docker images cho API/worker, frontend build static phục vụ bởi Nginx, Nginx reverse proxy + HTTPS (Cloudflare), GitHub Actions CI, backup Postgres định kỳ.
