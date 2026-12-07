---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "**/*.spec.ts"
  - "**/tests/**"
  - "**/vitest.config.*"
---

# Testing

Chiến lược, lệnh chạy, ma trận test bắt buộc: `docs/TESTING.md`.

- Công cụ: Vitest (+ supertest cho API, Testing Library cho frontend).
- Unit test: hàm thuần (slug, URL policy, `computeLinkStatus`, bot/UA/referrer parsing, bucket thời gian). Không cần DB.
- Integration test: chạy với **PostgreSQL và Redis thật** (`postgres-test` port 5433, Redis DB index 1). Không mock repository, Prisma hay business logic. Chỉ được giả lập ranh giới ngoài hệ thống (Google OIDC, GeoIP file, đồng hồ).
- Mỗi test tự tạo dữ liệu của mình (factory) và không phụ thuộc thứ tự chạy; dọn dữ liệu bằng truncate giữa các file test.
- Thời gian trong test cố định bằng fake timers hoặc truyền `now` vào hàm; không dựa vào `Date.now()` thật cho logic hết hạn.
- Mỗi endpoint có `:id` hoặc `linkId` phải có test IDOR (user B → 404).
- Test cả đường lỗi: validation, 401/403/404/409/429, Redis lỗi ở endpoint fail-closed.
- **Không** sửa, skip hay nới lỏng assertion để test pass khi code sai. Test sai thật sự → sửa và giải thích lý do trong báo cáo.
- Không dùng dữ liệu production thật trong test.
- Tên test mô tả hành vi: `it('returns 404 when the link belongs to another user')`.
