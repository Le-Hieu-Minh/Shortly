---
paths:
  - "backend/**"
---

# Redirect service

Đây là hot path (mục tiêu p95 < 100ms server-side). Luồng chi tiết: `docs/ARCHITECTURE.md` §4; hành vi khi Redis lỗi: §6.

- Chỉ làm: chuẩn hóa slug → tra cache Redis → (miss) một truy vấn DB theo slug → kiểm tra trạng thái → gate nếu có mật khẩu → enqueue click (không `await` kết quả xử lý) → trả response. Không thêm truy vấn hay lời gọi mạng khác vào đường đi này.
- Kiểm tra `deleted`/`blocked`/chủ bị khóa/`isActive`/`expiresAt` **mỗi request**, kể cả khi dữ liệu lấy từ cache.
- Mapping status: hợp lệ `302`; không tồn tại/tắt/xóa `404`; hết hạn `410`; bị khóa `451`. Không dùng 301/308.
- Header redirect: `Cache-Control: private, no-store`.
- `HEAD` trả cùng status và `Location` nhưng **không** enqueue click.
- Không chuyển tiếp query string của visitor sang URL đích; chỉ đọc `utm_*` cho analytics.
- Ghi cache khi miss bằng Lua set-if-newer theo `version` (TTL 60s; "not found" 30s). Không cache password hash.
- Enqueue thất bại → fallback ghi DB sau khi đã trả response (`ingest_path = FALLBACK`), log + metric. Redirect không bao giờ thất bại vì analytics.
- Trang password gate và trang 451: HTML render server-side, escape mọi output, CSP chặt (`docs/SECURITY.md` §6). Chỉ ghi click khi redirect thực sự xảy ra sau khi qua gate.
- Mỗi kết quả redirect tăng metric `redirect_total{result=...}`.
