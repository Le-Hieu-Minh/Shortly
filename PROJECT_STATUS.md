# Project Status

_Cập nhật: 2026-12-14_

## Current Phase
Phase 4 — Authentication (nhánh `feature/phase-4-auth`; mỗi công việc một nhánh con + PR, review xong mới làm việc tiếp theo)

## Completed
- [x] Phase 0 — Audit: `d:\Short_Link` rỗng, chưa có git → dự án mới. Công cụ: Node 22.13, npm 10.9, Docker 29 + Compose v5.
- [x] Phase 1 — PRD (`docs/PRD.md`)
- [x] Phase 2 — System design: `docs/ARCHITECTURE.md`, `ERD.md`, `ANALYTICS-SPECIFICATION.md`, `SECURITY.md`, `API.md`, `DECISIONS.md`, `ROADMAP.md`

- [x] Review kiến trúc lần 1 (2026-12-03) — đã áp dụng vào docs: chống pre-account hijacking, cache có version (Lua set-if-newer, TTL 60s), daily unique visitors đổi tên, `Link.clickCount`, fallback ingest không GeoIP, bảng Redis failure modes, rate limit redirect 3000/phút, ân hạn refresh 10s, vai trò ADMIN + blocklist domain, metrics prom-client, API cùng origin với app. Xem ADR-010 → ADR-026.

- [x] Review ERD (2026-12-03) — đã áp dụng: bảng `slugs` (CRITICAL), FK ghép `click_events`, quy ước snake_case + `timestamptz`/`uuid`, `click_count int` tăng theo lô, CHECK constraints, `audit_logs` actor/target, UUID v7, `visitor_hash bytea(16)`, bỏ `country`/`sessions.ip_hash`, BRIN, xóa tài khoản bất đồng bộ. Tạo `docs/erd.dbml`. Xem ADR-027 → ADR-036.

- [x] Review API (2026-12-03) — đã áp dụng: step-up cho user Google (`sessions.authenticated_at`, `REAUTH_REQUIRED`, `intent=reauth`), `PUT /users/me/password`, HEAD không ghi click, gộp PATCH link, bỏ `/links/:id/analytics`, `/analytics/breakdown`, quy ước thời gian `[from, to)`, cursor cho events, `requestId`, `REFRESH_RACE` 409, `.strict()` + IDOR rules, quy tắc phụ thuộc module, danh sách transaction. Viết lại `docs/API.md` kèm ví dụ. Xem ADR-037 → ADR-046.

- [x] Tái cấu trúc hệ thống hướng dẫn Claude Code (2026-12-03): `CLAUDE.md` thành file điều phối (108 dòng); 18 rule trong `.claude/rules/` (3 luôn tải, 15 theo paths); 8 skill trong `.claude/skills/`; tạo `docs/TESTING.md`, `docs/DEPLOYMENT.md`; bảng rate limit chỉ còn ở `SECURITY.md` §8. Kiểm tra bằng script: frontmatter hợp lệ, tham chiếu tồn tại, không trùng dòng, không có secret. **Chưa kiểm chứng** việc Claude Code nạp rules/skills trong phiên mới.

- [x] Phase 3 — Foundation (đóng 2026-12-14). Lint/typecheck/build/test pass.
  - [x] Root npm workspace, `.gitignore`, `.prettierrc`, Prettier cài ở root
  - [x] `docker-compose.yml` (postgres :5432, postgres-test :5433, redis :6379)
  - [x] Dependencies backend (+ `prom-client`, `uuid`, `eslint-plugin-import-x` theo dependency log)
  - [x] Prisma: `backend/prisma.config.ts`, `backend/prisma/schema.prisma` (8 bảng, 6 enum theo ERD), migration `20261207153628_init` kèm 11 CHECK viết tay (đủ danh sách trong ERD) (`-- manual:`). Đã apply lên DB dev (5432) và DB test (5433); đã thử insert vi phạm `slugs_format_chk`, `users_email_lowercase_chk` → bị chặn.
  - [x] Backend skeleton: `config/env.ts` (Zod, khớp DEPLOYMENT §2), logger pino có redact, `AppError` + bảng mã lỗi, error handler, `validate` middleware, pino-http + request id, helmet, body 100kb, Prisma client (adapter-pg), Redis, BullMQ queue + worker (chưa có handler), `/health`, `/health/ready`, `/metrics`, Swagger `/api/docs` (+ `/api/docs.json`), graceful shutdown
  - [x] ESLint (strictTypeChecked + `import-x/no-cycle` + cấm `process.env` ngoài `config/env`, cấm `$queryRawUnsafe`), tsconfig, Vitest config
  - [x] Frontend skeleton: Vite 8 + React 19 + TS, Tailwind 4, React Router (data router), TanStack Query, Axios instance; trang Home + 404
  - [x] `.env.example`, `README.md`
  - [x] Lệnh đã chạy (2026-12-07, ở gốc): `npm run lint` pass · `npm run typecheck` pass · `npm run build` pass · `npm test` pass (backend 22/22, frontend 1/1). Smoke test `node dist/server.js` + `dist/worker.js`: `/health` 200 ok, `/health/ready` 200, `/api/docs/` 200, path lạ 404 đúng format, `/metrics` có histogram; `tsx src/server.ts` chạy được; thiếu/sai secret → dừng, chỉ in tên biến.
  - [x] `/database-review` migration init (2026-12-14): không có CRITICAL/HIGH. Để lại:
    - MEDIUM: chính sách xóa + index dọn dẹp `refresh_tokens` (xóa khi `expires_at < now()`) → chốt ở Phase 4 trước khi code refresh.
    - MEDIUM: cursor `/analytics/events` theo `(occurred_at, id)` → Phase 6, cập nhật ADR-043.
    - MEDIUM: BRIN `click_events.occurred_at` kém dần khi retention bắt đầu xóa → theo dõi ở Phase 9, cân nhắc partition.
    - LOW (chờ người dùng duyệt): 4 chỉnh sửa nội dung ERD (retention refresh token, điều kiện partition, câu `ON UPDATE`, email bị giữ khi chờ purge); thêm quy tắc `NOT VALID` + `VALIDATE` vào rule database-migrations.
  - [x] `/project-code-review` khung dự án (2026-12-14): không có CRITICAL/HIGH; người dùng chọn commit nguyên trạng. Để lại:
    - MEDIUM: `/health` trả `status: "ok"` kèm 503 khi DB down nhưng Redis up (`health.routes.ts:20`) → sửa thành `unavailable` + test + API.md §3, trước Phase 10.
    - LOW: env chỉ kiểm tra 2/5 secret khác nhau; error handler chưa xử lý `res.headersSent` (cần trước SSE Phase 6); pool `pg` chưa có `connectionTimeoutMillis`; gỡ dependency `cors` không dùng; thiếu test nhánh `METRICS_TOKEN`; `/metrics` chưa bị loại khỏi log request.
    - Integration test không chạy lại trong lần review này (Docker tắt); lần chạy gần nhất 2026-12-07 pass 22/22.

## In Progress
- [ ] Phase 4 — Công việc 1: hạ tầng xác thực dùng chung (nhánh `feature/auth-infra`). Code + test xong, **chờ người dùng review PR**.
  - [x] `requireAuth` (JWT HS256 `sub`/`sid`; `UNAUTHENTICATED` / `TOKEN_EXPIRED` / `SESSION_REVOKED`; denylist Redis, Redis lỗi → kiểm tra DB) + `getAuth(req)`
  - [x] `requireStepUp(scope)` (`X-Step-Up-Token`, JWT 5 phút, `jti` one-time `SET NX`, Redis lỗi → 503)
  - [x] `requireCsrfHeaders` (`Origin` = `FRONTEND_URL` + `X-Requested-With`)
  - [x] `createRateLimiter` + bảng `rateLimitPolicies` của Phase 4 (Redis store, fail-open/fail-closed, 429 + `Retry-After`)
  - [x] `uuidParam` + `validate` trả 404 khi params sai
  - [x] Opaque token 32 byte + SHA-256; `parseUserAgent` (browser/OS/device chuẩn hóa)
  - [x] Argon2id (`common/security/password.ts`) bằng `@node-rs/argon2` (thay `argon2` bị crash trên Windows, ADR-050)
  - [x] Test: 100 test pass (unit + integration với PostgreSQL/Redis thật); lint, typecheck, build pass
- [ ] Phase 4 — Công việc 2–5: mật khẩu & phiên (register/login/refresh/logout) → sessions + step-up → users → Google OAuth

## Pending
- [ ] Phase 4 — Authentication
- [ ] Phase 5 — Links & Redirect
- [ ] Phase 6 — Analytics
- [ ] Phase 7 — QR Code
- [ ] Phase 8 — Frontend
- [ ] Phase 9 — Testing & Optimization
- [ ] Phase 10 — Deployment
- [ ] Phase 11 — Final Review

## Known Issues
- Graceful shutdown chưa kiểm chứng: trên Windows, Git Bash không gửi được SIGINT/SIGTERM tới Node (tiến trình smoke test phải dừng bằng `Stop-Process`). Kiểm tra lại trên Linux/container ở Phase 10.
- `jsdom` pin `^29` vì bản 31 yêu cầu Node ≥ 22.22, máy dev đang là Node 22.13.1 (ADR-048).
- npm 10 lỗi `Cannot read properties of null (reading 'location')` khi `npm install -w <workspace> <pkg>`. Cách vòng: sửa `package.json` của workspace rồi chạy `npm install` ở gốc.
- Docker Desktop cài ở `%LOCALAPPDATA%ProgramsDockerDesktop`; `docker` không có trong PATH của Git Bash (thêm `.../DockerDesktop/resources/bin` khi cần).
- `npm audit`: 3 lỗ hổng mức high (ReDoS trong package `effect`), đến từ CLI `prisma` thông qua `@prisma/config`. Package này chỉ dùng lúc phát triển và không có trong runtime. Chưa áp dụng `audit fix --force` vì lệnh đó hạ Prisma xuống 6.x (thay đổi breaking). Sẽ theo dõi bản vá của Prisma.
- npm tag `latest` của `prisma` đang trỏ vào 8.0.0-rc → phải pin bản 7.10.1.
- DB test (5433) chạy trên `tmpfs`: mỗi lần container khởi động lại phải chạy lại `db:deploy` cho DB test (README).
- Paths của rule domain/backend đang ở mức `backend/**` vì `backend/src` chưa tồn tại → thu hẹp theo module sau Phase 3.

## Technical Decisions
Xem `docs/DECISIONS.md`.

## Cần người dùng cung cấp
- Google OAuth Client ID/Secret (Phase 4, test thật).
- File GeoIP `.mmdb` (tùy chọn, Phase 6).
- VPS, domain, Cloudflare (Phase 10).

## Next Actions
1. Người dùng: `cp .env.example backend/.env` và điền 5 secret để chạy `npm run dev -w backend` (Claude không tạo `.env` thật).
2. Bắt đầu Phase 4 — Authentication: chốt chính sách retention `refresh_tokens` trước khi code refresh.
3. Khi tạo `backend/src/modules/auth`, thu hẹp `paths` của rule domain/backend theo `backend/src/modules/<module>`.
4. Xử lý dần các phát hiện còn để lại của hai lần review (mục Phase 3 ở trên).
