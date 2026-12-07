---
paths:
  - "backend/**"
---

# Error handling

- Lỗi nghiệp vụ: `throw new AppError(code, httpStatus, message, details?)`. `code` phải nằm trong bảng mã lỗi của `docs/API.md` §1; mã mới → thêm vào bảng trước.
- Một error middleware duy nhất chuyển mọi lỗi thành `{ error: { code, message, details?, requestId } }`:
  - `ZodError` → `400 VALIDATION_ERROR`, `details: [{ path, code, message }]`.
  - `AppError` → giữ nguyên code/status.
  - Lỗi khác → log mức `error` kèm stack, trả `500 INTERNAL_ERROR` với message chung.
- Production không trả stack trace, lỗi Prisma/SQL, tên bảng/cột.
- Lỗi Prisma được chuyển đổi **trong repository** (P2002 → 409 theo ngữ cảnh, P2025 → 404, P2003 → 409/400). Controller và service không thấy mã lỗi Prisma.
- Không phân biệt "không tồn tại" và "không thuộc quyền": đều là `404 NOT_FOUND`.
- Endpoint fail-closed khi Redis lỗi trả `503 SERVICE_UNAVAILABLE` (danh sách endpoint: `docs/ARCHITECTURE.md` §6).
- Worker: lỗi job ném ra để BullMQ retry; lỗi không thể retry (dữ liệu sai) log `error` và đánh dấu thất bại, không retry vô hạn. Không bao giờ bỏ qua lỗi ingest mà không log + metric.
- Mức log: `warn` cho lỗi do client (4xx bất thường, rate limit), `error` cho lỗi hệ thống. Không log 404 thông thường ở mức warn.
