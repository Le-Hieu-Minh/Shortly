---
name: project-code-review
description: Review code thay đổi của dự án Short Link theo rules và docs của dự án (kiến trúc lớp, contract API, ERD, bất biến nghiệp vụ link/redirect/analytics/auth, test). Dùng trước khi commit hoặc khi người dùng yêu cầu review theo chuẩn dự án. Chỉ báo cáo, không sửa code. Khác skill built-in code-review ở chỗ đối chiếu với đặc tả riêng của dự án.
argument-hint: "[phạm vi: diff (mặc định) | <đường dẫn> | <commit range>]"
---

# Project code review

## Đầu vào
- `$ARGUMENTS`: mặc định là thay đổi chưa commit (`git diff` + file untracked). Có thể là đường dẫn hoặc `main..HEAD`.
- **Không sửa file**. Đề xuất sửa nằm trong báo cáo; chỉ sửa khi người dùng xác nhận.

## Quy trình
1. Xác định file thay đổi; đọc toàn bộ file (không chỉ hunk) để hiểu ngữ cảnh.
2. Xác định rule áp dụng theo đường dẫn file (`.claude/rules/`) và doc liên quan.
3. Kiểm tra theo thứ tự ưu tiên:
   1. **Đúng nghiệp vụ**: business rule và acceptance criteria trong `docs/PRD.md`; bất biến trong rule domain.
   2. **Phân quyền & bảo mật**: lọc `user_id`, IDOR, validation `.strict()`, secret, log nhạy cảm.
   3. **Toàn vẹn dữ liệu**: transaction, cập nhật cache sau commit, idempotency.
   4. **Contract**: response/status/mã lỗi khớp `docs/API.md`; schema khớp `docs/ERD.md`.
   5. **Kiến trúc**: đúng lớp, đúng chiều phụ thuộc, không lặp logic dùng chung.
   6. **Test**: có test cho đường chính, đường lỗi, IDOR; test không bị nới lỏng.
   7. **Chất lượng**: `any`, catch rỗng, code thừa, đặt tên.
4. Xác minh từng phát hiện bằng cách đọc lại code (đường đi dữ liệu cụ thể). Bỏ phát hiện không chứng minh được.
5. Nếu được phép chạy: `npm run lint`, `npm run typecheck`, `npm test` cho workspace liên quan.

## Tiêu chí hoàn thành
Mọi file thay đổi đã được đọc; mỗi phát hiện có vị trí `file:line`, kịch bản lỗi cụ thể và đề xuất.

## Báo cáo (tiếng Việt)
| Mức | File:line | Vấn đề | Kịch bản lỗi | Đề xuất |
|---|---|---|---|---|

Mức: **CRITICAL** (mất dữ liệu, lộ quyền truy cập, sai nghiệp vụ nghiêm trọng) · **HIGH** (phải sửa trước khi merge) · **MEDIUM** · **LOW**.
Kết thúc bằng: kết luận có nên merge không, docs nào cần cập nhật theo thay đổi này.
