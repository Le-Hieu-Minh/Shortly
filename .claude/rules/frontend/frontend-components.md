---
paths:
  - "frontend/**/*.tsx"
---

# Frontend components

- Mọi màn hình lấy dữ liệu có đủ 4 trạng thái: **loading** (skeleton, không spinner toàn trang), **empty** (giải thích + hành động tiếp theo), **error** (thông báo theo `error.code`, có nút thử lại), **success**.
- Hành động phá hủy (xóa link, thu hồi phiên, xóa tài khoản, gỡ mật khẩu link) có hộp thoại xác nhận nêu rõ hậu quả.
- Form: React Hook Form + Zod resolver. Schema form đặt trong `features/<x>/schemas.ts`; ràng buộc khớp `docs/API.md` (độ dài, định dạng). Lỗi `VALIDATION_ERROR` từ server map về đúng field qua `details[].path`.
- Responsive desktop/tablet/mobile; dùng spacing/màu từ cấu hình Tailwind, không giá trị tùy tiện.
- Accessibility: phần tử tương tác dùng thẻ đúng (`button`, `a`), có label, focus nhìn thấy được, điều hướng được bằng bàn phím; biểu đồ có bảng/số liệu thay thế.
- Giao diện SaaS tối giản, nhất quán; không nhồi nhiều card/màu. Lấy cảm hứng tổ chức từ Bitly nhưng không sao chép thương hiệu/giao diện.
- Hiển thị URL đích: kèm hostname dạng punycode khi khác dạng Unicode (chống giả mạo domain).
- Component chỉ hiển thị và phát sự kiện; logic nghiệp vụ nằm trong hook.
