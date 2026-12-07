---
paths:
  - "backend/**"
  - "frontend/**"
---

# Analytics engine

Định nghĩa metric, phương pháp, retention: `docs/ANALYTICS-SPECIFICATION.md`. Contract API: `docs/API.md` §9.

## Thu thập (backend)
- `eventId` là UUID v7 sinh tại redirect; dùng làm `jobId` BullMQ và PK `click_events` → insert `ON CONFLICT DO NOTHING`.
- IP chỉ tồn tại trong payload job và bộ nhớ worker; chỉ dùng cho GeoIP và visitor hash. Không lưu, không log.
- GeoIP chỉ qua interface `GeoIpProvider`, chỉ chạy trong worker. Lỗi/không có dữ liệu → `NULL`, không ném lỗi làm hỏng job.
- `click_count` tăng theo số row thực sự insert, theo lô, bằng SQL thuần (không đụng `version`/`updated_at`).
- Sau insert thành công: publish Redis `analytics:user:<userId>` cho SSE.

## Truy vấn (backend)
- Luôn lọc `user_id = :me` (cộng `link_id` nếu có); kiểm tra link thuộc user trước khi lọc theo `linkId`.
- Khoảng `[from, to)`; `tz` chỉ dùng để chia bucket; giới hạn khoảng theo `docs/API.md` §9.1.
- `dimension`, `granularity` map qua whitelist thành cột/biểu thức SQL. Không nối chuỗi từ input.
- Top-links và breakdown: một truy vấn `GROUP BY` (+ `JOIN links` khi cần), không truy vấn từng link (N+1).
- Không dùng `click_count` cho số liệu theo khoảng thời gian.

## Hiển thị (frontend)
- Không gọi số unique là "Unique visitors" trơn: dùng **"Daily unique visitors"** / "Tổng lượt khách duy nhất theo ngày" kèm tooltip giải thích phương pháp (tính theo ngày UTC).
- `null` hiển thị "Unknown" (vị trí) hoặc "Direct" (referrer); `"(unknown)"` hiển thị "Unknown".
- Tên quốc gia từ `countryCode` bằng `Intl.DisplayNames`.
- Ghi chú vị trí là ước tính qua GeoIP; không trình bày dữ liệu như nhận dạng người thật.
- `clickCount` trên danh sách link ghi rõ là "tổng từ khi tạo".
