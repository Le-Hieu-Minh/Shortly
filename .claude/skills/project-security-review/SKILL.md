---
name: project-security-review
description: Review bảo mật dự án Short Link theo threat model trong docs/SECURITY.md — xác thực, phiên, step-up, OAuth, IDOR, mass assignment, URL đích độc hại, open redirect, password gate, rate limit, CSRF/CORS, SSRF, lộ dữ liệu, privacy analytics, secret. Dùng trước khi deploy, sau khi thay đổi auth/redirect/link, hoặc khi người dùng yêu cầu. Chỉ báo cáo, không sửa code. Khác skill built-in security-review ở chỗ đối chiếu với threat model riêng của dự án.
argument-hint: "[phạm vi: all | auth | links | redirect | analytics | <đường dẫn>]"
---

# Project security review

## Đầu vào
- `$ARGUMENTS`: phạm vi (mặc định toàn bộ code hiện có).
- Nguồn: `docs/SECURITY.md` (threat model, rủi ro được chấp nhận), `docs/API.md`, code backend/frontend, cấu hình Docker/Nginx/CI nếu có.
- **Không sửa file, không chạy công cụ tấn công nhắm vào hệ thống ngoài.** Chỉ kiểm thử trên môi trường local.

## Quy trình
1. Liệt kê bề mặt tấn công thật từ code: route public, route cần auth, route admin, endpoint dùng cookie, form HTML server-render.
2. Với từng mục trong threat model của `docs/SECURITY.md` §1: biện pháp đã được implement chưa, ở đâu (`file:line`), có test không.
3. Checklist:
   - **AuthN**: Argon2id, thông báo lỗi login chung, rotation + reuse detection, denylist, cookie flags, step-up scope + one-time, OIDC state/nonce/PKCE/`email_verified`, linking/claim.
   - **AuthZ / IDOR**: mọi truy vấn có `user_id`; admin route có `requireRole`; test IDOR tồn tại.
   - **Input**: `.strict()`, giới hạn độ dài, UUID param, URL policy (protocol, credentials, IP nội bộ, blocklist, domain chính mình).
   - **Redirect**: 302 + `no-store`, kiểm tra trạng thái mỗi request, gate brute force, cookie gate `Path`/`HttpOnly`/HMAC, CSP trang HTML.
   - **Injection/XSS**: không `$queryRawUnsafe`, whitelist cột động, escape HTML server-render, không `dangerouslySetInnerHTML` với dữ liệu người dùng.
   - **CSRF/CORS**: `Origin` + `X-Requested-With` cho endpoint cookie; CORS không mở `*` với credentials.
   - **Rate limit**: đủ các nhóm trong `docs/SECURITY.md` §8; fail-open/closed đúng bảng §6 ARCHITECTURE.
   - **Lộ dữ liệu**: DTO không chứa hash/secret; error production không có stack; logger redact; không lưu IP thô.
   - **Secret & cấu hình**: grep chuỗi giống secret/token/key trong repo; `.env` không bị track; helmet/HSTS; `trust proxy`.
   - **Dependency**: `npm audit` (ghi kết quả, phân biệt dev-only và runtime).
4. Xác minh mỗi phát hiện bằng đường đi dữ liệu cụ thể hoặc test tái hiện local.
5. So với bảng "Rủi ro được chấp nhận" trong `docs/SECURITY.md`: không báo lại rủi ro đã chấp nhận, trừ khi điều kiện chấp nhận đã thay đổi.

## Tiêu chí hoàn thành
Mọi mục checklist có kết luận: Đạt / Chưa đạt / Chưa implement / Không áp dụng, kèm bằng chứng.

## Báo cáo (tiếng Việt)
| Mức | Hạng mục | Vị trí | Mô tả & kịch bản khai thác | Khắc phục |
|---|---|---|---|---|

Mức: CRITICAL / HIGH / MEDIUM / LOW. Kết thúc bằng: có chặn deploy không, việc bắt buộc trước khi deploy, đề xuất bổ sung vào `docs/SECURITY.md`.
