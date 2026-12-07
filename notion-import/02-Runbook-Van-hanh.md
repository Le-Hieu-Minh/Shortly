# Runbook Vận hành — Short Link

> Viết dần trong Sprint 1 (§1) và Sprint 5 (§3–§5). Từ 15/02/2027 (sau release v1.0) đây là tài liệu dùng hằng tuần. Chi tiết kỹ thuật (biến môi trường, kiến trúc) xem `docs/DEPLOYMENT.md`. Trang này chỉ ghi **cách làm**.

## 1. Hardening VPS (OPS-01)
- [ ] Tạo user sudo không phải root, đăng nhập bằng SSH key
- [ ] `PermitRootLogin no`, `PasswordAuthentication no` → restart sshd (giữ một phiên SSH cũ đang mở để phòng bị khóa ngoài)
- [ ] `ufw` chỉ mở 22, 80, 443 → `ufw enable`
- [ ] `fail2ban` cho sshd
- [ ] Cài Docker + Compose plugin, thêm user vào group docker
- [ ] Bật `unattended-upgrades` cho bản vá bảo mật
- [ ] Postgres và Redis **không** publish port ra Internet, chỉ dùng mạng nội bộ Docker

## 2. Routine định kỳ

| Tần suất                 | Việc                                      | Lệnh / Chỗ xem                                                 | Ghi kết quả         |
| ------------------------ | ----------------------------------------- | -------------------------------------------------------------- | ------------------- |
| Hằng ngày (tự động)      | Backup `pg_dump` lưu ngoài VPS            | cron / GitHub Actions                                          | Log backup          |
| Hằng tuần (OPS-R1, ~1h)  | Backup mới nhất tồn tại và đọc được       | ls nơi lưu, kiểm tra kích thước                                | Nhật ký §6          |
|                          | Uptime và sự cố tuần qua                  | Dashboard monitoring                                           |                     |
|                          | Log lỗi mới                               | `docker compose logs --since 168h api worker \| grep -i error` |                     |
|                          | Dung lượng đĩa, RAM                       | `df -h`, `free -m`, `docker system df`                         |                     |
|                          | Lỗ hổng dependency                        | `npm audit` / Dependabot                                       |                     |
| Hằng tháng (OPS-R2, ~2h) | **Restore drill** vào DB tạm, đếm bản ghi | `pg_restore` vào container tạm                                 | Thời gian khôi phục |
|                          | Cập nhật OS và base image, redeploy       | `apt upgrade`, rebuild image                                   |                     |
|                          | Dọn image cũ                              | `docker image prune`                                           |                     |

## 3. Deploy & rollback
**Deploy (qua CI/CD):** merge vào `main` → CI xanh → build image → SSH lên VPS → `db:deploy` (migration) → khởi động API và worker mới → chạy checklist xác minh (`docs/DEPLOYMENT.md` §7).

**Rollback:**
1. Chạy lại image tag trước đó (luôn tag image theo git SHA, không chỉ `latest`).
2. Migration chỉ được viết theo kiểu **thêm vào, tương thích ngược**: thêm cột hoặc bảng, không xóa hay đổi tên trong cùng bản release. Như vậy bản cũ vẫn chạy được trên schema mới.
3. Ghi lại sự cố ở §6.

## 4. Monitoring & cảnh báo
- Uptime check `https://app.<domain>/health` và một short link mẫu, mỗi 5 phút. Cảnh báo qua email hoặc Telegram.
- Log Docker: bật `max-size`/`max-file` để log không làm đầy đĩa.
- Số liệu cần để ý: redirect lỗi 5xx, số job tồn trong queue, đĩa > 80%.

## 5. Xử lý sự cố (playbook)

| Triệu chứng               | Kiểm tra trước                                     | Hướng xử lý                                                                  |
| ------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- |
| Site không vào được       | Cloudflare status, `docker compose ps`, `nginx -t` | Restart service hỏng, xem log                                                |
| Redirect chậm             | Redis còn sống không, `/health/ready`              | Redis chết thì redirect chạy qua DB (chậm hơn nhưng vẫn chạy). Restart Redis |
| Click không lên analytics | Worker có chạy không, queue có tồn job không       | Restart worker; xem log job lỗi                                              |
| Đĩa đầy                   | `df -h`, `docker system df`                        | Prune image và log; kiểm tra backup local                                    |
| Nghi bị lộ secret         | —                                                  | Xoay vòng secret → redeploy → thu hồi mọi phiên                              |

## 6. Nhật ký vận hành

| Ngày | Việc | Kết quả | Ghi chú |
| ---- | ---- | ------- | ------- |
|      |      |         |         |
