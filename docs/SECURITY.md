# Security

## 1. Threat model (tóm tắt)

| Tài sản | Mối đe dọa | Biện pháp |
|---|---|---|
| Tài khoản người dùng | Credential stuffing, brute force | Argon2id, rate limit login theo IP + email, thông báo lỗi chung chung. |
| Phiên đăng nhập | Đánh cắp refresh token, XSS lấy token | Refresh token trong cookie HttpOnly; access token chỉ trong memory; rotation + reuse detection; CSP. |
| Phiên (CSRF) | Request giả mạo dùng cookie | Cookie `SameSite=Strict`, kiểm tra `Origin`, header `X-Requested-With`. |
| Link của người khác | IDOR | Mọi truy vấn theo `id AND userId`; không tìm thấy → 404. |
| Short domain | Phishing / open redirect / malware | Chỉ http(s), chặn IP nội bộ, blocklist domain, rate limit tạo link, admin khóa link vi phạm; roadmap: Safe Browsing. |
| Slug đã phát hành (QR đã in) | Chiếm slug sau khi chủ cũ xóa link/tài khoản | Bảng `slugs` là sổ đăng ký không bao giờ xóa; slug không bao giờ cấp lại. |
| Analytics giữa các user | Click gán nhầm chủ sở hữu | FK ghép `click_events(link_id, user_id)` → `links(id, user_id)`. |
| Password gate | Brute force mật khẩu link | Argon2id, khóa 15 phút sau 5 lần sai / (link, visitor), giới hạn toàn link. |
| Server | SSRF | Server không fetch URL đích. |
| Google OAuth | CSRF login, token injection, chiếm tài khoản | state + nonce + PKCE, xác minh ID token, `email_verified`, không auto-link theo email. |
| Dữ liệu analytics | Lộ thông tin cá nhân visitor | Không lưu IP/UA thô, HMAC xoay theo ngày, retention. |

## 2. Authentication

- **Password**: Argon2id (`@node-rs/argon2`, ADR-050; mặc định m=19MiB, t=2, p=1 theo khuyến nghị OWASP). Độ dài 8–128.
- **Login lỗi**: luôn trả `INVALID_CREDENTIALS` (không tiết lộ email tồn tại); với email không tồn tại vẫn chạy verify giả để cân bằng thời gian.
- **Access token**: JWT HS256 (`JWT_ACCESS_SECRET` ≥ 32 ký tự), 15 phút, claims `sub`, `sid`, `iat`, `exp`. Kiểm tra `sid` chưa bị thu hồi qua Redis.
- **Refresh token**: 32 byte ngẫu nhiên (base64url). DB lưu SHA-256. Cookie `rt`: `HttpOnly; Secure (prod); SameSite=Strict; Path=/api/v1/auth; Max-Age=30 ngày`.

### Rotation & reuse detection

```
POST /auth/refresh (cookie rt)
  tìm RefreshToken theo hash
  ├─ không có / hết hạn / session revoked → 401, xóa cookie
  ├─ usedAt != null và now - usedAt ≤ 10s → 409 REFRESH_RACE (không thu hồi phiên)
  ├─ usedAt != null và now - usedAt > 10s → REUSE: revoke session (reason=token_reuse), audit log, 401
  └─ hợp lệ → transaction: UPDATE ... SET usedAt=now WHERE usedAt IS NULL (compare-and-set),
             tạo token mới cùng session, cập nhật lastUsedAt → access mới + cookie mới
```

Cửa sổ ân hạn 10 giây (`REFRESH_REUSE_GRACE_SECONDS`): nhiều tab / mạng chập chờn gửi lại token vừa xoay sẽ chỉ bị từ chối, không đăng xuất người dùng. Kẻ tấn công dùng token bị đánh cắp **sau** 10 giây vẫn kích hoạt thu hồi. Frontend vẫn dùng single-flight refresh + `BroadcastChannel` để hạn chế race.

### Thu hồi phiên
`Session.revokedAt` + key Redis `revoked-session:<sid>` (TTL = thời hạn access token) → access token đang còn hạn bị chặn ngay.
Nếu Redis lỗi khi kiểm tra → **fail-closed về DB**: đọc `Session.revokedAt` trực tiếp (chậm hơn nhưng không bỏ qua thu hồi).

### Xác minh email & chống pre-account hijacking
- `User.emailVerifiedAt`: đặt khi tài khoản được tạo/đăng nhập qua Google với `email_verified=true`. Tài khoản đăng ký bằng mật khẩu ở MVP **chưa xác minh** (chưa có dịch vụ email).
- Kịch bản tấn công: kẻ xấu đăng ký trước bằng email nạn nhân → nạn nhân không dùng được Google login hoặc bị chiếm khi auto-link.
- Quy tắc:
  - Google login, email trùng user **chưa xác minh** → Google là bằng chứng sở hữu email: gắn OAuthAccount, đặt `emailVerifiedAt`, **xóa `passwordHash`**, thu hồi mọi phiên cũ, audit `auth.unverified_account_claimed`. Kẻ đăng ký trước mất quyền truy cập.
  - Google login, email trùng user **đã xác minh** nhưng chưa liên kết Google → từ chối `ACCOUNT_EXISTS_LINK_REQUIRED`; người dùng đăng nhập rồi liên kết trong Settings (step-up).
- Khi có dịch vụ email (roadmap): xác minh email khi đăng ký; tài khoản chưa xác minh sau 7 ngày bị hạn chế tạo link.

## 3. CSRF & CORS

- API chính dùng Bearer token → không bị CSRF.
- Endpoint gọi bằng XHR có dùng cookie (`/auth/refresh`, `/auth/logout`): cookie `SameSite=Strict` + `Origin` **bắt buộc có** và khớp `FRONTEND_URL` + header `X-Requested-With: XMLHttpRequest` (middleware `requireCsrfHeaders`).
- OAuth callback là điều hướng toàn trang từ Google nên không thể có hai header trên: được bảo vệ bằng `state` trong cookie `oauth_tx` ký HMAC (`SameSite=Lax`), xem §4.
- Password gate form: `SameSite=Lax` cookie, kiểm tra `Origin`/`Referer` cùng short domain.
- CORS: chỉ cho phép `FRONTEND_URL`, `credentials: true`.

## 4. Google OAuth (OIDC)

- `openid-client`: discovery `https://accounts.google.com`, Authorization Code + PKCE (S256), `state`, `nonce`.
- `state`, `nonce`, `code_verifier`, `intent` (login | link) lưu trong cookie `oauth_tx` ký HMAC, HttpOnly, 10 phút, path `/api/v1/auth/google`.
- Callback xác minh: chữ ký ID token (JWKS), `iss`, `aud = GOOGLE_CLIENT_ID`, `exp`, `nonce`, `email_verified = true`.
- Logic:
  - Có `OAuthAccount(google, sub)` → đăng nhập user đó.
  - Không có, email chưa có user → tạo user mới (không có password, `emailVerifiedAt=now`) + OAuthAccount.
  - Không có, email đã có user **chưa xác minh** → claim tài khoản (xem "Xác minh email & chống pre-account hijacking").
  - Không có, email đã có user **đã xác minh** → **từ chối**, chuyển hướng với lỗi `ACCOUNT_EXISTS_LINK_REQUIRED`.
  - `intent=link`: yêu cầu step-up token hợp lệ khi bắt đầu; gắn Google vào user đang đăng nhập (nếu `sub` chưa thuộc user khác).
- Sau callback: tạo session, set cookie refresh, redirect về `FRONTEND_URL/auth/callback` (không đặt token trên URL).

## 5. Step-up authentication

- `POST /security/step-up { scope, password? }` → `{ stepUpToken, expiresAt }` (JWT `STEP_UP_TOKEN_SECRET`, 5 phút, claims `sub`, `sid`, `scope`, `jti`).
- Endpoint nhạy cảm yêu cầu header `X-Step-Up-Token`; middleware kiểm tra chữ ký, `sub`/`sid` khớp access token, `scope` khớp, và `SET NX step-up-used:<jti>` (one-time, chống replay).
- Scope: `password:set`, `account:delete`, `sessions:revoke_all`, `oauth:link`, `oauth:unlink`.
- Rate limit 5 lần/15 phút/user.
- **User có mật khẩu**: bắt buộc `password` đúng.
- **User không có mật khẩu (chỉ Google)**: cấp token nếu `sessions.authenticated_at` của phiên hiện tại trong 5 phút gần nhất; nếu không → `403 REAUTH_REQUIRED`. Frontend chuyển tới `GET /auth/google?intent=reauth` (`prompt=login`, `max_age=0`); callback kiểm tra `sub` trùng tài khoản đang đăng nhập và `auth_time` của ID token trong 5 phút, rồi cập nhật `authenticated_at` của phiên hiện tại. Phiên được xác định qua cookie `oauth_tx` ký HMAC chứa `sid` (tạo khi bắt đầu luồng bằng Bearer).
- `authenticated_at` chỉ cập nhật khi đăng nhập đầy đủ (mật khẩu/Google) hoặc reauth — **không** khi refresh token.
- Đổi mật khẩu khi đã có mật khẩu không cần step-up: `currentPassword` chính là bước xác minh lại. Scope `password:set` chỉ dành cho user Google đặt mật khẩu lần đầu.

## 6. Password-protected links

- `POST /links/:id/password` (set/đổi) → Argon2id, tăng `passwordVersion`, xóa cache.
- Gate: `POST /:slug/verify-password` (form urlencoded).
  - Rate limit: key `gate:<linkId>:<visitorKey>` — 5 lần sai/15 phút → khóa 15 phút (429). Giới hạn toàn link 100 lần sai/giờ.
  - Đúng → cookie `lg_<linkIdPrefix>` = `linkId.passwordVersion.exp.HMAC(LINK_ACCESS_SECRET)`; `HttpOnly; Secure; SameSite=Lax; Path=/<slug>; Max-Age=1800` → 303 về `/:slug`.
- Gate HTML: render server-side, escape mọi output, `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'`, `X-Frame-Options: DENY`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`.

## 7. URL validation (link đích)

Từ chối:
- Protocol khác `http:`/`https:` (gồm `javascript:`, `data:`, `file:`, `ftp:`, `vbscript:`…).
- Có `username`/`password` trong URL.
- Hostname: `localhost`, `*.localhost`, `*.local`, `*.internal`, IP literal thuộc private/loopback/link-local/CGNAT/multicast/reserved (IPv4 và IPv6, kể cả dạng IPv4-mapped).
- Hostname trùng short domain hoặc app domain (chống vòng lặp/chain).
- Độ dài > 2048.

Không resolve DNS khi tạo link (server không truy cập đích). Hostname public trỏ về IP nội bộ chỉ ảnh hưởng tới trình duyệt của visitor, không phải server.

## 8. Rate limiting (Redis store)

Bảng này là **nguồn duy nhất** cho giới hạn rate limit; `docs/API.md` chỉ tham chiếu tới đây.

| Nhóm | Giới hạn mặc định |
|---|---|
| `POST /auth/login` | 10 / 15 phút / IP+email; 50 / 15 phút / IP |
| `POST /auth/register` | 5 / giờ / IP |
| `POST /auth/refresh` | 60 / 15 phút / IP |
| `POST /links` | 60 / giờ / user (`LINK_CREATE_LIMIT_PER_HOUR`) |
| `POST /security/step-up` | 5 / 15 phút / user |
| `/analytics/*` | 120 / phút / user (truy vấn tốn tài nguyên) |
| API chung có auth | 600 / 15 phút / user |
| Redirect `GET /:slug` | 3000 / phút / IP (`REDIRECT_RATE_LIMIT_PER_MINUTE`) |
| `POST /:slug/verify-password` | 5 lần sai / 15 phút / (link, visitor) → khóa 15 phút; 100 lần sai / giờ / link (xem §6) |

Vượt giới hạn → `429 RATE_LIMITED` kèm header `Retry-After`.

Giới hạn redirect đặt cao vì nhiều người dùng mạng di động ở Việt Nam chia sẻ cùng IP qua CGNAT; một link viral không được bị chặn nhầm. Chống DDoS tầng mạng giao cho Cloudflare.

Hành vi khi Redis không khả dụng: xem bảng "Redis failure modes" trong `ARCHITECTURE.md`.

## 9. Headers & khác

- `helmet` (HSTS ở prod, nosniff, frame-ancestors none), `x-powered-by` tắt.
- `app.set('trust proxy', TRUST_PROXY_HOPS)`.
- Body JSON ≤ 100kb.
- Error handler production: không trả stack trace; mọi response lỗi và log có `requestId`.
- **Mass assignment**: mọi schema Zod dùng `.strict()`; service chỉ copy field trong whitelist sang Prisma; response dùng DTO riêng cho từng resource (không trả thẳng model Prisma).
- **IDOR**: mọi truy vấn tài nguyên của user lọc `WHERE id = :id AND user_id = :me`; analytics luôn lọc `user_id = :me` (cộng `link_id` nếu có). Không thuộc quyền → 404. Có test riêng cho từng endpoint có `:id`/`linkId`.
- **SQL**: chỉ dùng `$queryRaw` dạng tagged template (tham số hóa). **Cấm** `$queryRawUnsafe`. Tên cột/hàm động (`dimension`, `granularity`) map qua whitelist, không bao giờ nối chuỗi từ input.
- **Mật khẩu dài (DoS Argon2)**: giới hạn 128 ký tự cho mọi trường mật khẩu, kể cả mật khẩu link.
- **Redirect HEAD**: trả cùng status/`Location` nhưng không ghi click (bot preview và công cụ kiểm tra link dùng HEAD).
- **SSE**: stream bị đóng khi access token hết hạn; phiên bị thu hồi được kiểm tra lại mỗi 60s.
- **Hiển thị URL đích**: UI hiển thị hostname dạng punycode bên cạnh dạng Unicode để lộ domain giả mạo (IDN homograph).

### Rủi ro được chấp nhận (MVP)
| Rủi ro | Lý do chấp nhận | Giảm thiểu |
|---|---|---|
| `POST /auth/register` trả `409 EMAIL_TAKEN` → có thể dò email đã đăng ký | Chặn triệt để cần luồng xác minh email (ngoài MVP) | Rate limit 5/giờ/IP; khi có email: trả 202 chung và gửi mail |
| Bot giả mạo UA trình duyệt bị tính là human | Không có cách phân loại hoàn hảo | Ghi rõ trong analytics spec |
| PATCH link "ghi sau cùng thắng" khi 2 tab cùng sửa | Hiếm xảy ra; optimistic locking thêm phức tạp cho frontend | Có thể dùng `links.version` làm `If-Match` sau này |
- Logger redact: `password`, `newPassword`, `currentPassword`, `token`, `refreshToken`, `authorization`, `cookie`, `set-cookie`.

## 10. Audit log

Cấu trúc: `actor_user_id` (ai làm; NULL = hệ thống), `action`, `target_type` + `target_id` (đối tượng bị tác động, không FK để log còn sau khi đối tượng bị xóa), `metadata` jsonb. Service chỉ ghi các key `metadata` nằm trong allowlist của từng action (không bao giờ chứa password, token, IP thô). Ví dụ "admin A khóa user B": `actor_user_id = A`, `action = admin.user_suspend`, `target_type = USER`, `target_id = B`, `metadata = { reason }`.

Ghi: `auth.register`, `auth.login`, `auth.login_failed` (không lưu email nếu không tồn tại user), `auth.logout`, `auth.token_reuse_detected`, `session.revoke`, `session.revoke_all`, `user.password_change`, `user.delete`, `oauth.link`, `oauth.unlink`, `link.password_set`, `link.password_remove`.

## 11. Chống lạm dụng (phishing / malware)

Dịch vụ rút gọn link công khai chắc chắn bị dùng cho phishing. Biện pháp MVP:
- **Blocklist domain** cấu hình qua `BLOCKED_DESTINATION_DOMAINS` (danh sách, khớp domain và subdomain); kiểm tra khi tạo/sửa link.
- **Vai trò ADMIN** (`User.role`), gán thủ công qua script CLI `npm run admin:grant -- <email>` (không có API tự nâng quyền).
- Admin có thể: khóa link (`Link.blockedAt`, redirect trả 451 trang cảnh báo), khóa user (`User.suspendedAt`: không đăng nhập được, mọi link bị chặn redirect, mọi phiên bị thu hồi).
- Mọi thao tác admin ghi audit log (`admin.link_block`, `admin.link_unblock`, `admin.user_suspend`, `admin.user_unsuspend`).
- Roadmap: tích hợp Google Safe Browsing (API lookup chỉ gửi hash, không fetch URL), nút "Báo cáo link" công khai.

## 12. Privacy

- Không lưu IP/UA thô của visitor; session chỉ lưu UA đã parse (không lưu IP hay IP hash).
- Retention: xem `ERD.md`.
- Xóa tài khoản (bất đồng bộ): đặt `users.deleted_at`, thu hồi mọi phiên, xóa cache link → đăng nhập và redirect bị chặn ngay; job worker xóa `click_events` theo lô rồi xóa user (cascade link, session, OAuth). Audit log còn lại với `actor_user_id = NULL`. Sổ `slugs` giữ nguyên (chỉ chứa chuỗi slug, không có dữ liệu cá nhân).
- Trang privacy notice trên frontend mô tả dữ liệu thu thập (Phase 8).
- Tham chiếu Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân: thu thập tối thiểu, có mục đích, cho phép xóa.
