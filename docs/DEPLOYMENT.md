# Deployment

> Trạng thái: chỉ có môi trường **local dev** (Docker Compose cho Postgres/Redis). Dockerfile production, Nginx, CI/CD chưa được tạo (Phase 10). Chưa có VPS/domain.

## 1. Local development

Yêu cầu: Node ≥ 22.13, npm 10, Docker Desktop.

```bash
docker compose up -d          # postgres :5432, postgres-test :5433, redis :6379
npm install                   # mọi workspace
cp .env.example backend/.env  # rồi điền 5 secret (lệnh sinh có trong file)
npm run db:migrate -w backend
npm run dev -w backend        # API :5000
npm run dev:worker -w backend # analytics worker
```

Frontend: `npm run dev -w frontend` → `:5173`, Vite proxy `/api` sang `:5000`.

## 2. Biến môi trường

Mọi biến được validate bằng Zod khi khởi động; thiếu biến bắt buộc → app dừng với thông báo rõ ràng (không in giá trị). Bảng này phải khớp `.env.example`.

| Biến                             | Bắt buộc           | Mặc định      | Mô tả                                                    |
| -------------------------------- | ------------------ | ------------- | -------------------------------------------------------- |
| `NODE_ENV`                       | ✓                  | `development` | `development` \| `test` \| `production`                  |
| `PORT`                           |                    | `5000`        | Cổng API                                                 |
| `LOG_LEVEL`                      |                    | `info`        | Mức log pino                                             |
| `DATABASE_URL`                   | ✓                  |               | PostgreSQL connection string                             |
| `REDIS_URL`                      | ✓                  |               | Redis connection string                                  |
| `JWT_ACCESS_SECRET`              | ✓                  |               | ≥ 32 ký tự                                               |
| `STEP_UP_TOKEN_SECRET`           | ✓                  |               | ≥ 32 ký tự, khác `JWT_ACCESS_SECRET`                     |
| `LINK_ACCESS_SECRET`             | ✓                  |               | HMAC cookie password gate                                |
| `COOKIE_SIGNING_SECRET`          | ✓                  |               | HMAC cookie `oauth_tx`                                   |
| `VISITOR_HASH_SECRET`            | ✓                  |               | Khóa gốc của visitor hash theo ngày                      |
| `ACCESS_TOKEN_TTL_MINUTES`       |                    | `15`          |                                                          |
| `REFRESH_TOKEN_TTL_DAYS`         |                    | `30`          | Hết hạn khi không hoạt động                              |
| `SESSION_MAX_AGE_DAYS`           |                    | `90`          | Tuổi tối đa tuyệt đối của phiên                          |
| `REFRESH_REUSE_GRACE_SECONDS`    |                    | `10`          |                                                          |
| `GOOGLE_CLIENT_ID`               | ✓ (khi bật Google) |               |                                                          |
| `GOOGLE_CLIENT_SECRET`           | ✓ (khi bật Google) |               |                                                          |
| `GOOGLE_CALLBACK_URL`            | ✓ (khi bật Google) |               | `https://app.<domain>/api/v1/auth/google/callback`       |
| `FRONTEND_URL`                   | ✓                  |               | Origin của app, dùng cho CORS/Origin check               |
| `SHORT_BASE_URL`                 | ✓                  |               | Ví dụ `https://s.example.com`; dùng tạo `shortUrl` và QR |
| `TRUST_PROXY_HOPS`               |                    | `0`           | Số proxy tin cậy (Nginx/Cloudflare)                      |
| `GEOIP_DATABASE_PATH`            |                    |               | File `.mmdb`; trống → vị trí `NULL`                      |
| `CLICK_RETENTION_DAYS`           |                    | `395`         |                                                          |
| `BLOCKED_DESTINATION_DOMAINS`    |                    |               | Danh sách domain, phân cách bằng dấu phẩy                |
| `LINK_CREATE_LIMIT_PER_HOUR`     |                    | `60`          |                                                          |
| `REDIRECT_RATE_LIMIT_PER_MINUTE` |                    | `3000`        |                                                          |
| `METRICS_TOKEN`                  |                    |               | Bắt buộc token cho `/metrics` nếu đặt                    |

Khác Master Prompt ban đầu: bỏ `JWT_REFRESH_SECRET` (refresh token là chuỗi ngẫu nhiên, ADR-004); `ACCESS_TOKEN_EXPIRES_IN`/`REFRESH_TOKEN_EXPIRES_IN` thành biến TTL có đơn vị rõ ràng; `SHORT_DOMAIN`/`API_URL` gộp thành `SHORT_BASE_URL` (API cùng origin với app, ADR-024); bỏ `COOKIE_DOMAIN` (cookie host-only).

## 3. Kiến trúc production (Phase 10)

```
Cloudflare (DNS, TLS, DDoS)
   └── VPS Ubuntu
        ├── nginx        :443  app.<domain>  → frontend static + /api → api:5000
        │                       <short-domain> → api:5000 (chỉ /:slug)
        ├── api          (Node, non-root, N instance)
        ├── worker       (Node, non-root)
        ├── postgres 16  (volume bền) — hoặc PostgreSQL managed (Neon…)
        └── redis 7      (AOF, noeviction, volume bền)
```

- Nginx: `proxy_buffering off` + timeout dài cho `/api/v1/analytics/stream`; chặn `/metrics` từ ngoài; header `X-Forwarded-For` đúng để `TRUST_PROXY_HOPS` hoạt động.
- Cloudflare: SSL "Full (strict)", không cache `/api/*` và short domain.
- Migration: `npm run db:deploy -w backend` chạy như bước riêng trước khi khởi động phiên bản API mới.

## 4. CI/CD (dự kiến)

GitHub Actions:
1. PR: `npm ci` → lint → typecheck → test (service container Postgres + Redis) → build.
2. `main`: build image, push registry, deploy qua SSH (cần người dùng xác nhận môi trường), chạy `deployment verify`.
Secret chỉ trong GitHub Secrets.

## 5. Backup & khôi phục (dự kiến)

- `pg_dump` hằng ngày (nén, mã hóa), giữ 7 bản ngày + 4 bản tuần, lưu ngoài VPS.
- Thử khôi phục định kỳ vào DB tạm; backup chưa từng khôi phục thử không được coi là có backup.
- Redis: AOF bật; mất Redis chỉ mất job chưa xử lý và cache (job có fallback DB).

## 6. Checklist trước deploy

- [ ] Lint, typecheck, test pass trên CI.
- [ ] Không còn bug CRITICAL/HIGH mở trong `PROJECT_STATUS.md`.
- [ ] `project-security-review` không có mục chặn deploy.
- [ ] `.env` production đủ biến theo §2; secret sinh ngẫu nhiên đủ dài, khác nhau.
- [ ] Backup gần nhất đã kiểm tra đọc được.
- [ ] Migration mới đã chạy thử trên bản sao dữ liệu.
- [ ] Healthcheck, restart policy, volume bền.
- [ ] `/metrics` không truy cập được từ Internet.

## 7. Xác minh sau deploy

`/health`, `/health/ready` · HTTPS hợp lệ · đăng nhập (mật khẩu, Google) · tạo link · redirect 302 · click hiện trong analytics ≤ 5s · SSE qua Nginx · log không có lỗi mới.

## 8. Cần người dùng cung cấp

VPS (IP, SSH user), domain app + short domain, tài khoản Cloudflare, Google OAuth Client ID/Secret, nơi lưu backup.

## 9. Nhật ký triển khai

| Ngày | Phiên bản | Môi trường | Kết quả verify | Ghi chú         |
| ---- | --------- | ---------- | -------------- | --------------- |
| —    | —         | —          | —              | Chưa triển khai |
