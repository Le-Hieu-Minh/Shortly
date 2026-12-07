# Learning Plan — Short Link

**Nguyên tắc:** học vừa đủ và đúng lúc. Mỗi phase học đứng ngay trước phần build dùng tới nó.
- Với 2h mỗi ngày thường: dùng ngày thường cho việc đọc và demo nhỏ, cuối tuần cho task build lớn.
- Dành khoảng 30% thời gian cho việc đọc và làm demo nhỏ, 70% còn lại là học qua việc làm task thật.
- Nguồn ưu tiên: **tài liệu chính thức**, sau đó tới `docs/` của dự án.
- Mỗi task học kết thúc bằng **bài tập nhỏ** hoặc **câu tự kiểm tra**. Ghi ghi chú ngắn ngay trong task Notion đó.
- Kỹ thuật học: đọc → làm demo → giải thích lại bằng lời của mình (Feynman). Không giải thích được thì quay lại đúng chỗ đó.

---

## H1 — Nền backend & hạ tầng (Sprint 1)

| Task | Chủ đề | Nguồn |
|---|---|---|
| LRN-10 | Git workflow: branch, PR, conventional commits, gắn ID task vào commit | git-scm.com/book (ch. 2–3) · conventionalcommits.org · docs.github.com (Pull requests) |
| LRN-01 | TypeScript strict, Express 5: router, middleware, error handler, async/await | typescriptlang.org/docs/handbook · expressjs.com (Guide: Routing, Middleware, Error handling) |
| LRN-02 | Prisma 7 + PostgreSQL: schema, relation, migrate dev/deploy, transaction, driver adapter | prisma.io/docs (Schema, Migrate, Transactions) · postgresql.org/docs (Constraints, Indexes) |
| LRN-03 | Docker: image, layer cache, multi-stage, volume, network, compose, USER non-root | docs.docker.com (Get started, Build → Multi-stage) |
| LRN-04 | Linux server: SSH key, sudo user, ufw, fail2ban, journalctl, `docker logs` | DigitalOcean "Initial Server Setup with Ubuntu" · ubuntu.com/server/docs |

**Câu tự kiểm tra**
- Express 5 khác Express 4 thế nào khi một handler `async` ném lỗi?
- `prisma migrate dev` và `prisma migrate deploy` khác nhau ra sao? Production chạy lệnh nào, vì sao?
- Vì sao CHECK constraint phải viết tay trong migration?
- Multi-stage build giúp image nhỏ hơn bằng cách nào? Vì sao container không nên chạy bằng root?
- Nếu tắt đăng nhập bằng mật khẩu SSH mà làm mất private key thì vào lại VPS bằng cách nào? (Gợi ý: console của nhà cung cấp.)

**Bài tập:** mini API 2 route có middleware lỗi chung, đóng gói bằng Dockerfile multi-stage, chạy cùng Postgres bằng compose.

---

## H2 — Auth, testing & Redis (Sprint 2)

| Task | Chủ đề | Nguồn |
|---|---|---|
| LRN-05 | Access token và refresh token, rotation + reuse detection, cookie HttpOnly/Secure/SameSite, Argon2, CSRF | OWASP Cheat Sheets: Authentication, Session Management, Password Storage, CSRF · `docs/SECURITY.md` |
| LRN-11 | Testing backend: Vitest, supertest, DB test riêng (cổng 5433), test đường lỗi và IDOR | vitest.dev · github.com/ladjs/supertest · `docs/TESTING.md` |
| LRN-06 | Redis: kiểu dữ liệu, TTL, cache-aside, Lua script; BullMQ: queue, worker, retry/backoff, idempotency | redis.io/docs · docs.bullmq.io · `docs/ARCHITECTURE.md` (Redis failure modes) |

**Câu tự kiểm tra**
- Vì sao refresh token của dự án là chuỗi ngẫu nhiên (lưu hash) chứ không phải JWT? (ADR-004)
- Kẻ tấn công dùng lại refresh token đã bị xoay vòng thì hệ thống làm gì?
- SameSite=Lax chặn được loại CSRF nào và không chặn được loại nào?
- Vì sao cache link cần *version* và Lua "set-if-newer"? Race condition nào sẽ xảy ra nếu không có nó?
- Redis chết thì redirect còn chạy không? Click có bị mất không?
- Vì sao integration test phải chạy trên DB test riêng, không dùng chung DB dev? Làm sao để mỗi test bắt đầu với dữ liệu sạch?

**Bài tập:** vẽ 2 sơ đồ (Excalidraw hoặc Notion), một cho luồng login → refresh → reuse detection, một cho luồng redirect (cache hit, cache miss, Redis lỗi). Gắn sơ đồ vào task.

---

## H3 — Analytics & React (Sprint 3–4)

| Task | Chủ đề | Nguồn |
|---|---|---|
| LRN-07 (S3) | Parse User-Agent, phát hiện bot (isbot), GeoIP MaxMind `.mmdb`, visitor hash theo ngày; SQL `date_trunc`, `GROUP BY`, index, `EXPLAIN ANALYZE` | `docs/ANALYTICS-SPECIFICATION.md` · postgresql.org/docs (Using EXPLAIN) · dev.maxmind.com (GeoLite2) |
| LRN-08 (S4) | React Router, TanStack Query (query key, invalidate, staleTime), Axios interceptor, React Hook Form + Zod, Zustand | reactrouter.com · tanstack.com/query (Overview, Important Defaults) · react-hook-form.com · zustand docs |

**Câu tự kiểm tra**
- Vì sao ghi click qua queue và worker thay vì ghi DB ngay trong request redirect?
- Visitor hash theo ngày giúp đếm unique visitor mà không lưu IP thô bằng cách nào?
- Trong `EXPLAIN ANALYZE`, "Seq Scan" ở bảng click lớn là dấu hiệu gì? Index BRIN hợp với cột nào?
- Khi nào cần `invalidateQueries` sau mutation? Vì sao access token nằm trong bộ nhớ, không nằm trong localStorage?

**Bài tập:** viết tay câu SQL timeseries số click theo ngày của 1 link trong khoảng `[from, to)`, chạy `EXPLAIN ANALYZE` trên dữ liệu seed. Làm demo React có form tạo item (RHF + Zod) và danh sách tự cập nhật (Query + invalidate).

---

## H4 — Vận hành production (Sprint 5, học trước Tết, áp dụng sau Tết)

| Task | Chủ đề | Nguồn |
|---|---|---|
| LRN-09 | `pg_dump`/`pg_restore`, cron, uptime monitoring, đọc log, xử lý sự cố, rollback | postgresql.org/docs (Backup and Restore) · nginx.org/en/docs · developers.cloudflare.com (SSL/TLS modes) · docs.github.com/actions |

**Câu tự kiểm tra**
- RPO và RTO của hệ thống mình là bao nhiêu? (Backup hằng ngày nghĩa là có thể mất tối đa ~24h dữ liệu.)
- Deploy bản mới bị lỗi thì rollback thế nào? Migration đã chạy rồi thì sao?
- Vì sao Cloudflare phải dùng chế độ "Full (strict)" chứ không phải "Flexible"?
- Ổ đĩa VPS đầy thì cái gì hỏng trước? Kiểm tra bằng lệnh nào?

**Bài tập:** viết Runbook §3–§5 bằng lời của mình và tự diễn tập 1 lần: tắt API → nhận cảnh báo → khôi phục.

---

## H5 — OAuth/OIDC & hiệu năng (Sprint 6–7)

| Task | Chủ đề | Nguồn |
|---|---|---|
| LRN-12 (S6) | OAuth 2.0 + OpenID Connect: authorization code, PKCE, state/nonce, ID token, liên kết tài khoản an toàn | oauth.net/2 · developers.google.com/identity/openid-connect · OWASP OAuth2 Cheat Sheet · `docs/SECURITY.md` |
| TST-02 (S7) | k6: viết kịch bản tải, đọc p50/p95/p99; `/performance-review`; tối ưu theo số đo | grafana.com/docs/k6 · `docs/TESTING.md` |

**Câu tự kiểm tra**
- PKCE chống được tấn công nào? `state` và `nonce` khác nhau ở đâu?
- Pre-account hijacking là gì? Vì sao không được tự động gộp tài khoản chỉ dựa trên email trùng?
- p95 khác trung bình (average) thế nào? Vì sao đo hiệu năng phải dùng p95, không dùng trung bình?
- Trước khi tối ưu một thứ gì đó, cần có số liệu nào?

**Bài tập:** vẽ luồng Google login của dự án (từ bấm nút tới khi có phiên). Chạy k6 vào short link trên môi trường staging hoặc local, ghi p95 trước và sau một lần tối ưu.

---

## Theo dõi tiến bộ

Cuối mỗi sprint, tự chấm 1–5 cho từng kỹ năng và ghi vào Retro:

| Kỹ năng | S1 | S2 | S3 | S4 | S5 | S6 | S7 |
|---|---|---|---|---|---|---|---|
| TypeScript + Express | | | | | | | |
| Prisma + PostgreSQL | | | | | | | |
| Auth & bảo mật web | | | | | | | |
| Redis + BullMQ | | | | | | | |
| React + TanStack Query | | | | | | | |
| Docker + Linux | | | | | | | |
| Nginx + Cloudflare + CI/CD | | | | | | | |
| Vận hành (backup, monitoring) | | | | | | | |
| Git + Testing | | | | | | | |
| OAuth/OIDC + hiệu năng | | | | | | | |
