---
paths:
  - "backend/**"
  - "frontend/**"
---

# QR code

Tham số, header, giới hạn: `docs/API.md` §8 (`GET /links/:id/qr.png`).

- QR chỉ mã hóa **short URL** (`shortUrl` của link), không bao giờ chứa URL đích — đổi URL đích không làm QR cũ sai.
- Sinh PNG theo yêu cầu bằng package `qrcode`; không lưu file, không tạo bảng QR.
- Endpoint QR áp dụng kiểm tra quyền sở hữu như mọi endpoint `/links/:id`.
- Slug không đổi nên QR không đổi: dùng `ETag` + cache private, không cần cơ chế invalidate.
- Frontend fetch QR dạng blob (thẻ `<img>` không gửi được `Authorization`).
- Test: giải mã PNG sinh ra phải ra đúng short URL.
