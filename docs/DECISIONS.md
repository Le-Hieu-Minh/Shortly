# Architecture Decision Records

Mỗi quyết định: bối cảnh → quyết định → lý do → phương án đã cân nhắc → trade-off.

## ADR-001 — Modular Monolith, 2 process (API + Worker)
- **Quyết định**: Một codebase backend, chạy API và Worker là 2 entrypoint.
- **Lý do**: Đội nhỏ, chưa có nhu cầu scale độc lập từng domain; worker tách để redirect không chờ analytics.
- **Thay thế**: Microservices (quá phức tạp), xử lý analytics đồng bộ trong redirect (làm chậm redirect).
- **Trade-off**: Deploy chung phiên bản; ranh giới module phải giữ bằng kỷ luật code.

## ADR-002 — npm workspaces
- **Lý do**: npm có sẵn; pnpm chưa cài. Chỉ 2 package, không cần tool monorepo.

## ADR-003 — Express 5
- **Lý do**: Express theo yêu cầu stack; v5 tự bắt lỗi từ async handler, bỏ được wrapper `asyncHandler`.

## ADR-004 — Refresh token opaque + SHA-256, không dùng JWT
- **Quyết định**: Refresh token là chuỗi ngẫu nhiên 256-bit; DB lưu SHA-256.
- **Lý do**: Refresh token luôn phải tra DB để rotation/revocation → JWT không mang lại lợi ích, chỉ thêm secret. Token entropy cao nên SHA-256 đủ (Argon2 dành cho mật khẩu entropy thấp).
- **Hệ quả**: Bỏ biến `JWT_REFRESH_SECRET` khỏi master prompt.

## ADR-005 — Access token trong memory + Zustand
- **Lý do**: Tránh lưu token trong localStorage (XSS). Zustand là global client state duy nhất cần thiết (auth). Server state dùng TanStack Query.

## ADR-006 — Thu hồi access token qua Redis denylist theo session
- **Lý do**: JWT 15 phút không tự thu hồi được; denylist `revoked-session:<sid>` TTL 15 phút rẻ hơn tra DB mỗi request.

## ADR-007 — Step-up bằng JWT ngắn hạn + jti one-time trong Redis
- **Thay thế**: Bảng `StepUpChallenge` — không cần vì dữ liệu chỉ sống 5 phút.

## ADR-008 — Slug lowercase `[a-z0-9]`, soft delete không tái sử dụng slug
- **Lý do**: Tránh nhầm lẫn khi đọc/gõ link; slug cũ có thể đã in trên QR → cấp lại cho người khác là rủi ro phishing.
- **Trade-off**: Không gian slug 36^7 ≈ 7.8×10^10 vẫn dư thừa; xử lý va chạm bằng unique constraint + retry.

## ADR-009 — Redirect chạy trong API, password gate render server-side
- **Lý do**: Redirect cần nhanh, không phụ thuộc SPA. Gate là trang HTML tối giản, không JS.

## ADR-010 — Redis cache link có version, kiểm tra expiration mỗi request _(sửa đổi sau review kiến trúc)_
- **Lý do**: Giảm truy vấn DB ở hot path; expiration so sánh với `now` nên cache không bao giờ phục vụ link đã hết hạn.
- **Vấn đề của bản đầu**: "xóa cache sau commit" có race — request đọc DB cũ có thể ghi lại cache sau khi đã xóa, làm link vừa tắt vẫn redirect tới hết TTL.
- **Quyết định**: `Link.version` tăng mỗi lần ghi; service ghi đè cache bằng bản mới sau commit; ghi cache dùng Lua set-if-newer. TTL giảm từ 300s xuống 60s làm lớp bảo vệ thứ hai.
- **Thay thế đã cân nhắc**: delayed double-delete (vẫn có cửa sổ race), không cache (DB chịu toàn bộ tải redirect).

## ADR-011 — Click ingest: BullMQ + fallback ghi DB (enrich nhẹ)
- **Lý do**: Redirect không chờ analytics; retry & idempotency bằng `jobId = eventId`. Fallback tránh mất dữ liệu khi Redis lỗi.
- **Sửa đổi**: fallback trong API không làm GeoIP (tránh nạp ~100MB mmdb vào mỗi API instance); event đánh dấu `ingestPath = FALLBACK`.

## ADR-012 — Chưa dùng bảng rollup analytics; thêm bộ đếm `Link.clickCount`
- **Lý do**: Index composite đủ cho truy vấn theo khoảng thời gian; rollup thêm độ phức tạp (đồng bộ, backfill). Sẽ thêm khi benchmark chứng minh cần.
- **Bổ sung**: sắp xếp danh sách link theo click cần tổng của mọi link trong mỗi trang → dùng bộ đếm denormalize, tăng trong cùng transaction insert event.

## ADR-013 — `ua-parser-js` v1 (MIT) thay vì v2 (AGPL)
- **Lý do**: Giấy phép AGPL của v2 không phù hợp sản phẩm SaaS đóng.

## ADR-014 — GeoIP qua interface + file mmdb (DB-IP Lite khuyến nghị)
- **Lý do**: Không gọi API ngoài ở hot path; DB-IP Lite CC BY 4.0 không cần tài khoản; có thể đổi sang MaxMind không sửa nghiệp vụ.

## ADR-015 — OpenAPI sinh từ Zod
- **Lý do**: Một nguồn sự thật cho validation và tài liệu API (`@asteasolutions/zod-to-openapi`).

## ADR-016 — QR sinh theo yêu cầu, không lưu file
- **Lý do**: QR là hàm thuần của short URL; package `qrcode` nhanh. Không cần storage.

## ADR-017 — Unique visitor theo ngày bằng HMAC xoay khóa
- **Lý do**: Cân bằng giữa độ hữu ích và privacy; không lưu IP. Xem `ANALYTICS-SPECIFICATION.md`.

## ADR-018 — Test với Postgres/Redis thật
- **Lý do**: Integration test phải phát hiện lỗi constraint, transaction, query thực tế. Dùng container `postgres-test` riêng (port 5433) và Redis DB index 1.

## ADR-019 — Chống pre-account hijacking: Google thắng tài khoản chưa xác minh
- **Bối cảnh**: MVP chưa xác minh email khi đăng ký bằng mật khẩu.
- **Quyết định**: Google login với email trùng tài khoản chưa xác minh → claim tài khoản, xóa password, thu hồi phiên. Tài khoản đã xác minh → bắt buộc liên kết thủ công.
- **Thay thế**: luôn từ chối (kẻ đăng ký trước chặn được nạn nhân), luôn auto-link (kẻ đăng ký trước giữ được mật khẩu và truy cập chung).

## ADR-020 — Cửa sổ ân hạn 10s cho refresh token reuse
- **Lý do**: Ân hạn 0s gây đăng xuất oan khi nhiều tab/mạng chập chờn. 10s chỉ từ chối, không thu hồi; quá 10s mới coi là reuse.
- **Trade-off**: Kẻ tấn công dùng token trong 10s đầu sẽ không kích hoạt thu hồi — nhưng cũng không nhận được token mới (compare-and-set).

## ADR-021 — Redis failure modes định nghĩa theo từng vai trò
- **Lý do**: Redis là phụ thuộc chung của nhiều chức năng; mỗi chức năng chọn fail-open hoặc fail-closed theo mức rủi ro (bảng trong `ARCHITECTURE.md` §6).

## ADR-022 — Vai trò ADMIN tối thiểu + blocklist domain
- **Lý do**: Dịch vụ rút gọn link công khai sẽ bị dùng cho phishing; cần cách khóa link/user của người khác. Gán ADMIN bằng CLI, không có API tự nâng quyền.
- **Thay thế**: chỉ blocklist (không xử lý được link đã tạo), sửa DB tay (không audit).

## ADR-023 — Metrics bằng prom-client
- **Lý do**: Yêu cầu theo dõi ingest thất bại và độ trễ redirect cần số liệu, không chỉ log. `/metrics` chỉ mở nội bộ.

## ADR-024 — API cùng origin với app qua Nginx
- **Lý do**: Bỏ CORS và cookie cross-site; refresh cookie first-party `SameSite=Strict`. Short domain tách riêng, chỉ phục vụ redirect.

## ADR-025 — Rate limit redirect 3000/phút/IP
- **Lý do**: CGNAT di động khiến nhiều người dùng chung IP; giới hạn thấp chặn nhầm link viral. DDoS tầng mạng giao cho Cloudflare.

## ADR-026 — Phiên bản thư viện
- Prisma **7.10.1** (pin; tag `latest` trên npm đang trỏ vào 8.0 RC). Prisma 7 bắt buộc driver adapter (`@prisma/adapter-pg`) và `prisma.config.ts`.
- TypeScript **6.0.x** (`typescript-eslint` chưa hỗ trợ TS 7).
- Các major mới (Vite 8, Vitest 5, ESLint 10, React Router 8, Zod 4) được chấp nhận cho dự án mới; pin chính xác bằng `package-lock.json`.
- React Router dùng chế độ declarative/data router, không dùng framework mode (dashboard không cần SSR).

## ADR-027 — Sổ đăng ký `slugs` không bao giờ xóa _(review ERD, CRITICAL)_
- **Vấn đề**: Xóa tài khoản xóa cứng `links` → slug được giải phóng, phá BR-L8; QR đã in có thể bị người khác chiếm để phishing.
- **Quyết định**: Bảng `slugs(slug PK)`; `links.slug` FK → `slugs` `RESTRICT`; tạo link insert cả hai trong một transaction; xóa tài khoản không đụng `slugs`.
- **Thay thế**: giữ dòng `links` ẩn danh khi xóa tài khoản (phải cho `user_id` nullable, làm yếu ràng buộc sở hữu ở mọi truy vấn); bảng `retired_slugs` kiểm tra bằng code (có race, không có ràng buộc DB).
- **Chi phí**: một bảng nhỏ + một insert mỗi lần tạo link.

## ADR-028 — FK ghép `click_events(link_id, user_id)` → `links(id, user_id)`
- **Lý do**: `user_id` lặp lại để dashboard không cần JOIN, nhưng phải được DB bảo đảm khớp với chủ link; nếu lệch là rò rỉ analytics giữa các user. Bỏ FK riêng `user_id → users` vì đã thừa.

## ADR-029 — Quy ước Prisma ↔ PostgreSQL
- Bảng/cột snake_case qua `@@map`/`@map` (SQL thuần của analytics không phải bọc ngoặc kép).
- `@db.Timestamptz(6)` cho mọi `DateTime`, `@db.Uuid` cho mọi id (mặc định của Prisma là `timestamp(3)` và `text`).
- CHECK constraint viết bằng SQL trong migration (`--create-only`), có comment `-- manual:`.

## ADR-030 — `click_count` là `int`, tăng theo lô
- `BigInt` của Prisma làm `JSON.stringify` ném lỗi; `int` (2,1 tỷ) đủ cho một link.
- Worker gom event và tăng `+ n` bằng SQL thuần, không đụng `version`/`updated_at` → tránh tranh chấp khóa dòng và tránh ghi lại cache liên tục.

## ADR-031 — Tối ưu dòng `click_events`
- UUID v7 cho PK (ghi tuần tự, index không bị phân mảnh).
- `visitor_hash` `bytea` 16 byte thay cho chuỗi hex 64 ký tự.
- Bỏ `country` (suy ra từ `country_code`, chuẩn 3NF); giá trị không xác định là `NULL`.
- `device_type` enum; `browser`/`os` `varchar(32)` (danh sách sẽ mở rộng).
- Referrer không parse được: `"(unknown)"` — không thể trùng hostname thật.

## ADR-032 — BRIN cho cột thời gian dùng cho retention
- `click_events(occurred_at)` và `audit_logs(created_at)`: dữ liệu ghi theo thứ tự thời gian, BRIN chỉ vài KB và gần như không tốn chi phí ghi. Không tạo index cho country/browser/OS/device.

## ADR-033 — Xóa tài khoản bất đồng bộ (`users.deleted_at`)
- **Lý do**: Cascade hàng triệu click event trong một transaction gây khóa lâu và timeout. Đánh dấu → chặn ngay → worker purge theo lô.

## ADR-034 — `audit_logs` tách actor/target
- `actor_user_id` (FK `SET NULL`) + `target_type`/`target_id` (không FK). Biểu diễn được "admin A khóa user B" và log còn nguyên sau khi đối tượng bị xóa.

## ADR-035 — Bỏ `sessions.ip_hash`; định nghĩa rõ hai loại hạn
- Không có chức năng dùng IP hash → bỏ (thu thập tối thiểu).
- `sessions.expires_at` = tuổi tối đa tuyệt đối (90 ngày); `refresh_tokens.expires_at` = hết hạn khi không hoạt động (30 ngày). `revoked_reason` là enum.

## ADR-036 — Giả định đã chốt khi review ERD
- Giữ `users.password_changed_at` để trang Security hiển thị "đổi mật khẩu lần cuối".
- Chưa phân biệt lượt quét QR với lượt click (không có trong yêu cầu gốc) → đưa vào roadmap; schema sẵn sàng thêm cột `click_events.source` sau.

## ADR-037 — Step-up cho user không có mật khẩu qua `sessions.authenticated_at` _(review API, HIGH)_
- **Vấn đề**: `/security/step-up` bắt buộc mật khẩu → user chỉ có Google không xóa được tài khoản/đăng xuất tất cả (vi phạm BR-A3).
- **Quyết định**: `{ scope, password? }`; user không mật khẩu được cấp token nếu phiên xác thực đầy đủ trong 5 phút, nếu không → `REAUTH_REQUIRED` → `GET /auth/google?intent=reauth` cập nhật `authenticated_at` của phiên hiện tại.
- **Thay thế**: trả step-up token qua URL sau callback (lộ token trong history/log); bắt user Google đặt mật khẩu (trải nghiệm kém).

## ADR-038 — Đổi mật khẩu: `PUT /users/me/password`, không step-up khi có mật khẩu
- `currentPassword` đã là bước xác minh lại; step-up + currentPassword là dư thừa. Step-up `password:set` chỉ cho user Google đặt mật khẩu lần đầu.

## ADR-039 — HEAD không ghi click
- Express map HEAD vào route GET; bot preview dùng HEAD → làm phình số liệu.

## ADR-040 — Gộp các PATCH của link, bỏ `/links/:id/analytics`
- `PATCH /links/:id` nhận `isActive`, `expiresAt`; chỉ giữ `/links/:id/password` riêng (ghi-không-đọc, có audit). Analytics một link dùng `/analytics/*?linkId=` (một nơi kiểm tra quyền).

## ADR-041 — `/analytics/breakdown?dimension=` thay 4 endpoint riêng
- Một kiểu response cho mọi chiều; thêm chiều mới không cần endpoint mới; `limit` + `otherClicks` chặn payload lớn (city). `dimension` map qua whitelist thành cột SQL.

## ADR-042 — Quy ước thời gian analytics
- `[from, to)` nửa mở, ISO có offset bắt buộc, `tz` IANA cho bucket, tuần ISO, điền bucket trống, giới hạn 366 ngày / 14 ngày cho `hour`.

## ADR-043 — Cursor pagination cho `/analytics/events`
- Offset trên bảng lớn nhất quét toàn bộ dòng phía trước; UUID v7 tăng theo thời gian nên dùng `id` làm cursor. `/links` giữ offset (mỗi user ít link, cần `total` để hiển thị số trang).

## ADR-044 — Response format giữ `{ data, meta }` / `{ error }`, thêm `requestId`
- Không thêm `success`/`message`: HTTP status đã cho biết thành công; `message` ở response thành công không có ai dùng. `requestId` để đối chiếu log.

## ADR-045 — `REFRESH_RACE` dùng 409
- 401 thường bị frontend hiểu là đăng xuất; race giữa các tab không phải lỗi xác thực.

## ADR-046 — Quyết định nghiệp vụ chốt trong review API
- Không chuyển tiếp query string của visitor sang URL đích (MVP).
- Click của link đã xóa vẫn tính trong analytics lịch sử; top-links đánh dấu `deleted`.
- Slug không đổi được sau khi tạo.
- Đăng ký trả `409 EMAIL_TAKEN` (rủi ro dò email được chấp nhận đến khi có xác minh email).

## ADR-047 — Quyết định kỹ thuật khi dựng nền tảng (Phase 3)
- **Request id** sinh bởi `genReqId` của pino-http (dùng lại `X-Request-Id` hợp lệ từ proxy, nếu không thì UUID), trả về ở header `X-Request-Id` và trong mọi body lỗi. Không có middleware request-id riêng để tránh hai nguồn `req.id`.
- **Redis client chung** tắt offline queue (`enableOfflineQueue: false`): lệnh thất bại ngay khi mất kết nối thay vì chờ, để áp dụng được bảng Redis failure modes (fallback DB / fail-closed). Hệ quả: vài trăm ms đầu sau khởi động `/health` có thể báo `degraded` cho đến khi kết nối xong. Kết nối BullMQ tách riêng (`maxRetriesPerRequest: null` theo yêu cầu của BullMQ).
- **`/metrics`** khi đặt `METRICS_TOKEN` mà token sai trả `404` (không lộ sự tồn tại của endpoint); so sánh token bằng `timingSafeEqual`.
- **Worker** chưa có handler (Phase 6): job lạ bị đánh dấu `UnrecoverableError` → vào failed set, không retry, không mất dấu.
- **Không dùng CORS middleware**: API cùng origin với app (ADR-024); dev dùng Vite proxy.
- **Prisma 7 generator `prisma-client`** sinh code vào `backend/src/generated/prisma` (ESM, import `.js`), không commit (đã có trong `.prettierignore`; được sinh lại ở `postinstall`). `prisma.config.ts` chỉ khai báo `datasource` khi có `DATABASE_URL` để `prisma generate` chạy được không cần DB.
- **Test env**: giá trị cấu hình cho test đặt trong `backend/vitest.config.ts` (fixture local, không phải secret); không tạo file `.env` thật.

## ADR-048 — Pin `jsdom@^29` (override ở root)
- `jsdom@31` (và `undici@8` đi kèm) yêu cầu Node ≥ 22.22, trong khi môi trường dev hiện tại là Node 22.13 và `engines` của dự án là `>=22`. `vitest` cài `jsdom` như peer ở root nên cần cả `overrides` lẫn devDependency ở root để chỉ có một bản 29.
- Gỡ pin khi toàn bộ môi trường (dev, CI, production) lên Node ≥ 22.22.

## ADR-049 — Hạ tầng xác thực dùng chung (Phase 4, công việc 1)
- **`:id` sai định dạng → 404 ở mọi route**: `validate({ params })` trả `404 NOT_FOUND` khi params không hợp lệ (mọi path param của API là UUID). Body/query sai vẫn là `400 VALIDATION_ERROR`.
- **Vị trí code**: token, Argon2id, denylist phiên nằm ở `common/security/` vì middleware trong `common/` cần chúng và `common` không được import module nghiệp vụ. Module `sessions` (công việc 3) gọi `markSessionRevoked` sau khi commit.
- **Ghi denylist thất bại không rollback thu hồi**: `markSessionRevoked` trả `false` + log khi Redis lỗi. Thu hồi trong DB vẫn chặn refresh; access token còn hạn (≤ 15 phút) chưa bị chặn ngay. Kiểm tra denylist khi Redis lỗi thì fail-closed về DB (ARCHITECTURE §6).
- **Step-up one-time**: `jti` bị tiêu thụ ngay khi qua `requireStepUp`, kể cả khi handler phía sau lỗi (người dùng xin token mới). Token bị từ chối vì sai user/phiên/scope thì **không** bị tiêu thụ, để kẻ khác không đốt được token của nạn nhân.
- **Rate limit**: `express-rate-limit` + `rate-limit-redis`, bọc store để lỗi Redis thành `503` (fail-closed) thay vì 500; fail-open dùng `passOnStoreError`. Script Lua nạp lại ở lần gọi đầu nếu Redis chưa sẵn sàng lúc khởi động. Key IP dùng `ipKeyGenerator` (gom IPv6 theo /56). `POST /auth/refresh` fail-open: refresh token 256 bit không brute force được, Redis lỗi không được đăng xuất mọi người.
- **CSRF**: thiếu `Origin` bị từ chối (không dùng `Referer` thay thế).
- **Thay thế đã cân nhắc**: middleware rate limit tự viết bằng `INCR`/`PEXPIRE` (thêm code phải tự kiểm thử, thư viện đã có trong stack).

## ADR-050 — Đổi `argon2` sang `@node-rs/argon2`
- **Bối cảnh**: `argon2@0.45.2` (và `0.45.3`, cùng binary) segfault ngay khi `require` trên máy dev Windows 11 / Node 22.13.1 (`0xC0000005`, prebuild `win32-x64`). Máy không có Visual Studio C++ Build Tools để build từ source.
- **Quyết định**: dùng `@node-rs/argon2@^2.2.2` (Rust + napi-rs, MIT, có prebuild cho Windows/Linux/macOS). Cùng thuật toán Argon2id và cùng tham số (m=19456, t=2, p=1); hash lưu dạng PHC chuẩn nên tương thích qua lại giữa hai thư viện. Chưa có dữ liệu thật nên không cần migrate hash.
- **Lưu ý code**: enum `Algorithm` là `const enum` (không dùng được với `verbatimModuleSyntax`) → không truyền `algorithm`, dựa vào mặc định Argon2id; test khẳng định tiền tố `$argon2id$v=19$m=19456,t=2,p=1$`.
- **Thay thế đã cân nhắc**: cài Build Tools rồi build `argon2` từ source (bắt mọi máy dev cài vài GB); `hash-wasm` (WASM thuần, chậm hơn native, tăng độ trễ login).

## Dependency log

| Package | Mục đích | Thay thế đã cân nhắc |
|---|---|---|
| express@5 | HTTP framework | Fastify (nhanh hơn nhưng lệch stack đã chọn) |
| @prisma/client, prisma | ORM | Drizzle, Kysely |
| zod | Validation | Joi, Yup |
| ioredis | Redis client (BullMQ yêu cầu) | node-redis |
| bullmq | Queue | pg-boss |
| @node-rs/argon2 | Hash password Argon2id (thay `argon2` từ 2026-12-14, ADR-050) | bcrypt (yếu hơn với GPU); `argon2` (prebuild Windows crash); `hash-wasm` (chậm hơn) |
| jose | JWT | jsonwebtoken (không ESM-first) |
| openid-client | Google OIDC | passport-google-oauth20 (không kiểm tra nonce/PKCE đầy đủ) |
| pino, pino-http | Logging | winston |
| helmet, cors, cookie-parser | HTTP security | — |
| express-rate-limit, rate-limit-redis | Rate limit | tự viết |
| ua-parser-js@1, isbot | UA parse, bot | — |
| maxmind | Đọc mmdb | @maxmind/geoip2-node |
| qrcode | Sinh QR | — |
| @asteasolutions/zod-to-openapi, swagger-ui-express | API docs | viết tay YAML |
| vitest, supertest | Test | jest |
| prom-client | Metrics Prometheus | OpenTelemetry (nặng hơn cần thiết cho MVP) |
| uuid | Sinh UUID v7 cho click event (Node `crypto` chỉ có v4) | Tự viết (dễ sai) |
| eslint-plugin-import-x | Rule `import-x/no-cycle` kiểm tra quy tắc phụ thuộc module | madge (chạy riêng, không tích hợp lint) |
| prettier (root) | Format theo `.prettierrc` | — |
| react, react-dom, react-router | UI + routing (data router, không framework mode) | — (đã chốt trong stack) |
| @tanstack/react-query, axios | Server state, HTTP client | SWR, fetch thuần |
| vite, @vitejs/plugin-react, tailwindcss, @tailwindcss/vite | Build + CSS | — (đã chốt trong stack) |
| @testing-library/react, @testing-library/jest-dom, jsdom@29 | Test component | happy-dom (khác hành vi DOM ở một số API) |
| eslint-plugin-react-hooks, eslint-plugin-react-refresh | Lint quy tắc hooks / HMR | — |
| (chưa cài) react-hook-form, recharts, zustand | Đã chốt trong stack, cài khi có màn hình dùng (Phase 4/8) | — |
