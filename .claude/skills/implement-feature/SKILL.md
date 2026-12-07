---
name: implement-feature
description: Triển khai một feature hoặc task của Short Link theo đúng quy trình dự án — đọc docs, kiểm tra code hiện có, lập kế hoạch, code theo lớp, viết test, chạy lint/typecheck/test, cập nhật docs và PROJECT_STATUS.md, rồi báo cáo kèm giải thích nghiệp vụ. Dùng khi người dùng yêu cầu xây dựng hoặc mở rộng chức năng.
argument-hint: "<tên feature hoặc task, ví dụ: link CRUD, password gate, analytics breakdown>"
---

# Implement feature

## Đầu vào
- `$ARGUMENTS`: feature/task cần làm. Nếu trống → hỏi người dùng hoặc lấy mục đầu tiên trong "In Progress" của `PROJECT_STATUS.md`.
- Phase của feature phải đã đến lượt theo `docs/ROADMAP.md` (các phase phụ thuộc đã xong). Nếu chưa → báo người dùng trước khi làm.

## Quy trình
1. **Hiểu nghiệp vụ**: đọc phần liên quan trong `docs/PRD.md` (BR-*, AC-*), `docs/API.md`, `docs/ERD.md`, và doc chuyên đề (`SECURITY.md`, `ANALYTICS-SPECIFICATION.md`…). Ghi lại các business rule và acceptance criteria áp dụng.
2. **Kiểm tra code hiện có**: tìm module, hàm dùng chung, schema Zod, test liên quan. Tái sử dụng thay vì viết lại.
3. **Lập kế hoạch ngắn** (trình bày cho người dùng nếu thay đổi lớn hoặc đụng schema/contract):
   - File sẽ tạo/sửa theo lớp (schema → repository → service → controller → routes → frontend).
   - Thay đổi DB (migration?) và contract API (sửa `docs/API.md`?).
   - Danh sách test sẽ viết.
4. **Triển khai** theo các rule đang được tải (backend/frontend/database/domain). Thay đổi schema → migration theo rule `database-migrations`.
5. **Viết test**: unit cho logic thuần, integration cho API (gồm đường lỗi và IDOR), theo `docs/TESTING.md`.
6. **Kiểm tra**: `npm run lint`, `npm run typecheck`, `npm test` cho workspace bị ảnh hưởng. Sửa mọi lỗi do mình gây ra. Không sửa test để che bug.
7. **Cập nhật tài liệu**: doc bị ảnh hưởng, ADR nếu có quyết định mới, `PROJECT_STATUS.md` (chỉ đánh dấu DONE khi đạt Definition of Done trong `docs/TESTING.md`).

## Tiêu chí hoàn thành
Definition of Done trong `docs/TESTING.md`: business logic, validation, authorization, error handling, DB đúng, API đã kiểm tra, unit + integration pass, frontend tích hợp (nếu có) với đủ loading/empty/error, docs cập nhật.
Nếu chưa đạt → feature ở trạng thái "In Progress" kèm lý do.

## Báo cáo (tiếng Việt)
1. Feature giải quyết vấn đề gì?
2. Business flow.
3. Module, bảng DB, endpoint liên quan.
4. Logic xử lý quan trọng.
5. Các trường hợp lỗi đã xử lý.
6. Security considerations.
7. File đã tạo/sửa.
8. Lệnh đã chạy và kết quả (nguyên văn phần lỗi nếu có).
9. Trade-off của giải pháp.
10. Phần còn thiếu và bước tiếp theo.
