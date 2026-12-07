---
name: database-review
description: Review thiết kế database của Short Link — docs/ERD.md, erd.dbml, Prisma schema và migrations — về entity, quan hệ, chuẩn hóa, kiểu dữ liệu, constraint, index, hiệu năng analytics, privacy/retention và tương thích Prisma/PostgreSQL. Dùng trước khi tạo hoặc thay đổi migration, hoặc khi người dùng yêu cầu review ERD. Chỉ báo cáo, không sửa schema.
argument-hint: "[phạm vi: all | <tên bảng> | <file migration>]"
---

# Database review

## Đầu vào
- `$ARGUMENTS`: phạm vi (mặc định toàn bộ).
- Nguồn: `docs/ERD.md`, `docs/erd.dbml`, `backend/prisma/schema.prisma` và `backend/prisma/migrations/` nếu đã tồn tại, cùng `docs/PRD.md`, `docs/ANALYTICS-SPECIFICATION.md`, `docs/API.md` để đối chiếu nghiệp vụ.
- **Không sửa schema, không tạo/chạy migration.**

## Quy trình
1. Ghi rõ phần nào tồn tại để review (ERD, Prisma, migration, dữ liệu thật) và phần nào chưa thể xác minh.
2. Đối chiếu ba nguồn ERD ↔ DBML ↔ Prisma/migration: lệch nhau là phát hiện.
3. Từng entity: trách nhiệm, field thừa/thiếu, kiểu PostgreSQL, nullable, default, timestamp, nguy cơ trùng lặp.
4. Quan hệ: cardinality, vị trí FK, ON DELETE, bản ghi mồ côi, vòng phụ thuộc.
5. Chuẩn hóa: 1NF–3NF; mọi denormalization phải có cơ chế nhất quán được ghi trong ERD.
6. Index: phục vụ truy vấn nào (redirect theo slug, danh sách link, analytics theo link/user + thời gian, retention); chi phí ghi; index thừa.
7. Toàn vẹn & bảo mật: UNIQUE/CHECK, sở hữu dữ liệu, dữ liệu nhạy cảm, retention.
8. Migration (nếu có): SQL phá dữ liệu, CHECK viết tay có comment `-- manual:`, khả năng chạy trên bảng lớn (khóa bảng).
9. Prisma: `@db.Uuid`, `@db.Timestamptz(6)`, `@map`, enum, composite FK, BRIN, `BigInt`.

## Tiêu chí hoàn thành
Mỗi phát hiện có lý do nghiệp vụ hoặc kỹ thuật; không đề xuất bảng/cột/index không có nhu cầu; ghi rõ giả định và điểm cần xác nhận.

## Báo cáo (tiếng Việt)
A. Tóm tắt · B. Review từng entity (bảng: Entity | Vấn đề | Mức | Lý do | Đề xuất) · C. Quan hệ · D. Chuẩn hóa · E. Hiệu năng · F. Bảo mật & toàn vẹn · G. ERD đề xuất (kèm DBML nếu có thay đổi) · H. Kế hoạch theo mức CRITICAL/HIGH/MEDIUM/LOW · Kết luận: đã đủ để làm tiếp chưa, việc bắt buộc, việc để sau.
Chờ người dùng xác nhận trước khi cập nhật ERD hoặc schema.
