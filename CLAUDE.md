# CLAUDE.md — Short Link & Analytics Platform

File điều phối cho Claude Code. Đặc tả chi tiết nằm trong `docs/`; quy tắc làm việc nằm trong `.claude/rules/`; quy trình có thể gọi nằm trong `.claude/skills/`.

## Sản phẩm

Nền tảng SaaS rút gọn URL: tạo/quản lý short link (custom slug, hạn dùng, mật khẩu), redirect nhanh, analytics đa chiều gần realtime (quốc gia, thành phố, browser, OS, device, referrer, UTM; tách human/bot), QR code, Google OAuth và quản lý phiên. Tham chiếu mô hình Bitly, kiến trúc và giao diện riêng. Chi tiết: `docs/PRD.md`.

## Stack (đã chốt — đổi phải có ADR)

| Lớp      | Công nghệ                                                                                                                                           |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend  | Node 22, Express 5, TypeScript 6 (strict), Prisma 7 + `@prisma/adapter-pg`, Zod 4, BullMQ + ioredis, Argon2, jose, openid-client, pino, prom-client |
| Frontend | React, Vite, TypeScript, Tailwind CSS, React Router (declarative), TanStack Query, Axios, React Hook Form, Recharts, Zustand (chỉ auth)             |
| Data     | PostgreSQL 16, Redis 7                                                                                                                              |
| Test     | Vitest, supertest, Testing Library, k6                                                                                                              |
| Infra    | Docker Compose (dev), Docker + Nginx + Cloudflare trên Ubuntu VPS, GitHub Actions                                                                   |

Kiến trúc: Modular Monolith, 2 process (API + analytics worker). Xem `docs/ARCHITECTURE.md`.

## Cấu trúc repository

Hiện có (kiểm tra 2026-12-07):
```
.claude/rules/      quy tắc (general/ luôn tải; backend/, frontend/, database/, domain/, quality/ tải theo paths)
.claude/skills/     8 skill (xem bảng dưới)
docs/               đặc tả sản phẩm & hệ thống
backend/            prisma/ (schema + migrations), src/ (config, common, infrastructure, modules/health, docs, app/server/worker), tests/
frontend/           Vite React TS: src/ (app, features/home, lib), tests/
docker-compose.yml  postgres :5432, postgres-test :5433, redis :6379
.env.example        mẫu biến môi trường (copy sang backend/.env)
PROJECT_STATUS.md   tiến độ thật
```
Cấu trúc dự kiến của `backend/src` và `frontend/src`: `docs/ARCHITECTURE.md` §2 và `.claude/rules/frontend/frontend-architecture.md`. Không tạo file theo cấu trúc dự kiến khi task không yêu cầu.

## Lệnh

| Lệnh (chạy ở gốc)                                          | Trạng thái                                     |
| ---------------------------------------------------------- | ---------------------------------------------- |
| `docker compose up -d`                                     | Dùng được                                      |
| `npm install`                                              | Dùng được                                      |
| `npm run db:migrate -w backend`                            | Dùng được (cần `backend/.env`)                  |
| `npm run dev -w backend` / `npm run dev:worker -w backend` | Dùng được (cần `backend/.env`)                  |
| `npm run lint` / `npm run typecheck` / `npm run build`     | Dùng được                                      |
| `npm test`                                                 | Dùng được (test backend cần docker compose)    |
| `npm run dev -w frontend`                                  | Dùng được (:5173, proxy `/api` → :5000)        |

Cập nhật bảng này khi script thật sự chạy được.

## Tài liệu (nguồn sự thật)

| Doc                               | Nội dung                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| `docs/PRD.md`                     | Vai trò, business rules (BR-*), acceptance criteria (AC-*)                             |
| `docs/ARCHITECTURE.md`            | Module, phụ thuộc, redirect flow, analytics pipeline, Redis failure modes, transaction |
| `docs/ERD.md`, `docs/erd.dbml`    | Schema, constraint, index, retention                                                   |
| `docs/API.md`                     | Contract API, mã lỗi, rate limit                                                       |
| `docs/ANALYTICS-SPECIFICATION.md` | Định nghĩa metric, bot, unique visitor, GeoIP                                          |
| `docs/SECURITY.md`                | Threat model, auth, step-up, gate, rủi ro được chấp nhận                               |
| `docs/TESTING.md`                 | Chiến lược, ma trận test, Definition of Done                                           |
| `docs/DEPLOYMENT.md`              | Biến môi trường, hạ tầng, CI/CD, backup, checklist                                     |
| `docs/DECISIONS.md`               | ADR + dependency log                                                                   |
| `docs/ROADMAP.md`                 | Phase 0–11, sau MVP                                                                    |

## Rules

- **Luôn tải** (`.claude/rules/general/`): `project-principles`, `code-quality`, `security`.
- **Tải theo paths** khi làm việc với file khớp:
  - `backend/**` → `backend-architecture`, `api-design`, `error-handling`, `link-management`, `redirect-service`; cùng `frontend/**` → `analytics-engine`, `qr-code`, `authentication`.
  - `frontend/**` → `frontend-architecture`, `data-fetching`; `frontend/**/*.tsx` → `frontend-components`.
  - `**/*.prisma`, `**/migrations/**`, `**/prisma.config.ts` → `database-schema`, `database-migrations`.
  - Test files (`**/*.test.ts`, `**/tests/**`…) → `testing`. Docker/Nginx/CI/`.env.example` → `deployment`.
- Rule chỉ nói **cách làm**; con số và đặc tả lấy từ docs. Thấy rule mâu thuẫn docs → báo người dùng.

## Skills (gọi bằng `/tên`)

| Skill                                | Khi nào dùng                                                 |
| ------------------------------------ | ------------------------------------------------------------ |
| `/project-audit [phạm vi]`           | Đầu phiên, hoặc khi nghi docs/code/status lệch nhau. Chỉ đọc |
| `/implement-feature <feature>`       | Xây dựng một feature/task theo đúng quy trình và DoD         |
| `/project-code-review [diff\|path]`  | Review thay đổi theo rules + docs dự án. Chỉ báo cáo         |
| `/database-review [phạm vi]`         | Trước khi đổi schema/migration. Chỉ báo cáo                  |
| `/project-security-review [phạm vi]` | Sau thay đổi auth/link/redirect, trước deploy. Chỉ báo cáo   |
| `/performance-review [phạm vi]`      | Phase 9 hoặc khi chậm; đo trước khi tối ưu                   |
| `/testing [module] [run-only]`       | Viết/chạy test theo ma trận `docs/TESTING.md`                |
| `/deployment <mode>`                 | Chỉ người dùng gọi; chuẩn bị/deploy/verify production        |

`project-code-review` và `project-security-review` có tiền tố `project-` để không trùng skill built-in `/code-review`, `/security-review` (review chung, không biết đặc tả dự án).

## Bắt đầu phiên mới

1. Đọc `PROJECT_STATUS.md` (phase hiện tại, In Progress, Known Issues, Next Actions).
2. `git status` — có thay đổi dở dang không.
3. Đọc doc liên quan tới việc sắp làm. Nghi ngờ trạng thái → `/project-audit`.
4. Tiếp tục từ việc chưa hoàn thành; không làm lại việc đã DONE nếu không có lý do.

## Cập nhật PROJECT_STATUS.md

Cập nhật khi kết thúc mỗi phiên hoặc mỗi nhóm việc:
- Phase hiện tại; Completed / In Progress / Pending (chỉ chuyển sang Completed khi đạt Definition of Done trong `docs/TESTING.md`).
- File đã tạo/sửa quan trọng; lệnh đã chạy và **kết quả thật** (gồm lỗi).
- Known Issues, thông tin cần người dùng cung cấp, Next Actions cụ thể.
Không ghi chi tiết kỹ thuật trùng với docs — chỉ tham chiếu.

## Giới hạn hành động

- Không commit/push khi người dùng chưa yêu cầu.
- Không `prisma migrate reset`, xóa volume, hay thao tác phá dữ liệu khi chưa được xác nhận.
- Quy tắc về secret và `.env`: rule `general/security`.
