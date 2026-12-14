# Testing

> Trạng thái: có test nền tảng của Phase 3 (env, error handler, health, wiring). Các case trong ma trận thuộc Phase 4+ nên vẫn "Chưa có". Cột "Trạng thái" được cập nhật bằng kết quả chạy thật.

## 1. Chiến lược

| Loại | Phạm vi | Công cụ | Môi trường |
|---|---|---|---|
| Unit | Hàm thuần: slug, URL policy, `computeLinkStatus`, bot/UA/referrer parsing, visitor hash, bucket thời gian, mapping lỗi | Vitest | Không cần DB |
| Integration | API qua HTTP (supertest) → service → PostgreSQL/Redis thật; worker xử lý job | Vitest + supertest | `postgres-test` (5433), Redis DB 1 |
| Security | IDOR, brute force, CSRF, token reuse, URL độc hại, mass assignment — viết như integration test | Vitest + supertest | như trên |
| Frontend | Hook và component quan trọng (form, trạng thái loading/empty/error, interceptor refresh) | Vitest + Testing Library | jsdom |
| Performance | Redirect latency, truy vấn analytics, throughput worker | k6, `EXPLAIN ANALYZE` | Local Docker, dữ liệu seed đánh dấu test |

Nguyên tắc (chi tiết trong `.claude/rules/quality/testing.md`): không mock business logic/DB trong integration; chỉ giả lập ranh giới ngoài (Google OIDC, file GeoIP, đồng hồ); không sửa test để che bug; mỗi endpoint có `:id`/`linkId` có test IDOR.

## 2. Lệnh

| Lệnh | Mục đích | Trạng thái |
|---|---|---|
| `docker compose up -d` | Khởi động postgres, postgres-test, redis | Có |
| `npm run test -w backend` | Toàn bộ test backend | Có (cần DB test đã migrate: xem README) |
| `npm run test:unit -w backend` | Chỉ unit | Có |
| `npm run test -w frontend` | Test frontend (jsdom) | Có |
| `npm test` (gốc) | Mọi workspace | Có |
| `k6 run perf/redirect.js` | Benchmark redirect | Chưa có (Phase 9) |

## 3. Ma trận test bắt buộc

Ưu tiên: **P0** bắt buộc trước khi feature DONE · **P1** trước khi deploy · **P2** Phase 9.

| ID | Module | Case | Loại | Ưu tiên | Trạng thái |
|---|---|---|---|---|---|
| T-L1 | Links | User B đọc/sửa/xóa/xem analytics/tải QR link của A → 404 | Integration | P0 | Chưa có |
| T-L2 | Links | Slug trùng → 409; reserved/sai định dạng → 400; 2 request tạo cùng slug đồng thời → 1 thành công, 1 409 | Integration | P0 | Chưa có |
| T-L3 | Links | URL `javascript:`, `data:`, `file:`, localhost, 10.x, `[::1]`, URL có credentials, domain bị chặn, domain chính mình → 400 | Unit + Integration | P0 | Chưa có |
| T-L4 | Links | Body có `userId`/`clickCount`/`slug` khi PATCH → 400 | Integration | P0 | Chưa có |
| T-L5 | Links | Xóa link → slug không tạo lại được (409) | Integration | P0 | Chưa có |
| T-R1 | Redirect | Không tồn tại → 404; tắt → 404; hết hạn → 410; bị khóa → 451; đã xóa → 404; `/ABC/` → redirect như `/abc` | Integration | P0 | Chưa có |
| T-R2 | Redirect | Link vừa bị tắt không redirect ở request kế tiếp, kể cả khi cache có bản cũ (AC11) | Integration | P0 | Chưa có |
| T-R3 | Redirect | `HEAD` không tạo click; `GET` tạo đúng 1 click | Integration | P0 | Chưa có |
| T-R4 | Redirect | Gate: sai mật khẩu không redirect, không click; > 5 lần → 429; đúng → cookie + 303; đổi mật khẩu → cookie cũ mất hiệu lực | Integration | P0 | Chưa có |
| T-R5 | Redirect | Redis down → redirect vẫn 302 (đọc DB), click đi đường fallback | Integration | P1 | Chưa có |
| T-A1 | Auth | Refresh token dùng lại > 10s → phiên bị thu hồi; ≤ 10s → 409, phiên còn | Integration | P0 | Chưa có |
| T-A2 | Auth | Access token hết hạn → `TOKEN_EXPIRED`; phiên bị thu hồi → `SESSION_REVOKED` ngay | Integration | P0 | Một phần: mức middleware (`require-auth.test.ts`, `auth-redis-down.test.ts`). Chờ endpoint logout/thu hồi phiên (công việc 2–3) |
| T-A3 | Auth | Login sai → `INVALID_CREDENTIALS` giống nhau với email có/không tồn tại; vượt limit → 429 | Integration | P1 | Chưa có |
| T-A4 | Auth | Endpoint cookie thiếu `Origin`/`X-Requested-With` → 403 `CSRF_REJECTED` | Integration | P1 | Một phần: mức middleware (`csrf.test.ts`). Chờ gắn vào `/auth/refresh`, `/auth/logout` (công việc 2) |
| T-A5 | Auth | Google: state/nonce sai → từ chối; `email_verified=false` → từ chối; claim tài khoản chưa xác minh (AC12); trùng tài khoản đã xác minh → `ACCOUNT_EXISTS_LINK_REQUIRED` | Unit (giả lập OIDC) | P1 | Chưa có |
| T-S1 | Security | Step-up token dùng 2 lần → lần 2 bị từ chối; sai scope → 403; user không mật khẩu, phiên cũ → `REAUTH_REQUIRED` | Integration | P1 | Một phần: dùng 2 lần, sai scope/phiên/user, hết hạn, Redis lỗi → 503 (`require-step-up.test.ts`). `REAUTH_REQUIRED` chờ `/security/step-up` (công việc 3) |
| T-U1 | Users | Đổi mật khẩu thu hồi các phiên khác; sai `currentPassword` → 401 | Integration | P1 | Chưa có |
| T-U2 | Users | Xóa tài khoản → 202, đăng nhập và redirect bị chặn ngay; job purge xóa dữ liệu, `slugs` còn | Integration | P1 | Chưa có |
| T-W1 | Analytics | Worker xử lý cùng event 2 lần → 1 dòng, `click_count` +1 | Integration | P0 | Chưa có |
| T-W2 | Analytics | Bot classification, UA → browser/os/device, referrer domain, GeoIP lỗi → NULL | Unit | P1 | Chưa có |
| T-Q1 | Analytics | `[from, to)` ở biên ngày với `tz=Asia/Ho_Chi_Minh`; bucket trống = 0; `from >= to` → 400; khoảng quá dài → 400 | Integration | P1 | Chưa có |
| T-Q2 | Analytics | Breakdown `limit` + `otherClicks` cộng đúng `totalClicks`; top-links một truy vấn (không N+1) | Integration | P1 | Chưa có |
| T-AD1 | Admin | User thường gọi `/admin/*` → 403; khóa link → 451; khóa user → mọi phiên bị thu hồi | Integration | P1 | Chưa có |
| T-C1 | Common | `:id` không phải UUID → 404; production không trả stack; lỗi có `requestId` | Integration | P1 | Có: lỗi 500 ẩn chi tiết, mọi lỗi có `requestId`, field lạ → 400, `:id` không phải UUID → 404 (`tests/unit/error-handler.test.ts`) |
| T-QR1 | QR | Giải mã PNG ra đúng short URL; `size` ngoài khoảng → 400 | Unit | P2 | Chưa có |
| T-P1 | Performance | Redirect p95 < 100ms (cache hit) | k6 | P2 | Chưa có |
| T-P2 | Performance | API analytics p95 < 500ms với 10M click | k6 + EXPLAIN | P2 | Chưa có |

## 4. Definition of Done

**Feature** DONE khi: business logic đúng PRD; validation; authorization; error handling; DB đúng ERD (migration đã apply lên DB test); API khớp `docs/API.md`; unit + integration P0 pass; frontend tích hợp (nếu có) với loading/empty/error; docs cập nhật.

**Phase** DONE khi: mọi task bắt buộc DONE; build thành công; test liên quan pass; không còn lỗi CRITICAL/HIGH mở; `PROJECT_STATUS.md` ghi bàn giao.

**Production-ready** khi thêm: `project-security-review` không có mục chặn; performance T-P1/T-P2 đạt; deployment `verify` đạt; backup đã thử khôi phục.

## 5. Kết quả chạy gần nhất

| Ngày | Lệnh | Kết quả |
|---|---|---|
| 2026-12-07 | `npm test` (gốc) | Backend 4 file / 22 test pass (gồm integration với postgres-test + Redis thật, Redis down → `degraded`/503); frontend 1 file / 1 test pass |
| 2026-12-07 | `npm run lint`, `npm run typecheck`, `npm run build` (gốc) | Pass |
| 2026-12-14 | `vitest run --exclude tests/unit/security/password.test.ts` (backend, nhánh `feature/auth-infra`) | 13 file / 95 test pass |
| 2026-12-14 | `vitest run tests/unit` (backend) | **Lỗi**: `tests/unit/security/password.test.ts` làm worker crash (exit `0xC0000005`): native module `argon2@0.45.2` segfault ngay khi `require` trên Windows / Node 22.13.1 (xem Known Issues trong `PROJECT_STATUS.md`) |
| 2026-12-14 | `npm run lint`, `npm run typecheck` (gốc) | Pass |
| 2026-12-14 | `vitest run` (backend, sau khi đổi sang `@node-rs/argon2`) | 14 file / 100 test pass; `npm run build -w backend` pass |

## 6. Hạn chế đã biết
- Google OIDC chỉ test được với OIDC provider giả lập cho đến khi có Client ID/Secret thật.
- GeoIP chỉ test được nhánh "không có dữ liệu" khi chưa có file `.mmdb`.
- Graceful shutdown (SIGTERM/SIGINT) chưa kiểm chứng tự động: trên Windows, Git Bash không gửi được tín hiệu tới tiến trình Node. Kiểm tra trên Linux/CI hoặc container (Phase 10).
