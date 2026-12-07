---
name: testing
description: Viết, chạy và đánh giá test cho một module hoặc toàn bộ Short Link theo ma trận test trong docs/TESTING.md — unit, integration với PostgreSQL/Redis thật, test IDOR và đường lỗi — rồi ghi kết quả thật vào TESTING.md và PROJECT_STATUS.md. Dùng khi cần bổ sung test, kiểm tra coverage, hoặc chạy bộ test trước khi đánh dấu feature DONE.
argument-hint: "[module: auth | users | sessions | links | redirect | analytics | qrcodes | admin | all] [run-only]"
---

# Testing

## Đầu vào
- `$ARGUMENTS`: module (mặc định `all`); thêm `run-only` để chỉ chạy, không viết test mới.
- Docker đang chạy `postgres-test` (5433) và `redis` (`docker compose up -d`).
- Ma trận test bắt buộc: `docs/TESTING.md`.

## Quy trình
1. Kiểm tra môi trường: `docker compose ps`; DB test đã migrate (`DATABASE_URL` trỏ port 5433).
2. Đọc ma trận test của module trong `docs/TESTING.md` và test hiện có; lập danh sách case còn thiếu (ưu tiên P0).
3. (Trừ `run-only`) Viết test thiếu theo rule `testing`: unit cho logic thuần, integration qua supertest cho API, gồm đường lỗi và IDOR.
4. Chạy: `npm run test -w backend` (và `-w frontend` nếu có). Chạy riêng file đang sửa khi debug.
5. Test fail:
   - Do code sai → báo cáo bug (không sửa code nghiệp vụ nếu người dùng chỉ yêu cầu test; hỏi trước).
   - Do test sai → sửa test và giải thích vì sao test sai.
   - **Không** skip/nới assertion để pass.
6. Chạy coverage nếu được yêu cầu (`vitest run --coverage`) — coverage là chỉ báo, không phải mục tiêu.
7. Cập nhật cột "Trạng thái" trong ma trận `docs/TESTING.md` và mục test trong `PROJECT_STATUS.md` bằng kết quả thật.

## Tiêu chí hoàn thành
Mọi case P0 của module có test và pass, hoặc được liệt kê rõ là còn thiếu/đang fail kèm lý do.

## Báo cáo (tiếng Việt)
1. Lệnh đã chạy và kết quả (số pass/fail/skip; nguyên văn lỗi của test fail).
2. Test mới đã viết (file, case).
3. Bug phát hiện (file:line, kịch bản, mức độ).
4. Case còn thiếu theo ma trận.
5. Hạn chế đã biết (phần chưa test được và lý do).
