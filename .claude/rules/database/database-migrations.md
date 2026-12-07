---
paths:
  - "**/*.prisma"
  - "**/migrations/**"
  - "**/prisma.config.ts"
---

# Database migrations

- Tạo migration bằng `npm run db:migrate -w backend -- --name <snake_case_name>` chỉ trên DB local (Docker, port 5432).
- Migration cần SQL viết tay (CHECK, partial index, BRIN không qua Prisma, data migration): dùng `--create-only`, sửa file SQL, rồi mới apply. Mỗi đoạn SQL viết tay có comment `-- manual: <lý do>` để không bị xóa khi sinh lại.
- Đọc toàn bộ SQL được sinh trước khi apply. Dừng lại và hỏi người dùng nếu SQL có `DROP TABLE`, `DROP COLUMN`, đổi kiểu cột, hoặc `NOT NULL` trên bảng đã có dữ liệu.
- **Không bao giờ** chạy `prisma migrate reset`, `prisma db push --force-reset`, hoặc xóa volume Postgres khi chưa được người dùng xác nhận rõ ràng.
- Không sửa migration đã được apply (ở bất kỳ môi trường nào); sửa sai bằng migration mới.
- Thay đổi phá dữ liệu chia thành nhiều bước (thêm cột mới → backfill → chuyển code → xóa cột cũ ở release sau).
- Sau khi tạo migration: apply lên DB test (`postgres-test`, port 5433) và chạy integration test liên quan.
- Production chỉ dùng `npm run db:deploy -w backend` (`prisma migrate deploy`), không dùng `migrate dev`.
