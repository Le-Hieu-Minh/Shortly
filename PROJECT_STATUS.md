# Project Status

_Cập nhật: 2026-12-02_

## Current Phase
Phase 3 — Project Foundation

## Completed
- [x] Phase 0 — Audit: `d:\Short_Link` rỗng, chưa có git → dự án mới. Công cụ: Node 22.13, npm 10.9, Docker 29 + Compose v5.
- [x] Phase 1 — PRD (`docs/PRD.md`)
- [x] Phase 2 — System design: `docs/ARCHITECTURE.md`, `ERD.md`, `ANALYTICS-SPECIFICATION.md`, `SECURITY.md`, `API.md`, `DECISIONS.md`, `ROADMAP.md`

- [x] Review kiến trúc lần 1 (2026-12-03) — đã áp dụng vào docs: chống pre-account hijacking, cache có version (Lua set-if-newer, TTL 60s), daily unique visitors đổi tên, `Link.clickCount`, fallback ingest không GeoIP, bảng Redis failure modes, rate limit redirect 3000/phút, ân hạn refresh 10s, vai trò ADMIN + blocklist domain, metrics prom-client, API cùng origin với app. Xem ADR-010 → ADR-026.

- [x] Review ERD (2026-12-03) — đã áp dụng: bảng `slugs` (CRITICAL), FK ghép `click_events`, quy ước snake_case + `timestamptz`/`uuid`, `click_count int` tăng theo lô, CHECK constraints, `audit_logs` actor/target, UUID v7, `visitor_hash bytea(16)`, bỏ `country`/`sessions.ip_hash`, BRIN, xóa tài khoản bất đồng bộ. Tạo `docs/erd.dbml`. Xem ADR-027 → ADR-036.

- [x] Review API (2026-12-03) — đã áp dụng: step-up cho user Google (`sessions.authenticated_at`, `REAUTH_REQUIRED`, `intent=reauth`), `PUT /users/me/password`, HEAD không ghi click, gộp PATCH link, bỏ `/links/:id/analytics`, `/analytics/breakdown`, quy ước thời gian `[from, to)`, cursor cho events, `requestId`, `REFRESH_RACE` 409, `.strict()` + IDOR rules, quy tắc phụ thuộc module, danh sách transaction. Viết lại `docs/API.md` kèm ví dụ. Xem ADR-037 → ADR-046.

- [x] Tái cấu trúc hệ thống hướng dẫn Claude Code (2026-12-03): `CLAUDE.md` thành file điều phối (108 dòng); 18 rule trong `.claude/rules/` (3 luôn tải, 15 theo paths); 8 skill trong `.claude/skills/`; tạo `docs/TESTING.md`, `docs/DEPLOYMENT.md`; bảng rate limit chỉ còn ở `SECURITY.md` §8. Kiểm tra bằng script: frontmatter hợp lệ, tham chiếu tồn tại, không trùng dòng, không có secret. **Chưa kiểm chứng** việc Claude Code nạp rules/skills trong phiên mới.

## In Progress
- [ ] Phase 3 — Foundation _(tạm dừng theo yêu cầu: chưa viết code cho đến khi người dùng xác nhận)_
  - [x] Root npm workspace, `.gitignore`, `.prettierrc`
  - [x] `docker-compose.yml` (postgres :5432, postgres-test :5433, redis :6379) — containers đã chạy
  - [x] Cài dependencies backend (Express 5, Prisma 7.10.1 + adapter-pg, Zod 4, BullMQ, ioredis, argon2, jose, openid-client, pino, helmet, rate limit, ua-parser-js@1, isbot, maxmind, qrcode, zod-to-openapi, Vitest, TS 6.0)
  - [ ] Prisma config + schema + migration đầu tiên
  - [ ] Backend skeleton: env validation, logger, AppError + error handler, validate middleware, Redis, BullMQ, `/health`, Swagger, graceful shutdown
  - [ ] ESLint, tsconfig, Vitest config
  - [ ] Frontend skeleton (Vite React TS, Tailwind, Router, TanStack Query, Axios)
  - [ ] `.env.example`, README
  - [ ] Chạy lint / typecheck / build / test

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
- `npm audit`: 3 lỗ hổng mức high (ReDoS trong package `effect`), đến từ CLI `prisma` thông qua `@prisma/config`. Package này chỉ dùng lúc phát triển và không có trong runtime. Chưa áp dụng `audit fix --force` vì lệnh đó hạ Prisma xuống 6.x (thay đổi breaking). Sẽ theo dõi bản vá của Prisma.
- Root `prettier` chưa cài xong: `postinstall` (`prisma generate`) lỗi vì chưa có schema. Cài lại sau khi tạo schema.
- npm tag `latest` của `prisma` đang trỏ vào 8.0.0-rc → phải pin bản 7.10.1.
- Paths của rule domain/backend đang ở mức `backend/**` vì `backend/src` chưa tồn tại → thu hẹp theo module sau Phase 3.

## Technical Decisions
Xem `docs/DECISIONS.md`.

## Cần người dùng cung cấp
- Google OAuth Client ID/Secret (Phase 4, test thật).
- File GeoIP `.mmdb` (tùy chọn, Phase 6).
- VPS, domain, Cloudflare (Phase 10).

## Next Actions
- Chờ người dùng xác nhận để bắt đầu code Phase 3, bắt đầu từ `prisma.config.ts` + `schema.prisma` theo `docs/ERD.md` (bản sau review), migration đầu tiên kèm CHECK constraints viết tay.
