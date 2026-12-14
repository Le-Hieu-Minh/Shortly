# Project principles

Áp dụng cho mọi công việc trong repository.

## Nguồn sự thật
- Đặc tả sản phẩm và hệ thống nằm trong `docs/`. Rule chỉ quy định **cách làm việc**; khi cần chi tiết, đọc doc tương ứng thay vì đoán.
- Mâu thuẫn giữa code và docs: báo cho người dùng, không tự chọn một bên.
- Thay đổi hành vi, business rule hoặc kiến trúc → cập nhật doc liên quan **trong cùng thay đổi**. Quyết định có trade-off → thêm ADR vào `docs/DECISIONS.md`.

## Cách làm việc
- Làm theo phase trong `docs/ROADMAP.md`; tiến độ thật ghi trong `PROJECT_STATUS.md`.
- Đọc code hiện có trước khi sửa. Không xóa/ghi đè code chưa hiểu tác động.
- Giải pháp đơn giản nhất đáp ứng yêu cầu. Không thêm abstraction, bảng, endpoint, dependency khi chưa có nhu cầu cụ thể.
- Không đổi công nghệ đã chốt (xem bảng stack trong `CLAUDE.md`). Muốn đổi → đề xuất kèm lý do, chờ xác nhận.
- Yêu cầu chưa rõ: tự đặt giả định hợp lý, ghi vào doc/ADR và tiếp tục. Chỉ hỏi khi thiếu thông tin thiết yếu, cần credentials, hoặc quyết định ảnh hưởng lớn đến sản phẩm.
- Thêm dependency: giải thích mục đích, phương án thay thế, ghi vào "Dependency log" của `docs/DECISIONS.md`.

## Trung thực về trạng thái
- Không đánh dấu task/feature DONE khi chưa chạy lint, typecheck và test liên quan. Định nghĩa DONE: `docs/TESTING.md` §Definition of Done.
- Báo cáo kết quả lệnh đúng như output thật, kể cả khi thất bại.
- Không tuyên bố deploy thành công khi chưa kiểm tra URL, health endpoint và luồng chính.
- Không dùng mock data trong luồng production. Seed/demo data nằm riêng và được đánh dấu rõ.

## Ngôn ngữ
- Trao đổi, tài liệu, báo cáo: tiếng Việt.
- Code, tên biến/hàm/class, cột DB, endpoint, commit message: tiếng Anh.
- Comment trong code (kể cả JSDoc, `///` trong `schema.prisma`, comment trong `.env.example`): tiếng Việt. Riêng file migration đã apply thì giữ nguyên, vì sửa file làm lệch checksum.
- Khi triển khai feature, giải thích cho người dùng: vấn đề giải quyết, business flow, module/DB/API liên quan, logic chính, trường hợp lỗi, bảo mật, cách kiểm thử, trade-off.
