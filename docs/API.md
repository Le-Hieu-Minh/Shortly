# API Contract

Base URL: `/api/v1`. Tài liệu tương tác (sinh từ Zod): `GET /api/docs`.
Phiên bản này đã áp dụng kết quả review API ngày 2026-12-03 (`DECISIONS.md` ADR-037 → ADR-046).

## 1. Quy ước chung

### Xác thực
- `Bearer`: header `Authorization: Bearer <accessToken>`.
- `Cookie`: cookie `rt` (refresh token) + header `X-Requested-With: XMLHttpRequest` + `Origin` khớp app.
- `Step-up <scope>`: thêm header `X-Step-Up-Token: <token>` có đúng scope (one-time).
- `ADMIN`: Bearer + `users.role = ADMIN`.

### Response
```json
// 200 / 201 — một resource
{ "data": { "id": "..." } }

// 200 — danh sách phân trang offset
{ "data": [ ... ], "meta": { "page": 1, "pageSize": 20, "total": 134 } }

// 200 — danh sách phân trang cursor
{ "data": [ ... ], "meta": { "nextCursor": "0193a8f2-...", "limit": 50 } }

// lỗi
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request data",
    "details": [{ "path": "destinationUrl", "code": "invalid_url", "message": "Must be a valid http(s) URL" }],
    "requestId": "f3c1b2e0-..."
  }
}
```
- Xóa / hành động không có dữ liệu trả về: `204` không body.
- Danh sách rỗng: `200` với `data: []` (không phải 404).
- `429`: kèm header `Retry-After` (giây).
- Production không bao giờ trả stack trace, lỗi SQL, token hay thông tin nội bộ. Mọi lỗi có `requestId` để đối chiếu log.

### Validation
- Mọi body/query/params validate bằng Zod; mọi schema dùng `.strict()` → field lạ trả `400 VALIDATION_ERROR` (chống mass assignment).
- Tham số `:id` phải là UUID; sai định dạng trả `404 NOT_FOUND` (không lộ lỗi Prisma P2023).
- Email: trim + lowercase, ≤ 254. Mật khẩu (tài khoản và link): 8–128 ký tự.
- Thời gian: ISO 8601 **có offset** (`Z` hoặc `+07:00`).

### Phân trang
| Danh sách | Kiểu | Mặc định | Tối đa |
|---|---|---|---|
| `/links` | offset `page`, `pageSize` | 20 | 100 |
| `/analytics/events` | cursor `cursor`, `limit` | 50 | 100 |
| `/admin/links` | offset | 20 | 100 |
| `/sessions` | không phân trang (ít phần tử) | — | — |

### Mã lỗi

| HTTP | code | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Sai schema, field lạ |
| 400 | `INVALID_URL` | URL đích không an toàn (protocol, IP nội bộ, credentials…) |
| 400 | `DESTINATION_BLOCKED` | Domain đích trong blocklist |
| 400 | `INVALID_SLUG`, `SLUG_RESERVED` | Slug sai định dạng / thuộc danh sách reserved |
| 400 | `INVALID_RANGE` | `from >= to` hoặc khoảng quá dài |
| 401 | `UNAUTHENTICATED` | Thiếu/sai access token |
| 401 | `TOKEN_EXPIRED` | Access token hết hạn → frontend gọi `/auth/refresh` |
| 401 | `SESSION_REVOKED` | Phiên đã bị thu hồi → đăng xuất |
| 401 | `INVALID_CREDENTIALS` | Sai email/mật khẩu (thông báo giống nhau dù email tồn tại hay không) |
| 403 | `FORBIDDEN` | Không đủ quyền (ví dụ không phải ADMIN) |
| 403 | `STEP_UP_REQUIRED` | Thiếu step-up token |
| 403 | `STEP_UP_INVALID` | Step-up token sai scope / đã dùng / hết hạn |
| 403 | `REAUTH_REQUIRED` | User không có mật khẩu cần đăng nhập lại Google để step-up |
| 403 | `CSRF_REJECTED` | Endpoint dùng cookie thiếu header/Origin hợp lệ |
| 403 | `ACCOUNT_SUSPENDED` | Tài khoản bị khóa |
| 404 | `NOT_FOUND` | Không tồn tại **hoặc không thuộc quyền sở hữu** |
| 409 | `EMAIL_TAKEN` | Email đã đăng ký (rủi ro dò email được chấp nhận, xem `SECURITY.md`) |
| 409 | `SLUG_TAKEN` | Slug đã được cấp (kể cả slug của link đã xóa) |
| 409 | `ACCOUNT_EXISTS_LINK_REQUIRED` | Google login trùng email tài khoản đã xác minh |
| 409 | `OAUTH_ACCOUNT_IN_USE` | Tài khoản Google đã liên kết với user khác |
| 409 | `CANNOT_UNLINK_LAST_LOGIN_METHOD` | Hủy liên kết Google khi chưa có mật khẩu |
| 409 | `REFRESH_RACE` | Refresh token vừa được xoay bởi request khác (≤ 10s) → **không đăng xuất**, chờ token mới |
| 429 | `RATE_LIMITED` | Vượt giới hạn |
| 500 | `INTERNAL_ERROR` | Lỗi không mong đợi |
| 503 | `SERVICE_UNAVAILABLE` | Phụ thuộc (Redis) lỗi ở endpoint fail-closed |

Mã `410` (link hết hạn) và `451` (link bị khóa) chỉ xuất hiện ở **redirect** (response HTML), không có trong JSON API.

### Rate limit
Giới hạn theo từng nhóm endpoint: `docs/SECURITY.md` §8 (nguồn duy nhất). Vượt giới hạn → `429 RATE_LIMITED` + `Retry-After`.

## 2. Resource objects

### User
```json
{
  "id": "7c0e...", "email": "an@example.com", "displayName": "An",
  "role": "USER", "emailVerified": false, "hasPassword": true,
  "passwordChangedAt": "2026-11-20T03:00:00Z",
  "connectedAccounts": [{ "provider": "GOOGLE", "email": "an@gmail.com", "createdAt": "..." }],
  "createdAt": "2026-11-01T02:00:00Z"
}
```

### Session
```json
{ "id": "...", "browser": "Chrome", "os": "Windows", "deviceType": "DESKTOP",
  "createdAt": "...", "lastUsedAt": "...", "isCurrent": true }
```

### Link
```json
{
  "id": "1f7a...", "slug": "spring-sale", "shortUrl": "https://s.example.com/spring-sale",
  "destinationUrl": "https://shop.example.com/sale?ref=x", "title": "Spring sale",
  "isActive": true, "status": "active", "expiresAt": null, "hasPassword": false,
  "clickCount": 1284, "blockedReason": null, "createdAt": "...", "updatedAt": "..."
}
```
- `status` được tính bởi **một hàm dùng chung** `computeLinkStatus`, thứ tự ưu tiên: `blocked` > `expired` > `disabled` > `active`.
- `clickCount`: tổng click **trọn đời** (gồm bot). Số trong một khoảng thời gian lấy từ `/analytics/*`.
- `blockedReason`: chỉ có giá trị khi `status = blocked`.
- Không bao giờ trả `passwordHash`, `passwordVersion`, `version`, `userId`.

### ClickEvent (trong `/analytics/events`)
```json
{ "id": "0193a8f2-...", "linkId": "...", "occurredAt": "...", "isBot": false,
  "countryCode": "VN", "city": "Hanoi", "browser": "Chrome", "os": "Android",
  "deviceType": "MOBILE", "referrerDomain": "facebook.com" }
```
`countryCode`/`city` = `null` → Unknown; `referrerDomain` = `null` → Direct, `"(unknown)"` → Unknown. Không trả `visitorHash`, `ingestPath`.

## 3. Health & metrics
| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | `/health` | Public | Liveness → `{ status: "ok"\|"degraded", checks: { database, redis } }`; 200 khi DB ok (Redis down → `degraded`), 503 khi DB down |
| GET | `/health/ready` | Public | Readiness → 503 nếu DB hoặc Redis down |
| GET | `/metrics` | Nội bộ | Prometheus text; yêu cầu `METRICS_TOKEN` nếu cấu hình |

## 4. Auth
| Method | Path | Quyền | Request | Response |
|---|---|---|---|---|
| POST | `/auth/register` | Public | `{ email, password, displayName }` | `201 { data: { user, accessToken } }` + cookie `rt` |
| POST | `/auth/login` | Public | `{ email, password }` | `200 { data: { user, accessToken } }` + cookie `rt` |
| POST | `/auth/refresh` | Cookie | — | `200 { data: { accessToken } }` + cookie `rt` mới; `409 REFRESH_RACE`; `401` khi token không hợp lệ/dùng lại |
| POST | `/auth/logout` | Cookie hoặc Bearer | — | `204`; thu hồi phiên (lấy từ cookie, hoặc `sid` trong access token nếu mất cookie) |
| GET | `/auth/google` | Public / Bearer | `?intent=login` (public) \| `reauth` (Bearer) | `302` → Google. `reauth` dùng `prompt=login` |
| GET | `/auth/google/callback` | Public | `code`, `state` | `302` → `FRONTEND_URL/auth/callback?result=ok\|<errorCode>` (không đặt token trên URL) |
| POST | `/auth/google/link` | Bearer + Step-up `oauth:link` | — | `200 { data: { url } }` → frontend chuyển hướng tới Google |
| DELETE | `/auth/google/link` | Bearer + Step-up `oauth:unlink` | — | `204`; `409 CANNOT_UNLINK_LAST_LOGIN_METHOD` nếu chưa có mật khẩu |

Ví dụ:
```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "an@example.com", "password": "correct horse battery" }
```
```http
HTTP/1.1 200 OK
Set-Cookie: rt=...; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth; Max-Age=2592000

{ "data": { "user": { "id": "7c0e...", "email": "an@example.com", "...": "..." }, "accessToken": "eyJ..." } }
```

`intent=reauth`: callback xác minh `sub` của Google trùng tài khoản đang đăng nhập rồi cập nhật `sessions.authenticated_at` của **phiên hiện tại** (không tạo phiên mới).

Quên/đặt lại mật khẩu: **ngoài MVP** (cần dịch vụ email), xem `ROADMAP.md`.

## 5. Users
| Method | Path | Quyền | Request | Response |
|---|---|---|---|---|
| GET | `/users/me` | Bearer | — | `200 { data: User }` |
| PATCH | `/users/me` | Bearer | `{ displayName }` | `200 { data: User }` |
| PUT | `/users/me/password` | Bearer (+ Step-up `password:set` nếu chưa có mật khẩu) | Có mật khẩu: `{ currentPassword, newPassword }`. Chưa có: `{ newPassword }` | `204`; thu hồi mọi phiên khác |
| DELETE | `/users/me` | Bearer + Step-up `account:delete` | — | `202`; chặn đăng nhập/redirect ngay, purge bất đồng bộ |

Đổi mật khẩu khi đã có mật khẩu **không** cần step-up: xác minh `currentPassword` chính là bước xác minh lại.

## 6. Sessions
| Method | Path | Quyền | Response |
|---|---|---|---|
| GET | `/sessions` | Bearer | `200 { data: Session[] }` (chỉ phiên còn hiệu lực) |
| DELETE | `/sessions/:id` | Bearer | `204`; nếu là phiên hiện tại → xử lý như logout (xóa cookie). Phiên của user khác → 404 |
| DELETE | `/sessions` | Bearer + Step-up `sessions:revoke_all` | `204`; thu hồi mọi phiên trừ phiên hiện tại |

## 7. Security (step-up)
| Method | Path | Quyền | Request | Response |
|---|---|---|---|---|
| POST | `/security/step-up` | Bearer | `{ scope, password? }` | `200 { data: { stepUpToken, expiresAt } }` |

- `scope`: `password:set` \| `account:delete` \| `sessions:revoke_all` \| `oauth:link` \| `oauth:unlink`.
- User **có** mật khẩu: bắt buộc `password`.
- User **không có** mật khẩu: cấp token nếu `sessions.authenticated_at` trong 5 phút gần nhất; nếu không → `403 REAUTH_REQUIRED` → frontend chuyển tới `GET /auth/google?intent=reauth`, quay lại rồi gọi lại endpoint này.
- Token: JWT 5 phút, one-time (`jti` trong Redis), gắn `sub` + `sid` + `scope`.

## 8. Links
| Method | Path | Quyền | Request | Response |
|---|---|---|---|---|
| POST | `/links` | Bearer | `{ destinationUrl, slug?, title?, expiresAt?, password? }` | `201 { data: Link }` + header `Location` |
| GET | `/links` | Bearer | `?q=&status=active\|disabled\|expired\|blocked&sort=createdAt\|clickCount\|title&order=asc\|desc&page=&pageSize=` | `200 { data: Link[], meta }` |
| GET | `/links/:id` | Bearer + chủ sở hữu | — | `200 { data: Link }` |
| PATCH | `/links/:id` | Bearer + chủ sở hữu | `{ destinationUrl?, title?, isActive?, expiresAt?: string\|null }` (≥ 1 field) | `200 { data: Link }` |
| DELETE | `/links/:id` | Bearer + chủ sở hữu | — | `204` (soft delete; slug không bao giờ cấp lại) |
| POST | `/links/:id/password` | Bearer + chủ sở hữu | `{ password }` | `204` (đặt/đổi; vô hiệu cookie gate cũ) |
| DELETE | `/links/:id/password` | Bearer + chủ sở hữu | — | `204` |
| GET | `/links/:id/qr.png` | Bearer + chủ sở hữu | `?size=128..2048` (mặc định 512) `&ecc=L\|M\|Q\|H` (mặc định `M`; nên dùng `Q`/`H` khi in) `&download=1` (thêm `Content-Disposition: attachment; filename="<slug>.png"`) | `200 image/png`; `Cache-Control: private, max-age=86400` + `ETag` |

Quy tắc:
- **Slug không đổi được** sau khi tạo (QR đã in; sổ `slugs` không thu hồi). Muốn slug khác → tạo link mới.
- `expiresAt` phải ở tương lai và ≤ 5 năm; `null` = bỏ hạn.
- `q`: tìm trong `slug`, `title`, `destinationUrl`, tối đa 100 ký tự. Link đã xóa không bao giờ xuất hiện.
- Link của user khác (hoặc đã xóa) → `404 NOT_FOUND`.
- `GET /links/:id/qr.png`: thẻ `<img>` không gửi được `Authorization` → frontend fetch dạng blob rồi tạo object URL.

Ví dụ:
```http
POST /api/v1/links
Authorization: Bearer eyJ...
Content-Type: application/json

{ "destinationUrl": "https://shop.example.com/sale", "slug": "spring-sale", "expiresAt": "2027-01-31T16:59:59Z" }
```
```http
HTTP/1.1 201 Created
Location: /api/v1/links/1f7a...

{ "data": { "id": "1f7a...", "slug": "spring-sale", "shortUrl": "https://s.example.com/spring-sale", "status": "active", "clickCount": 0, "...": "..." } }
```
```http
HTTP/1.1 409 Conflict
{ "error": { "code": "SLUG_TAKEN", "message": "This slug is already in use", "requestId": "..." } }
```

## 9. Analytics

### 9.1. Query chung (mọi endpoint `/analytics/*` trừ `stream`)
| Tham số | Kiểu | Mặc định | Quy tắc |
|---|---|---|---|
| `from` | ISO 8601 có offset | `to - 30 ngày` | Khoảng **nửa mở `[from, to)`** |
| `to` | ISO 8601 có offset | thời điểm hiện tại | `from < to`, nếu không → `400 INVALID_RANGE` |
| `tz` | IANA (`Asia/Ho_Chi_Minh`) | `UTC` | Chỉ ảnh hưởng cách chia bucket; DST do PostgreSQL xử lý |
| `linkId` | UUID | — | Link phải thuộc user, nếu không → `404` |

- Khoảng tối đa 366 ngày; `granularity=hour` tối đa 14 ngày.
- Mọi truy vấn lọc `user_id = <user hiện tại>` (thêm `link_id` nếu có) — không bao giờ chỉ lọc theo `linkId`.
- **Link đã xóa**: click của chúng vẫn tính trong số tổng (đúng lịch sử); top-links trả `deleted: true`.
- **Daily unique visitors** luôn tính theo ngày **UTC**, kể cả khi `tz` khác.

### 9.2. Endpoints
| Method | Path | Tham số thêm | Response `data` |
|---|---|---|---|
| GET | `/analytics/overview` | — | `{ clicks: { total, human, bot }, dailyUniqueVisitorsSum, links: { total, active } }` — `links` là trạng thái hiện tại, **không** phụ thuộc khoảng thời gian |
| GET | `/analytics/timeline` | `granularity=hour\|day\|week\|month` (week = tuần ISO, bắt đầu thứ Hai) | `[{ bucket, clicks, humanClicks }]` — có đủ mọi bucket (bucket trống = 0); `bucket` là ISO có offset theo `tz` |
| GET | `/analytics/breakdown` | `dimension=country\|city\|browser\|os\|device\|referrer\|utm_source\|utm_medium\|utm_campaign`, `limit` (10, tối đa 100), `traffic=all\|human\|bot` (mặc định `all`) | `{ dimension, items: [{ key, countryCode?, clicks, humanClicks }], otherClicks, totalClicks }` — `key = null` là Unknown/Direct; `countryCode` chỉ có khi `dimension=city` |
| GET | `/analytics/top-links` | `limit` (10, tối đa 50) | `[{ linkId, slug, title, clicks, humanClicks, deleted }]` — xếp theo click **trong khoảng thời gian**, một truy vấn `GROUP BY` + `JOIN` |
| GET | `/analytics/events` | `cursor`, `limit` (50, tối đa 100) | `ClickEvent[]`, mới nhất trước; `meta.nextCursor` |
| GET | `/analytics/stream` | `linkId?` | SSE (xem 9.3) |

Ví dụ:
```http
GET /api/v1/analytics/breakdown?dimension=country&from=2026-11-01T00:00:00%2B07:00&to=2026-12-01T00:00:00%2B07:00&limit=5
```
```json
{
  "data": {
    "dimension": "country",
    "items": [
      { "key": "VN", "clicks": 820, "humanClicks": 790 },
      { "key": "US", "clicks": 102, "humanClicks": 40 },
      { "key": null, "clicks": 31, "humanClicks": 30 }
    ],
    "otherClicks": 57,
    "totalClicks": 1010
  }
}
```

### 9.3. SSE `/analytics/stream`
- Frontend dùng fetch-based SSE (gửi được `Authorization`).
- Event: `event: click` / `data: { "linkId": "...", "occurredAt": "..." }`; heartbeat comment mỗi 25s.
- Server **đóng stream khi access token hết hạn** (`exp`) và kiểm tra lại phiên bị thu hồi mỗi 60s; client kết nối lại bằng token mới.
- Mất kết nối → frontend chuyển polling 10s.

## 10. Admin (role ADMIN)
| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/admin/links` | `?slug=&domain=&page=&pageSize=` | `200` link metadata + `ownerId`, `ownerEmail` (không có analytics) |
| POST | `/admin/links/:id/block` | `{ reason }` (1–500 ký tự) | `204`; redirect trả 451 |
| DELETE | `/admin/links/:id/block` | — | `204` |
| POST | `/admin/users/:id/suspend` | `{ reason }` | `204`; thu hồi mọi phiên, chặn mọi link |
| DELETE | `/admin/users/:id/suspend` | — | `204` |

Mọi thao tác ghi `audit_logs` (actor = admin, target = link/user). User thường gọi → `403 FORBIDDEN`.

## 11. Redirect (public, trên short domain)
| Method | Path | Response |
|---|---|---|
| GET | `/:slug` | `302` → URL đích \| `200` HTML trang nhập mật khẩu \| `404` (không tồn tại, bị tắt, đã xóa) \| `410` (hết hạn) \| `451` (bị khóa) |
| HEAD | `/:slug` | Cùng status và `Location` như GET nhưng **không ghi click** |
| POST | `/:slug/verify-password` | form `password` → `303` về `/:slug` + cookie truy cập \| `401` HTML \| `429` HTML |

- Slug được chuẩn hóa trước khi tra: lowercase, bỏ `/` cuối (`/Spring-Sale/` → `spring-sale`).
- **Query string của visitor không được chuyển tiếp** sang URL đích ở MVP; `utm_*` trên short URL chỉ dùng cho analytics.
- `302` (không dùng 301/308) để trình duyệt không cache vĩnh viễn: mỗi lượt truy cập đều qua server → đếm được click, tắt/sửa link có hiệu lực ngay.
- Header: `Cache-Control: private, no-store`, `Referrer-Policy: no-referrer-when-downgrade`.
