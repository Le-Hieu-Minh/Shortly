---
paths:
  - "frontend/**"
---

# Data fetching

- Một Axios instance trong `lib/`: base `/api/v1`, `withCredentials` cho endpoint auth, gắn `Authorization` từ auth store, header `X-Requested-With: XMLHttpRequest`.
- Interceptor 401:
  - `TOKEN_EXPIRED` → gọi `/auth/refresh` **single-flight** (mọi request chờ chung một promise), đồng bộ token giữa các tab qua `BroadcastChannel`, rồi thử lại request một lần.
  - `409 REFRESH_RACE` → **không** đăng xuất; chờ token mới từ tab khác rồi thử lại.
  - `SESSION_REVOKED` hoặc refresh thất bại → xóa auth store, chuyển tới trang đăng nhập.
- Khi tải ứng dụng: gọi `/auth/refresh` để khôi phục phiên (token không được lưu bền).
- Query key theo dạng `[feature, resource, params]`, ví dụ `['analytics', 'breakdown', { dimension, from, to, tz, linkId }]`. Mutation invalidate đúng các key bị ảnh hưởng.
- Endpoint cần step-up: nhận `403 STEP_UP_REQUIRED` → mở hộp thoại xác minh (mật khẩu, hoặc reauth Google khi `REAUTH_REQUIRED`) → gọi lại với `X-Step-Up-Token`.
- Analytics: gửi `from`/`to` dạng ISO có offset và `tz` của trình duyệt (`Intl.DateTimeFormat().resolvedOptions().timeZone`).
- SSE analytics dùng client fetch-based (gửi được `Authorization`); nhận event → invalidate query analytics (debounce 1s); mất kết nối → polling 10s.
- Ảnh QR (`/links/:id/qr.png`) fetch dạng blob → `URL.createObjectURL`, nhớ `revokeObjectURL` khi unmount.
