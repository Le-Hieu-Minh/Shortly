---
paths:
  - "backend/**"
---

# API design

Contract là `docs/API.md`. Code phải khớp contract; đổi contract → sửa `docs/API.md` trong cùng thay đổi.

- Base path `/api/v1`. Redirect (`/:slug`) nằm ngoài base path.
- Response thành công `{ data, meta? }`, lỗi `{ error: { code, message, details?, requestId } }`. Không thêm `success`/`message` cho response thành công.
- Status: `201` + `Location` khi tạo, `204` khi xóa/hành động không trả dữ liệu, `202` cho xử lý bất đồng bộ, danh sách rỗng là `200` với `data: []`.
- Mọi body/query/params đi qua middleware `validate(schema)`; schema dùng `.strict()`. Tách schema tạo và schema sửa.
- Schema dùng chung (`uuidParam`, `pagination`, `cursorPagination`, `analyticsRange`, `email`, `password`) lấy từ `common/validation`, không định nghĩa lại.
- `:id` sai định dạng UUID → `404 NOT_FOUND`.
- Phân trang: offset cho `/links`, `/admin/links`; cursor cho `/analytics/events`. Giới hạn mặc định/tối đa theo bảng trong `docs/API.md` §1.
- Response map qua hàm DTO của từng resource (`toLinkDto`…). Không trả thẳng model Prisma; không bao giờ trả `passwordHash`, `version`, `visitorHash`, `userId` của link.
- Mỗi route đăng ký schema request/response vào OpenAPI registry (`@asteasolutions/zod-to-openapi`) để `/api/docs` luôn đúng.
- Không thêm endpoint không có nghiệp vụ trong `docs/PRD.md`. Endpoint mới → thêm vào `docs/API.md` trước khi code.
