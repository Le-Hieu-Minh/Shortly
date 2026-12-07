---
paths:
  - "frontend/**"
---

# Frontend architecture

Stack: React + Vite + TypeScript, Tailwind CSS, React Router (declarative/data router, **không** framework mode), TanStack Query, Axios, React Hook Form + Zod, Recharts. Không SSR.

## Cấu trúc
```
frontend/src/
  app/          router, providers, layouts
  components/   ui/ (nguyên tố dùng chung), common/, charts/
  features/<feature>/   api/ (hooks gọi API), components/, pages/, schemas.ts, types.ts
  lib/          axios instance, query client, sse client
  hooks/, utils/, types/
```
Feature: `auth`, `dashboard`, `links`, `analytics`, `qrcodes`, `security`, `settings`, `admin`.

## Quy tắc
- Tách UI, logic và gọi API: component không gọi Axios trực tiếp; dùng hook trong `features/<x>/api/`.
- Một feature không import nội bộ (`components/`, `api/`) của feature khác; dùng chung → chuyển lên `components/` hoặc `lib/`.
- Server state: TanStack Query. Global client state: **chỉ** Zustand store cho auth (access token, user hiện tại). Không thêm store khác khi chưa có lý do ghi ADR.
- Access token chỉ ở memory. **Không** lưu token vào `localStorage`/`sessionStorage`/cookie đọc được bằng JS.
- Biến môi trường frontend chỉ có tiền tố `VITE_` và không bao giờ chứa secret.
- Không dùng mock data trong luồng production; mock chỉ trong test.
- Gọi API cùng origin qua `/api` (Vite proxy ở dev, Nginx ở prod) — không hardcode host API.
