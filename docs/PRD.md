# PRD — Short Link & Analytics Platform

## 1. Tầm nhìn

Nền tảng SaaS cho phép rút gọn URL, quản lý tập trung liên kết, phân tích lượt truy cập đa chiều gần thời gian thực, tạo QR code và bảo vệ liên kết. Tham chiếu mô hình sản phẩm của Bitly, kiến trúc và giao diện riêng.

## 2. Người dùng mục tiêu

Cá nhân, content creator, digital/affiliate marketer, người bán hàng online, doanh nghiệp nhỏ, developer. Không giới hạn ngành.

## 3. Vai trò & quyền

| Vai trò           | Quyền                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Visitor (ẩn danh) | Truy cập short link, nhập password gate.                                                                               |
| User              | Quản lý tài khoản, phiên đăng nhập, link, QR và analytics **của chính mình**.                                          |
| Admin (vận hành)  | Mọi quyền của User + khóa/mở link và user vi phạm. Không xem được analytics chi tiết của người khác. Chỉ gán bằng CLI. |

MVP không có Team/Workspace. Mọi tài nguyên đều gắn `userId`, mọi truy vấn đều lọc theo người dùng hiện tại (chống IDOR).

## 4. MVP scope

**Trong MVP:** module 1–5 của master prompt (auth + Google OAuth, link management, redirect, analytics, QR, password gate, expiration, step-up, session management).

**Ngoài MVP (roadmap):** team/workspace, custom domain, API key cho developer, bulk import, link-in-bio, kiểm tra URL độc hại qua dịch vụ ngoài (Google Safe Browsing), billing, khôi phục mật khẩu qua email (cần dịch vụ email).

## 5. User flows chính

1. **Đăng ký/đăng nhập** bằng email+mật khẩu hoặc Google → vào Dashboard.
2. **Tạo link**: nhập URL đích (+ tùy chọn slug, tiêu đề, ngày hết hạn, mật khẩu) → nhận short URL + QR → copy/tải PNG.
3. **Visitor click** `https://<short-domain>/<slug>` → (password gate nếu có) → 302 đến URL đích; click được ghi nhận bất đồng bộ.
4. **Xem analytics**: overview toàn tài khoản hoặc từng link, lọc theo khoảng thời gian, nhóm theo giờ/ngày/tuần/tháng; cập nhật gần realtime.
5. **Quản lý bảo mật**: xem phiên đăng nhập, đăng xuất từng thiết bị/tất cả, đổi mật khẩu (yêu cầu step-up), liên kết Google.

## 6. Business rules

### Link
- BR-L1: Slug duy nhất toàn hệ thống, không phân biệt hoa thường (lưu lowercase).
- BR-L2: Slug ngẫu nhiên mặc định: 7 ký tự `[a-z0-9]`. Trùng slug đã cấp → sinh lại, tối đa 5 lần; vẫn trùng → `500 INTERNAL_ERROR` + log (gần như không xảy ra với 36^7 tổ hợp, là dấu hiệu lỗi bộ sinh).
- BR-L3: Custom slug: `^[a-z0-9][a-z0-9-]{2,49}$`, không thuộc danh sách reserved.
- BR-L4: URL đích chỉ `http`/`https`, không chứa credentials, không trỏ tới localhost/IP nội bộ, không trỏ về chính short domain, tối đa 2048 ký tự.
- BR-L5: Đổi URL đích không đổi slug/short URL/QR.
- BR-L6: Link bị tắt (`isActive=false`) → trả 404 "không khả dụng", không redirect.
- BR-L7: Link hết hạn (`expiresAt <= now`, UTC) → trả 410, không redirect.
- BR-L8: Xóa link là soft delete; slug đã dùng không bao giờ được cấp lại — kể cả khi chủ link xóa tài khoản (sổ đăng ký `slugs` không bao giờ xóa).
- BR-L9: Người dùng chỉ đọc/sửa/xóa link của chính mình; truy cập link của người khác trả 404 (không tiết lộ sự tồn tại).
- BR-L10: Không giới hạn số link theo quota thương mại, nhưng có rate limit tạo link (cấu hình được).
- BR-L11: Domain đích nằm trong blocklist cấu hình → từ chối 400 `DESTINATION_BLOCKED`.
- BR-L12: Link bị admin khóa → trả 451 trang cảnh báo; chủ link thấy trạng thái `blocked`, không tự mở khóa được.
- BR-L13: User bị khóa → không đăng nhập được, toàn bộ link ngừng redirect.
- BR-L14: Slug không đổi được sau khi tạo. Muốn slug khác → tạo link mới.
- BR-L15: Query string của visitor trên short URL **không** được chuyển tiếp sang URL đích (MVP); `utm_*` chỉ dùng cho analytics.
- BR-L16: Slug khi redirect không phân biệt hoa thường và bỏ qua `/` cuối.
- BR-L17: Click của link đã xóa vẫn được tính trong số liệu analytics lịch sử.

### Password gate
- BR-P1: Mật khẩu link hash bằng Argon2id, kiểm tra tại backend.
- BR-P2: Quá 5 lần sai trong 15 phút từ cùng visitor → khóa 15 phút cho visitor đó với link đó.
- BR-P3: Đúng mật khẩu → cookie truy cập ký HMAC, phạm vi path của slug, hiệu lực 30 phút.
- BR-P4: Click chỉ được ghi khi redirect thực sự xảy ra (sau khi qua gate).

### Tài khoản
- BR-A1: Mật khẩu tối thiểu 8 ký tự, tối đa 128, hash Argon2id.
- BR-A2: Email Google trùng tài khoản local **đã xác minh** → không tự gộp; người dùng phải đăng nhập local rồi liên kết Google trong Settings. Trùng tài khoản **chưa xác minh** → Google claim tài khoản (xóa mật khẩu cũ, thu hồi mọi phiên) để chống pre-account hijacking.
- BR-A3: Xóa tài khoản, đăng xuất tất cả, liên kết/hủy liên kết Google, đặt mật khẩu lần đầu yêu cầu step-up (xác minh lại trong 5 phút). User có mật khẩu xác minh bằng mật khẩu; user chỉ có Google xác minh bằng cách đăng nhập lại Google. Đổi mật khẩu yêu cầu nhập mật khẩu hiện tại (tương đương step-up).
- BR-A4: Đổi mật khẩu thu hồi mọi phiên khác ngoài phiên hiện tại.
- BR-A5: Xóa tài khoản có hiệu lực ngay (không đăng nhập được, mọi link ngừng redirect); dữ liệu được xóa hẳn bất đồng bộ trong vài phút.
- BR-A6: Không cho hủy liên kết Google nếu tài khoản chưa có mật khẩu (tránh mất quyền truy cập).

## 7. Định nghĩa analytics

Xem chi tiết `ANALYTICS-SPECIFICATION.md`. Tóm tắt: *Clicks* = mọi redirect thành công; *Human/Bot clicks* = phân loại theo User-Agent; *Daily unique visitors* = ước tính theo ngày UTC bằng HMAC ẩn danh, khoảng nhiều ngày là tổng theo ngày (UI ghi rõ); *Geography* = ước tính qua GeoIP, có thể Unknown.

## 8. Acceptance criteria (MVP)

- AC1: Tạo link với slug ngẫu nhiên/custom; slug trùng trả 409; slug reserved/không hợp lệ trả 400.
- AC2: URL `javascript:`, `data:`, `file:`, `http://localhost`, `http://10.0.0.1` bị từ chối 400.
- AC3: `GET /:slug` hợp lệ trả 302 với `Location` đúng và `Cache-Control: private, no-store`.
- AC4: Link tắt/hết hạn/xóa không redirect (404/410/404), kể cả khi đã nằm trong cache.
- AC5: Link có mật khẩu hiển thị gate; sai mật khẩu không redirect và không ghi click; sai quá giới hạn bị khóa.
- AC6: Click xuất hiện trong analytics trong ≤ 5 giây ở tải bình thường; xử lý lại cùng event không tạo bản ghi trùng.
- AC7: User B không đọc/sửa/xóa/xem analytics link của user A (404).
- AC8: Refresh token dùng lại sau khi đã rotate → session bị thu hồi, cả hai token không dùng được.
- AC9: Đăng xuất từ xa một session → refresh token của session đó không dùng được.
- AC10: QR PNG tải về quét ra đúng short URL.
- AC11: Link vừa bị tắt không redirect ở request kế tiếp, kể cả khi có request đọc DB cũ chạy song song (test race cache).
- AC12: Đăng nhập Google với email trùng tài khoản chưa xác minh → mật khẩu cũ không còn đăng nhập được, phiên cũ bị thu hồi.
- AC13: Admin khóa link → redirect trả 451; user thường gọi API admin → 403.
- AC14: Request `HEAD /:slug` trả cùng status như GET nhưng không tạo click.
- AC15: User chỉ có Google xóa được tài khoản sau khi đăng nhập lại Google (step-up qua reauth).
- AC16: Analytics với `tz=Asia/Ho_Chi_Minh` chia bucket ngày đúng theo giờ Việt Nam; `from >= to` → 400.
