---
name: deployment
description: Chuẩn bị, kiểm tra hoặc thực hiện triển khai Short Link lên môi trường production (Docker, Nginx, HTTPS, migration, CI/CD, backup) theo docs/DEPLOYMENT.md, và xác minh ứng dụng thật sự hoạt động sau deploy. Chỉ chạy khi người dùng gọi trực tiếp.
argument-hint: "[prepare | checklist | deploy | verify | rollback]"
disable-model-invocation: true
---

# Deployment

## Đầu vào
- `$ARGUMENTS`: chế độ — `prepare` (tạo/kiểm tra Dockerfile, compose prod, Nginx, CI), `checklist` (kiểm tra sẵn sàng, không đụng server), `deploy`, `verify`, `rollback`.
- `docs/DEPLOYMENT.md`; thông tin VPS, domain, DNS, OAuth credentials **do người dùng cung cấp**. Thiếu → dừng và liệt kê những gì cần, không giả định.

## Quy trình
1. **Điều kiện tiên quyết** (mọi chế độ): `PROJECT_STATUS.md` không còn bug CRITICAL/HIGH mở; lint/typecheck/test pass; `project-security-review` gần nhất không có mục chặn deploy; `.env.example` đủ biến.
2. `prepare`: tạo/kiểm tra artefact theo rule `deployment`. Không chứa secret. Build image local và chạy thử bằng compose prod với biến môi trường giả **chỉ dùng local**.
3. `checklist`: đi qua checklist trong `docs/DEPLOYMENT.md` §Checklist, ghi Đạt/Chưa đạt từng mục.
4. `deploy` (cần người dùng xác nhận trước mỗi thao tác trên server):
   1. Backup database và xác nhận file backup đọc được.
   2. Pull/build image phiên bản mới.
   3. `prisma migrate deploy` như bước riêng; dừng nếu lỗi.
   4. Khởi động API, worker; đợi healthcheck.
5. `verify`: `/health`, `/health/ready`, HTTPS hợp lệ, đăng nhập, tạo link, redirect 302, click xuất hiện trong analytics ≤ 5s, SSE qua Nginx, `/metrics` không truy cập được từ ngoài, log không có lỗi mới.
6. `rollback`: quay lại image trước; migration đã apply không tự revert — đánh giá cùng người dùng (khôi phục backup chỉ khi được xác nhận).

## Tiêu chí hoàn thành
Chỉ tuyên bố "deploy thành công" khi mọi bước `verify` đạt, với URL và kết quả kiểm tra cụ thể.

## Báo cáo (tiếng Việt)
1. Chế độ đã chạy, phiên bản/commit.
2. Từng bước: lệnh, kết quả.
3. Kết quả verify (bảng mục | kết quả | bằng chứng).
4. Vấn đề còn tồn tại, thông tin cần người dùng cung cấp.
5. Cập nhật `PROJECT_STATUS.md` và `docs/DEPLOYMENT.md` (nhật ký triển khai).
