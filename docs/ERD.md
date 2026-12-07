# ERD — Database Design

PostgreSQL 16, Prisma 7. Phiên bản này đã áp dụng kết quả review ERD ngày 2026-12-03 (xem `DECISIONS.md` ADR-027 → ADR-036).

File DBML dùng với dbdiagram.io: [`erd.dbml`](erd.dbml).

## Quy ước

- Bảng và cột trong DB: **snake_case**, tên bảng số nhiều (`click_events`). Model Prisma: PascalCase/camelCase, ánh xạ bằng `@@map` / `@map`.
- Khóa chính: `uuid`. `click_events.id` dùng **UUID v7** (có thời gian, ghi tuần tự vào index); các bảng khác dùng UUID v4.
- Thời gian: `timestamptz` (UTC). Trong Prisma bắt buộc `@db.Timestamptz(6)`; id bắt buộc `@db.Uuid`.
- Giá trị không xác định: `NULL` (không dùng giá trị giả như `"XX"`).
- Ràng buộc Prisma không khai báo được (CHECK, partial index) được thêm bằng SQL trong file migration, có comment `-- manual:` để người sau không xóa nhầm.

## Sơ đồ

```mermaid
erDiagram
  users ||--o{ oauth_accounts : has
  users ||--o{ sessions : has
  sessions ||--o{ refresh_tokens : issues
  users ||--o{ links : owns
  slugs ||--o| links : "assigned to"
  links ||--o{ click_events : "receives (FK ghép link_id+user_id)"
  users |o--o{ audit_logs : "actor (nullable)"

  users {
    uuid id PK
    varchar email UK "lowercase"
    text password_hash "NULL = chỉ Google"
    varchar display_name
    enum role "USER | ADMIN"
    timestamptz email_verified_at
    timestamptz password_changed_at
    timestamptz suspended_at
    timestamptz deleted_at "đang chờ purge"
    timestamptz created_at
    timestamptz updated_at
  }
  oauth_accounts {
    uuid id PK
    uuid user_id FK
    enum provider "GOOGLE"
    varchar provider_account_id
    varchar email "ảnh chụp từ provider"
    timestamptz created_at
  }
  sessions {
    uuid id PK
    uuid user_id FK
    varchar browser
    varchar os
    enum device_type
    timestamptz authenticated_at "lần xác thực đầy đủ gần nhất"
    timestamptz last_used_at
    timestamptz expires_at "tuổi tối đa tuyệt đối"
    timestamptz revoked_at
    enum revoked_reason
    timestamptz created_at
  }
  refresh_tokens {
    uuid id PK
    uuid session_id FK
    bytea token_hash UK "SHA-256, 32 byte"
    timestamptz used_at
    timestamptz expires_at "hết hạn khi không hoạt động"
    timestamptz created_at
  }
  slugs {
    varchar slug PK "không bao giờ xóa"
    timestamptz created_at
  }
  links {
    uuid id PK
    uuid user_id FK
    varchar slug UK,FK
    text destination_url
    varchar title
    boolean is_active
    timestamptz expires_at
    text password_hash
    int password_version
    int version
    int click_count "trọn đời"
    timestamptz blocked_at
    varchar blocked_reason
    timestamptz deleted_at
    timestamptz created_at
    timestamptz updated_at
  }
  click_events {
    uuid id PK "UUID v7 = eventId"
    uuid link_id FK
    uuid user_id FK
    timestamptz occurred_at
    boolean is_bot
    bytea visitor_hash "16 byte"
    char country_code "NULL = Unknown"
    varchar city "NULL = Unknown"
    varchar browser
    varchar os
    enum device_type
    varchar referrer_domain "NULL = Direct"
    varchar utm_source
    varchar utm_medium
    varchar utm_campaign
    enum ingest_path "QUEUE | FALLBACK"
  }
  audit_logs {
    uuid id PK
    uuid actor_user_id FK "nullable"
    varchar action
    enum target_type "USER | LINK | SESSION"
    uuid target_id "không FK"
    jsonb metadata
    timestamptz created_at
  }
```

## Enums

| Enum                    | Giá trị                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `user_role`             | `USER`, `ADMIN`                                                                                                                      |
| `oauth_provider`        | `GOOGLE`                                                                                                                             |
| `device_type`           | `DESKTOP`, `MOBILE`, `TABLET`, `OTHER`                                                                                               |
| `ingest_path`           | `QUEUE`, `FALLBACK`                                                                                                                  |
| `session_revoke_reason` | `LOGOUT`, `USER_REVOKED`, `REVOKE_ALL`, `PASSWORD_CHANGED`, `TOKEN_REUSE`, `ACCOUNT_SUSPENDED`, `ACCOUNT_CLAIMED`, `ACCOUNT_DELETED` |
| `audit_target_type`     | `USER`, `LINK`, `SESSION`                                                                                                            |

`browser` và `os` **không** dùng enum: danh sách sẽ mở rộng (Opera, Samsung Internet…). Ứng dụng chuẩn hóa về `varchar(32)` (xem `ANALYTICS-SPECIFICATION.md` §5).

## Bảng chi tiết

### users
| Cột                     | Kiểu         | Null | Default                | Ghi chú                               |
| ----------------------- | ------------ | ---- | ---------------------- | ------------------------------------- |
| id                      | uuid         | NO   |                        | PK                                    |
| email                   | varchar(254) | NO   |                        | UNIQUE, CHECK `email = lower(email)`  |
| password_hash           | text         | YES  |                        | Argon2id; NULL = tài khoản chỉ Google |
| display_name            | varchar(100) | NO   |                        |                                       |
| role                    | user_role    | NO   | `USER`                 | Gán ADMIN chỉ bằng CLI                |
| email_verified_at       | timestamptz  | YES  |                        | Đặt khi xác minh qua Google           |
| password_changed_at     | timestamptz  | YES  |                        | Hiển thị ở trang Security             |
| suspended_at            | timestamptz  | YES  |                        | Lý do khóa lưu trong `audit_logs`     |
| deleted_at              | timestamptz  | YES  |                        | Đánh dấu đang chờ purge               |
| created_at / updated_at | timestamptz  | NO   | `now()` / `@updatedAt` |                                       |

Quy tắc "phải có `password_hash` hoặc ít nhất một `oauth_accounts`" không kiểm tra được bằng CHECK (liên bảng) → kiểm tra ở service (không cho hủy liên kết Google khi chưa có mật khẩu).

### oauth_accounts
| Cột                 | Kiểu           | Null | Ghi chú                                       |
| ------------------- | -------------- | ---- | --------------------------------------------- |
| id                  | uuid           | NO   | PK                                            |
| user_id             | uuid           | NO   | FK → users `CASCADE`                          |
| provider            | oauth_provider | NO   |                                               |
| provider_account_id | varchar(255)   | NO   | `sub` của Google                              |
| email               | varchar(254)   | NO   | Ảnh chụp email phía provider, chỉ để hiển thị |
| created_at          | timestamptz    | NO   |                                               |

UNIQUE `(provider, provider_account_id)`, UNIQUE `(user_id, provider)`.

### sessions
| Cột              | Kiểu                  | Null | Ghi chú                                                                                                                                                                                       |
| ---------------- | --------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id               | uuid                  | NO   | PK, cũng là claim `sid` trong access token                                                                                                                                                    |
| user_id          | uuid                  | NO   | FK → users `CASCADE`                                                                                                                                                                          |
| browser, os      | varchar(32)           | NO   | UA đã parse                                                                                                                                                                                   |
| device_type      | device_type           | NO   |                                                                                                                                                                                               |
| authenticated_at | timestamptz           | NO   | Lần xác thực **đầy đủ** gần nhất (đăng nhập bằng mật khẩu/Google, hoặc `intent=reauth`). Refresh token **không** cập nhật cột này. Dùng cho step-up của user không có mật khẩu (trong 5 phút) |
| last_used_at     | timestamptz           | NO   | Cập nhật mỗi lần refresh                                                                                                                                                                      |
| expires_at       | timestamptz           | NO   | **Tuổi tối đa tuyệt đối** của phiên (`SESSION_MAX_AGE_DAYS`, mặc định 90)                                                                                                                     |
| revoked_at       | timestamptz           | YES  |                                                                                                                                                                                               |
| revoked_reason   | session_revoke_reason | YES  | CHECK `(revoked_at IS NULL) = (revoked_reason IS NULL)`                                                                                                                                       |
| created_at       | timestamptz           | NO   |                                                                                                                                                                                               |

Không lưu IP/IP hash: không có chức năng nào cần.

### refresh_tokens
| Cột        | Kiểu        | Null | Ghi chú                                                                 |
| ---------- | ----------- | ---- | ----------------------------------------------------------------------- |
| id         | uuid        | NO   | PK                                                                      |
| session_id | uuid        | NO   | FK → sessions `CASCADE`                                                 |
| token_hash | bytea       | NO   | UNIQUE, SHA-256 (32 byte), CHECK `octet_length = 32`                    |
| used_at    | timestamptz | YES  | Đặt khi rotate (compare-and-set)                                        |
| expires_at | timestamptz | NO   | **Hết hạn khi không hoạt động** (`REFRESH_TOKEN_TTL_DAYS`, mặc định 30) |
| created_at | timestamptz | NO   |                                                                         |

Một phiên hợp lệ khi: `sessions.revoked_at IS NULL AND sessions.expires_at > now() AND refresh_tokens.expires_at > now()`.

### slugs
| Cột        | Kiểu        | Null | Ghi chú                                        |
| ---------- | ----------- | ---- | ---------------------------------------------- |
| slug       | varchar(50) | NO   | PK, CHECK `slug ~ '^[a-z0-9][a-z0-9-]{2,49}$'` |
| created_at | timestamptz | NO   |                                                |

**Sổ đăng ký slug, không bao giờ xóa.** Tạo link = insert `slugs` + insert `links` trong cùng transaction; trùng PK → 409 (custom) hoặc sinh lại (random). Xóa tài khoản xóa `links` nhưng giữ `slugs` → slug đã in trên QR không bao giờ cấp lại cho người khác (BR-L8). Không có FK sang users.

### links
| Cột                     | Kiểu         | Null | Default | Ghi chú                                                                   |
| ----------------------- | ------------ | ---- | ------- | ------------------------------------------------------------------------- |
| id                      | uuid         | NO   |         | PK                                                                        |
| user_id                 | uuid         | NO   |         | FK → users `CASCADE`                                                      |
| slug                    | varchar(50)  | NO   |         | UNIQUE, FK → slugs `RESTRICT`                                             |
| destination_url         | text         | NO   |         | CHECK `char_length <= 2048`                                               |
| title                   | varchar(255) | YES  |         |                                                                           |
| is_active               | boolean      | NO   | `true`  |                                                                           |
| expires_at              | timestamptz  | YES  |         |                                                                           |
| password_hash           | text         | YES  |         | Argon2id                                                                  |
| password_version        | int          | NO   | `0`     | CHECK `>= 0`; vô hiệu cookie gate khi đổi                                 |
| version                 | int          | NO   | `1`     | CHECK `>= 1`; tăng khi sửa **thuộc tính link** (không tăng khi đếm click) |
| click_count             | int          | NO   | `0`     | CHECK `>= 0`; tổng click **trọn đời**, gồm bot                            |
| blocked_at              | timestamptz  | YES  |         | Admin khóa                                                                |
| blocked_reason          | varchar(500) | YES  |         | CHECK `(blocked_at IS NULL) = (blocked_reason IS NULL)`                   |
| deleted_at              | timestamptz  | YES  |         | Soft delete                                                               |
| created_at / updated_at | timestamptz  | NO   |         |                                                                           |

UNIQUE `(id, user_id)`: đích của FK ghép từ `click_events`.

`click_count` sau 13 tháng sẽ lớn hơn số event còn lại (retention xóa event cũ, bộ đếm giữ nguyên). UI ghi rõ "tổng click từ khi tạo".

### click_events
| Cột                                    | Kiểu         | Null | Default | Ghi chú                                                                                  |
| -------------------------------------- | ------------ | ---- | ------- | ---------------------------------------------------------------------------------------- |
| id                                     | uuid         | NO   |         | PK = eventId, **UUID v7** sinh tại redirect                                              |
| link_id                                | uuid         | NO   |         | FK ghép                                                                                  |
| user_id                                | uuid         | NO   |         | FK ghép                                                                                  |
| occurred_at                            | timestamptz  | NO   |         | Thời điểm redirect (đồng hồ API), không phải thời điểm xử lý                             |
| is_bot                                 | boolean      | NO   |         |                                                                                          |
| visitor_hash                           | bytea        | NO   |         | 16 byte đầu của HMAC-SHA256, CHECK `octet_length = 16`                                   |
| country_code                           | char(2)      | YES  |         | ISO 3166-1 alpha-2; NULL = Unknown. Tên quốc gia suy ra ở ứng dụng (`Intl.DisplayNames`) |
| city                                   | varchar(100) | YES  |         | NULL = Unknown                                                                           |
| browser, os                            | varchar(32)  | NO   |         | Đã chuẩn hóa                                                                             |
| device_type                            | device_type  | NO   |         |                                                                                          |
| referrer_domain                        | varchar(253) | YES  |         | NULL = Direct; `(unknown)` = header không parse được                                     |
| utm_source / utm_medium / utm_campaign | varchar(100) | YES  |         |                                                                                          |
| ingest_path                            | ingest_path  | NO   | `QUEUE` | `FALLBACK` = ghi trực tiếp khi queue lỗi (không có GeoIP)                                |

FK ghép `(link_id, user_id)` → `links(id, user_id)` `ON DELETE CASCADE`. **Không** có FK riêng `user_id → users`: user bị xóa → links bị xóa → events bị xóa theo; FK ghép bảo đảm `user_id` luôn đúng là chủ của link.

### audit_logs
| Cột           | Kiểu              | Null | Ghi chú                                                                                                  |
| ------------- | ----------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| id            | uuid              | NO   | PK                                                                                                       |
| actor_user_id | uuid              | YES  | FK → users `SET NULL`; NULL = hệ thống hoặc user đã xóa                                                  |
| action        | varchar(64)       | NO   | Ví dụ `admin.link_block`                                                                                 |
| target_type   | audit_target_type | YES  |                                                                                                          |
| target_id     | uuid              | YES  | **Không FK**: log phải còn sau khi đối tượng bị xóa. CHECK `(target_type IS NULL) = (target_id IS NULL)` |
| metadata      | jsonb             | NO   | Default `'{}'`. Service chỉ ghi các key nằm trong allowlist, không bao giờ chứa secret                   |
| created_at    | timestamptz       | NO   |                                                                                                          |

## Quan hệ

| Quan hệ                   | Cardinality                      | FK nằm ở                        | ON DELETE |
| ------------------------- | -------------------------------- | ------------------------------- | --------- |
| users → oauth_accounts    | 1 : 0..N (tối đa 1 mỗi provider) | oauth_accounts.user_id          | CASCADE   |
| users → sessions          | 1 : 0..N                         | sessions.user_id                | CASCADE   |
| sessions → refresh_tokens | 1 : 0..N                         | refresh_tokens.session_id       | CASCADE   |
| users → links             | 1 : 0..N                         | links.user_id                   | CASCADE   |
| slugs → links             | 1 : 0..1                         | links.slug                      | RESTRICT  |
| links → click_events      | 1 : 0..N                         | click_events.(link_id, user_id) | CASCADE   |
| users → audit_logs        | 0..1 : 0..N                      | audit_logs.actor_user_id        | SET NULL  |

Không có quan hệ 1:1 hay N:N. ON UPDATE không áp dụng (khóa chính không bao giờ thay đổi).

## Indexes

| Index                                                                   | Loại         | Phục vụ                               | Chi phí ghi        |
| ----------------------------------------------------------------------- | ------------ | ------------------------------------- | ------------------ |
| `links(slug)`                                                           | unique btree | Redirect (sau cache Redis)            | Thấp — bảng ít ghi |
| `links(user_id, created_at)`                                            | btree        | Danh sách link; cũng phủ FK `user_id` | Thấp               |
| `links(id, user_id)`                                                    | unique btree | Đích của FK ghép                      | Thấp               |
| `click_events(link_id, occurred_at)`                                    | btree        | Analytics 1 link; phủ FK ghép         | Trung bình         |
| `click_events(user_id, occurred_at)`                                    | btree        | Dashboard tổng                        | Trung bình         |
| `click_events(occurred_at)`                                             | **BRIN**     | Job retention                         | Gần 0              |
| `sessions(user_id, revoked_at)`                                         | btree        | Liệt kê phiên                         | Thấp               |
| `refresh_tokens(token_hash)`                                            | unique btree | Refresh                               | Thấp               |
| `refresh_tokens(session_id)`                                            | btree        | Thu hồi theo phiên                    | Thấp               |
| `oauth_accounts(provider, provider_account_id)` / `(user_id, provider)` | unique       | Đăng nhập Google; phủ FK              | Thấp               |
| `audit_logs(actor_user_id, created_at)`                                 | btree        | Lịch sử bảo mật                       | Thấp               |
| `audit_logs(created_at)`                                                | **BRIN**     | Retention                             | Gần 0              |

Mỗi click ghi: PK + 2 btree + 1 BRIN. **Không** tạo index cho country/browser/OS/device: truy vấn luôn lọc theo link/user + thời gian trước, index riêng chỉ làm chậm ghi.

## Dữ liệu lặp lại có chủ đích (denormalization)

| Cột                    | Bảo đảm nhất quán bằng                                                                | Lợi ích                                      |
| ---------------------- | ------------------------------------------------------------------------------------- | -------------------------------------------- |
| `click_events.user_id` | FK ghép `(link_id, user_id)`                                                          | Dashboard tổng không JOIN                    |
| `links.click_count`    | Worker tăng theo lô trong transaction insert event; chỉ đếm event thực sự được insert | Sắp xếp theo click không quét `click_events` |

## Vận hành dữ liệu

- **Tăng `click_count`**: worker gom event theo lô, sau khi insert (`ON CONFLICT DO NOTHING ... RETURNING link_id`) chạy `UPDATE links SET click_count = click_count + n WHERE id = ...` bằng SQL thuần — **không** đụng `version`, `updated_at`. Tránh tranh chấp khóa dòng khi link viral.
- **Xóa tài khoản (bất đồng bộ)**: đặt `users.deleted_at`, thu hồi mọi phiên, xóa cache link → đăng nhập và redirect bị chặn ngay. Job worker xóa `click_events` theo lô 10.000 dòng, sau đó xóa `users` (cascade phần còn lại). `slugs` giữ nguyên.
- **Retention**: `click_events` 395 ngày (`CLICK_RETENTION_DAYS`), xóa theo lô qua BRIN. `refresh_tokens` hết hạn > 30 ngày và `sessions` hết hạn/thu hồi > 30 ngày bị xóa. `audit_logs` 1 năm.

## Ước tính dung lượng

~110 byte/dòng `click_events` + ~80 byte index. 10 triệu click/tháng ≈ 2 GB/tháng ≈ 25 GB cho 13 tháng — phù hợp một PostgreSQL trên VPS.

## Lộ trình mở rộng (chưa làm)

| Thay đổi                                                            | Điều kiện kích hoạt                     |
| ------------------------------------------------------------------- | --------------------------------------- |
| Bảng tổng hợp `link_daily_stats`                                    | p95 API analytics > 500 ms              |
| Partition `click_events` theo tháng (PK thành `(id, occurred_at)`)  | > ~100 triệu dòng                       |
| Index `pg_trgm` cho tìm kiếm link                                   | Tìm kiếm chậm                           |
| Partial index `links(user_id, created_at) WHERE deleted_at IS NULL` | Nhiều link đã xóa làm chậm danh sách    |
| Row-Level Security                                                  | Có nhiều client truy cập DB trực tiếp   |
| Cột `click_events.source` (LINK/QR)                                 | Khi sản phẩm cần phân biệt lượt quét QR |

## Thiết kế đã cân nhắc và loại bỏ

- **`StepUpChallenge`**: step-up token là JWT ngắn hạn + `jti` one-time trong Redis.
- **`QRCode`**: QR sinh lại được từ short URL.
- **`ReservedSlug`**: danh sách reserved là hằng số trong code. (Khác `slugs`: `slugs` là sổ đăng ký slug đã cấp.)
- **Cột `country`**: suy ra từ `country_code`.
- **`sessions.ip_hash`**: không có chức năng sử dụng.
