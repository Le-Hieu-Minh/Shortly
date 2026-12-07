---
paths:
  - "backend/**"
  - "frontend/**"
---

# Authentication

Cơ chế đầy đủ: `docs/SECURITY.md` §2–5. Contract: `docs/API.md` §4–7.

## Backend
- Mật khẩu: Argon2id; 8–128 ký tự. Login sai luôn trả `INVALID_CREDENTIALS` và vẫn chạy verify giả khi email không tồn tại.
- Access token: JWT 15 phút, claims `sub`, `sid`. Middleware kiểm tra chữ ký, hạn, rồi phiên chưa bị thu hồi (Redis denylist; Redis lỗi → kiểm tra DB).
- Refresh token: 32 byte ngẫu nhiên, DB chỉ lưu SHA-256; cookie `rt` HttpOnly, `SameSite=Strict`, `Path=/api/v1/auth`, `Secure` ở production.
- Rotation bằng compare-and-set `used_at IS NULL`. Token đã dùng ≤ 10s → `409 REFRESH_RACE`; > 10s → thu hồi phiên + audit `auth.token_reuse_detected`.
- Endpoint dùng cookie kiểm tra `Origin` và `X-Requested-With`.
- `sessions.authenticated_at` chỉ cập nhật khi đăng nhập đầy đủ hoặc reauth, **không** khi refresh.
- Step-up: JWT 5 phút, `scope` + `jti` one-time (`SET NX` Redis). Endpoint nhạy cảm kiểm tra scope bằng middleware `requireStepUp(scope)`; không chấp nhận access token thay cho step-up token.
- Google OIDC: `openid-client`, PKCE + state + nonce; bắt buộc `email_verified`; xác minh `iss`/`aud`/`exp`. Không bao giờ tự liên kết vào tài khoản **đã xác minh** theo email; tài khoản chưa xác minh → claim theo `docs/SECURITY.md` §2.
- Client ID/secret, callback URL chỉ từ biến môi trường.
- Thu hồi phiên luôn: set `revoked_at` + `revoked_reason` và ghi denylist Redis.

## Frontend
- Access token chỉ trong memory (auth store). Không lưu token bền.
- Không đọc/ghi cookie `rt` bằng JS (HttpOnly).
- Callback Google: frontend nhận `?result=` rồi gọi `/auth/refresh` để lấy access token; không có token trên URL.
