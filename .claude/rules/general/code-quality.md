# Code quality

Áp dụng cho mọi file code (backend, frontend, script).

- TypeScript `strict`. Không dùng `any`; dữ liệu chưa biết kiểu dùng `unknown` rồi thu hẹp (thường bằng Zod).
- Không `try/catch` rỗng hoặc nuốt lỗi. Bắt lỗi thì phải xử lý, chuyển đổi, hoặc ném lại.
- Không lặp logic giữa các module: logic dùng chung có **một** nơi định nghĩa (danh sách trong `docs/ARCHITECTURE.md` §2 "Logic dùng chung").
- Không tạo abstraction cho một lần sử dụng; không tạo field/endpoint/config không có nơi dùng.
- Ưu tiên code rõ ràng hơn code ngắn. Tên mô tả đúng nghiệp vụ (`destinationUrl`, không `url2`).
- Comment chỉ giải thích **tại sao**, không mô tả lại code.
- Không dùng API deprecated khi có giải pháp ổn định.
- Package manager: **npm workspaces** (`backend`, `frontend`). Không thêm pnpm/yarn, không commit lockfile khác.
- Format theo `.prettierrc` (single quote, semicolon, trailing comma, width 100).
- Trước khi kết thúc thay đổi code: chạy `npm run lint` và `npm run typecheck` của workspace bị ảnh hưởng; sửa mọi lỗi do thay đổi của mình gây ra.
