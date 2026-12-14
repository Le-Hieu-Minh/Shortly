# Roadmap

| Phase | Nội dung                                                                                                                                                   | Phụ thuộc bên ngoài                      |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 0     | Repository audit                                                                                                                                           | —                                        |
| 1     | Product specification (PRD)                                                                                                                                | —                                        |
| 2     | System design (kiến trúc, ERD, API, security, analytics spec)                                                                                              | —                                        |
| 3     | Foundation: monorepo, backend skeleton, Prisma schema + migration, Redis, BullMQ, error/log/validation, health, Swagger, frontend skeleton, Docker Compose | Docker                                   |
| 4     | Authentication: register/login/logout/refresh, rotation, sessions, step-up, change password, Google OAuth, account linking                                 | Google OAuth credentials (cho test thật) |
| 5     | Links & redirect: CRUD, slug, URL validation, status, expiration, password gate, Redis cache, 302                                                          | —                                        |
| 6     | Analytics: click pipeline, worker, GeoIP, UA, bot, aggregation APIs, SSE                                                                                   | File GeoIP mmdb (tùy chọn)               |
| 7     | QR code: PNG, preview, size/ECC                                                                                                                            | —                                        |
| 8     | Frontend: auth UI, dashboard, links, link detail, analytics, QR, security/settings, responsive                                                             | —                                        |
| 9     | Testing & optimization: coverage, security tests, k6 benchmark redirect, tối ưu query                                                                      | k6                                       |
| 10    | Deployment: Dockerfile prod, Nginx, HTTPS, CI/CD, backup, health checks                                                                                    | VPS, domain, Cloudflare                  |
| 11    | Final review & roadmap cải tiến                                                                                                                            | —                                        |

## Sau MVP

- Workspace/team & phân quyền.
- Custom domain cho short link.
- API key cho developer + quota.
- Bulk create / import CSV.
- Kiểm tra URL độc hại (Google Safe Browsing) có kiểm soát SSRF.
- Khôi phục mật khẩu & xác minh email (cần dịch vụ email).
- Bảng rollup analytics, partition `ClickEvent` khi dữ liệu lớn.
- Tùy biến QR (màu, logo), SVG.
- Phân biệt lượt quét QR với lượt click link (QR chứa `/<slug>?src=qr`, thêm cột `click_events.source`).
