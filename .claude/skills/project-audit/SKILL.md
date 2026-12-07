---
name: project-audit
description: Audit trạng thái thực tế của repository Short Link (code, docs, cấu hình, test, tiến độ) và báo cáo chênh lệch so với PROJECT_STATUS.md và docs. Dùng khi bắt đầu phiên làm việc mới, trước khi chọn việc tiếp theo, hoặc khi nghi ngờ docs và code lệch nhau. Chỉ đọc, không sửa file.
argument-hint: "[phạm vi: all | backend | frontend | docs]"
---

# Project audit

## Mục đích
Biết chính xác dự án đang ở đâu trước khi làm tiếp: cái gì đã có thật, cái gì chỉ có trên docs, cái gì PROJECT_STATUS.md ghi sai.

## Đầu vào
- `$ARGUMENTS`: phạm vi audit (mặc định `all`).
- Không cần quyền đặc biệt. **Không sửa file nào** trong skill này.

## Quy trình
1. Đọc `CLAUDE.md`, `PROJECT_STATUS.md`, `docs/ROADMAP.md`.
2. `git status`, `git log --oneline -15`: thay đổi chưa commit, việc làm gần nhất.
3. Liệt kê cấu trúc thật (bỏ `node_modules`, `dist`): `backend/`, `frontend/`, `docs/`, `.claude/`, file cấu hình gốc.
4. Đọc `package.json` (gốc + workspace): scripts nào tồn tại, dependency nào đã cài nhưng chưa dùng.
5. Đối chiếu từng mục "Completed"/"In Progress" trong `PROJECT_STATUS.md` với code thật: file có tồn tại không, test có tồn tại không.
6. Đối chiếu nhanh code với docs trong phạm vi:
   - Prisma schema ↔ `docs/ERD.md`.
   - Routes ↔ `docs/API.md`.
   - Biến môi trường code đọc ↔ `.env.example` ↔ `docs/DEPLOYMENT.md`.
7. Chạy các kiểm tra **chỉ đọc** nếu script tồn tại: `npm run typecheck`, `npm run lint`, `npm test` (cần Docker cho integration). Ghi nguyên kết quả.
8. Kiểm tra `docker compose ps` nếu cần DB/Redis.

## Tiêu chí hoàn thành
- Mọi khẳng định trong báo cáo đều dựa trên file/lệnh đã kiểm tra; phần chưa kiểm tra được ghi rõ "chưa xác minh".

## Báo cáo (tiếng Việt)
1. **Tổng quan**: phase hiện tại theo PROJECT_STATUS vs theo thực tế.
2. **Đã có thật** (kèm đường dẫn).
3. **Chỉ có trên docs / chưa implement**.
4. **Chênh lệch** docs ↔ code ↔ PROJECT_STATUS (mỗi mục: nơi lệch, đề xuất sửa).
5. **Kết quả lệnh** (lint/typecheck/test) — nguyên văn phần lỗi.
6. **Rủi ro / nợ kỹ thuật**.
7. **Việc tiếp theo đề xuất** (1–3 việc, theo thứ tự phụ thuộc).
