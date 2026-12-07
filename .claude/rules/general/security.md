# Security (quy tắc xuyên suốt)

Chi tiết threat model và cơ chế: `docs/SECURITY.md`. Quy tắc theo từng lĩnh vực nằm trong rule của lĩnh vực đó (authentication, redirect, link management…).

## Secrets
- Không hardcode secret, client ID/secret, token, mật khẩu. Mọi cấu hình qua biến môi trường, được validate khi khởi động.
- Không đọc, in, commit hoặc sửa file `.env` thật; chỉ sửa `.env.example` (giá trị rỗng hoặc placeholder rõ ràng).
- Không tự sinh secret production. Không in giá trị biến môi trường ra terminal/log.

## Dữ liệu nhạy cảm
- Không log password, token, cookie, header `Authorization`, IP thô. Logger phải có cấu hình redact.
- Không lưu IP thô hay User-Agent thô của visitor vào database.
- Response không bao giờ chứa hash, secret, stack trace, lỗi SQL.

## Kiểm soát truy cập
- Authorization luôn ở backend. Ẩn nút trên frontend không phải là bảo vệ.
- Truy vấn tài nguyên của user luôn lọc theo `user_id` của user hiện tại; không thuộc quyền → 404.

## Input & hệ thống ngoài
- Mọi input từ ngoài được validate trước khi vào business logic.
- Server **không bao giờ** gửi request tới URL đích do người dùng nhập (SSRF). Mọi tính năng cần làm vậy phải có thiết kế riêng được duyệt.
- SQL thuần chỉ dùng tagged template có tham số; cấm `$queryRawUnsafe` và nối chuỗi từ input.
