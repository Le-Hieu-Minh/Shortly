# Short Link & Analytics Platform

Nền tảng rút gọn URL: quản lý short link, redirect nhanh, analytics gần realtime, QR code, Google OAuth.
Đặc tả: [`docs/`](docs/) · Tiến độ: [`PROJECT_STATUS.md`](PROJECT_STATUS.md).

## Yêu cầu

Node ≥ 22.13, npm 10, Docker Desktop.

## Chạy local

```bash
docker compose up -d                  # postgres :5432, postgres-test :5433, redis :6379
npm install                           # mọi workspace (postinstall chạy prisma generate)
cp .env.example backend/.env          # rồi điền 5 secret (lệnh sinh secret có trong file)
npm run db:migrate -w backend         # áp migration lên DB dev
npm run dev -w backend                # API http://localhost:5000 (Swagger: /api/docs)
npm run dev:worker -w backend         # analytics worker
npm run dev -w frontend               # app http://localhost:5173 (proxy /api → :5000)
```

## Kiểm tra

```bash
npm run lint
npm run typecheck
npm run build
npm test                              # test backend cần docker compose (postgres-test, redis)
```

Trước khi chạy test backend lần đầu, áp migration lên DB test:

```bash
DATABASE_URL=postgresql://shortlink:shortlink_test@localhost:5433/shortlink_test npm run db:deploy -w backend
```

## Cấu trúc

| Thư mục     | Nội dung                                                              |
| ----------- | --------------------------------------------------------------------- |
| `backend/`  | Express 5 + Prisma 7: API (`src/server.ts`) và worker (`src/worker.ts`) |
| `frontend/` | React + Vite + Tailwind + TanStack Query                              |
| `docs/`     | PRD, kiến trúc, ERD, API, bảo mật, testing, deployment, ADR           |
