---
paths:
  - "backend/**"
---

# Backend architecture

Kiến trúc chi tiết: `docs/ARCHITECTURE.md` §1–2. Rule này chỉ quy định cách viết code backend.

## Phân lớp trong mỗi module
`<module>.routes.ts` → `<module>.controller.ts` → `<module>.service.ts` → `<module>.repository.ts` (+ `<module>.schemas.ts` cho Zod).

| Lớp | Được làm | Không được làm |
|---|---|---|
| routes | Khai báo path, middleware (auth, validate, rate limit, step-up) | Logic nghiệp vụ |
| controller | Đọc dữ liệu đã validate từ `req`, gọi service, map DTO, trả response | Gọi Prisma, if/else nghiệp vụ |
| service | Business rule, transaction, gọi repository/service khác, cache sau commit | Đọc `req`/`res` |
| repository | Prisma / `$queryRaw`, chuyển lỗi Prisma thành `AppError` | Business rule |

## Phụ thuộc giữa module
- Tuân thủ sơ đồ một chiều trong `docs/ARCHITECTURE.md` §2. Không import ngược chiều, không import repository của module khác.
- Cần logic của module khác → gọi service công khai của module đó. Không copy logic sang.

## Quy ước kỹ thuật
- Express 5: handler `async` trả lỗi bằng `throw`; không dùng wrapper `asyncHandler`.
- Cấu hình chỉ đọc qua `config/env` (đã validate bằng Zod). Không dùng `process.env` rải rác.
- Logger dùng instance chung (pino); log có ngữ cảnh (`requestId`, `userId`, id tài nguyên), không log payload nhạy cảm.
- Transaction cho mọi nghiệp vụ nhiều bảng (bảng trong `docs/ARCHITECTURE.md` §2 "Transaction bắt buộc"). Cập nhật Redis/queue **sau** commit.
- API và worker dùng chung code nhưng là 2 entrypoint (`server.ts`, `worker.ts`). Code chỉ chạy trong worker (GeoIP) không được import vào đường đi của API.
- Không dùng DI container, `BaseRepository` hay generic service chung.
