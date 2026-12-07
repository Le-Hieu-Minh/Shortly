---
paths:
  - "**/Dockerfile*"
  - "docker-compose*.yml"
  - "**/docker-compose*.yml"
  - "**/nginx/**"
  - ".github/**"
  - "**/.env.example"
---

# Deployment & infrastructure

Hướng dẫn triển khai, biến môi trường, backup: `docs/DEPLOYMENT.md`.

- Không đưa secret vào Dockerfile, compose, workflow, image layer hay log CI. Secret production chỉ ở biến môi trường của server / GitHub Secrets.
- `.env.example` liệt kê **mọi** biến mà code đọc, giá trị rỗng hoặc placeholder; thêm biến mới → cập nhật `.env.example` và bảng biến trong `docs/DEPLOYMENT.md`.
- Image production: multi-stage build, chạy user non-root, chỉ copy artefact cần thiết, có `HEALTHCHECK`.
- Compose production: `restart: unless-stopped`, volume bền cho Postgres/Redis, Redis `maxmemory-policy noeviction` (BullMQ yêu cầu).
- Migration production chạy `prisma migrate deploy` như một bước riêng trước khi khởi động API mới; không chạy `migrate dev`/`reset`.
- Nginx: `proxy_buffering off` cho `/api/v1/analytics/stream`, chặn `/metrics` từ ngoài, `trust proxy` khớp số hop thực tế.
- Không tự thực hiện hành động có thể mất dữ liệu production (xóa volume, drop DB, ghi đè backup). Mọi thao tác trên server thật cần người dùng xác nhận.
- Không tuyên bố deploy thành công khi chưa kiểm tra: URL công khai, `/health` và `/health/ready`, đăng nhập, tạo link, redirect, analytics hiển thị click.
- Domain, DNS, OAuth credentials, VPS, billing: viết hướng dẫn và chờ người dùng cung cấp; không giả định giá trị.
