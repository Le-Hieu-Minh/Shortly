---
paths:
  - "**/*.prisma"
  - "**/prisma.config.ts"
---

# Database schema

Nguồn sự thật: `docs/ERD.md` (bảng chi tiết, constraint, index, quyết định). `docs/erd.dbml` là bản vẽ phải luôn khớp.

## Quy ước Prisma ↔ PostgreSQL
- Model PascalCase số ít, field camelCase; bảng/cột DB snake_case qua `@@map("links")` / `@map("user_id")`.
- Mọi id: `String @id @db.Uuid`. Mọi thời gian: `DateTime @db.Timestamptz(6)`. Không để Prisma tự chọn `timestamp(3)`/`text`.
- `click_events.id` không có default: UUID v7 do ứng dụng sinh tại redirect. Bảng khác: `@default(uuid())`.
- Enum Prisma cho tập giá trị ổn định (đã liệt kê trong ERD). Tập giá trị sẽ mở rộng (browser, os) dùng `varchar` + chuẩn hóa ở ứng dụng.
- Bộ đếm dùng `Int`, không `BigInt` (JSON không serialize được `bigint`).
- Giá trị không xác định là `NULL`, không dùng giá trị giả.

## Khi thay đổi schema
- Đối chiếu ERD trước. Thay đổi bảng/cột/index/constraint → cập nhật `docs/ERD.md` **và** `docs/erd.dbml` trong cùng thay đổi; quyết định có trade-off → ADR.
- Không thêm cột không có nơi đọc/ghi. Dữ liệu lặp lại (denormalization) phải ghi rõ cơ chế giữ nhất quán trong ERD.
- Index mới phải nêu truy vấn được phục vụ và chi phí ghi. Không thêm index cho cột chỉ dùng trong `GROUP BY` sau khi đã lọc theo index khác.
- Ràng buộc Prisma không khai báo được (CHECK, partial index) thêm bằng SQL trong migration — xem rule `database-migrations`.
- Prisma Client chỉ được dùng trong repository và `infrastructure/database`.
