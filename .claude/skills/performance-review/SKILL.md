---
name: performance-review
description: Đánh giá hiệu năng Short Link — độ trễ redirect, hiệu quả cache Redis, truy vấn analytics (EXPLAIN ANALYZE), N+1, throughput queue/worker, payload API — và đề xuất tối ưu có số liệu. Dùng ở Phase 9, khi API chậm, hoặc trước khi quyết định thêm bảng rollup/partition. Không tối ưu khi chưa đo.
argument-hint: "[phạm vi: redirect | analytics | worker | <endpoint>]"
---

# Performance review

## Đầu vào
- `$ARGUMENTS`: phạm vi (mặc định toàn bộ đường nóng: redirect, ghi click, dashboard).
- Môi trường local với Docker (Postgres, Redis) và dữ liệu thử nghiệm được sinh bằng script seed **đánh dấu là dữ liệu test**, không phải dữ liệu thật.
- Mục tiêu tham chiếu: redirect p95 < 100ms server-side; click hiển thị ≤ 5s; API analytics p95 < 500ms (ngưỡng thêm rollup — `docs/ERD.md` "Lộ trình mở rộng").

## Quy trình
1. **Đo trước, sửa sau.** Ghi rõ cấu hình máy, khối lượng dữ liệu (số link, số click), số instance.
2. Redirect: đọc code đường nóng (đúng rule `redirect-service`?), đo bằng k6 (cache hit, cache miss, link có password, slug không tồn tại); xem metric `http_request_duration_seconds`, `redirect_cache_total`.
3. Truy vấn analytics: lấy SQL thật (log Prisma hoặc `$queryRaw`), chạy `EXPLAIN (ANALYZE, BUFFERS)` với dữ liệu 1M / 10M click; xác nhận dùng index `(user_id, occurred_at)` / `(link_id, occurred_at)`, không seq scan toàn bảng.
4. N+1: bật log query, gọi danh sách link, top-links, breakdown — đếm số query mỗi request.
5. Worker: throughput (event/giây), độ trễ từ redirect đến khi có trong DB, kích thước batch, tranh chấp khóa khi một link nhận nhiều click.
6. Payload: kích thước response danh sách/analytics; giới hạn `limit`/`pageSize` có được áp dụng.
7. Connection pool: số kết nối Postgres theo số instance.

## Tiêu chí hoàn thành
Mọi kết luận có số đo (trước/sau nếu đã thử tối ưu). Đề xuất phân loại: cần ngay (MVP) / khi tăng người dùng / chỉ ở quy mô lớn.

## Báo cáo (tiếng Việt)
1. Môi trường & dữ liệu đo.
2. Bảng kết quả: kịch bản | p50 | p95 | p99 | throughput | đạt mục tiêu?
3. Truy vấn chậm kèm `EXPLAIN` rút gọn và nguyên nhân.
4. Đề xuất tối ưu (mỗi đề xuất: lợi ích ước tính, chi phí, rủi ro) — không tối ưu khi không có số liệu chứng minh.
5. Cập nhật đề xuất cho `docs/TESTING.md` (mục performance) và ADR nếu quyết định thêm rollup/partition.
