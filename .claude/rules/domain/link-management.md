---
paths:
  - "backend/**"
---

# Link management

Business rules: `docs/PRD.md` §6 (BR-L1 → BR-L17). Bảng `slugs`/`links`: `docs/ERD.md`. Chính sách URL: `docs/SECURITY.md` §7.

Bất biến phải giữ khi viết/sửa code link:
- Tạo link = insert `slugs` rồi insert `links` **trong một transaction**. Slug ngẫu nhiên trùng → sinh lại theo BR-L2; custom slug trùng → `409 SLUG_TAKEN`. Không kiểm tra "slug đã tồn tại chưa" bằng SELECT trước khi insert (race) — dựa vào unique constraint.
- Không bao giờ xóa dòng trong `slugs`. Slug không đổi được sau khi tạo.
- Slug qua `normalizeSlug`; URL đích qua `validateDestinationUrl`; trạng thái qua `computeLinkStatus`. Không viết lại các logic này ở chỗ khác.
- Mọi truy vấn link của user: `WHERE id = :id AND user_id = :me AND deleted_at IS NULL`. Không thuộc quyền hoặc đã xóa → 404.
- Xóa link là soft delete (`deleted_at`).
- Mọi UPDATE thuộc tính link tăng `version`; đổi/xóa mật khẩu tăng thêm `password_version`. Sau commit, **ghi đè** cache link (không chỉ xóa). Tăng `click_count` **không** tăng `version`.
- Mật khẩu link hash Argon2id, 8–128 ký tự; không bao giờ trả về hay log.
- `expiresAt` lưu UTC, phải ở tương lai và ≤ 5 năm khi đặt.
- Thao tác set/remove password ghi audit log.
