# Short Link — Project Hub

> **Product Goal:** Sau 3 tháng (05/12/2026 → 07/03/2027), có **Short Link chạy production** trên VPS của mình: tạo link, redirect nhanh, analytics, QR và đăng nhập Google. Mình **tự hiểu và tự vận hành được** mọi lớp của hệ thống, với nhịp làm việc bền vững.

## 1. Bối cảnh & giả định

| Mục | Giá trị |
|---|---|
| Đội | 1 người. Bạn kiêm Product Owner, Scrum Master và Developer |
| Thời gian | Sprint 0 (05–06/12) + 6 sprint × 2 tuần + Sprint 7 (1 tuần) |
| Capacity | Ngày thường **2h**, cuối tuần **4h/ngày**, khoảng **18h/tuần**. Giảm vào Noel và Tết Dương lịch; **nghỉ hẳn 03–10/02/2027** (Tết Nguyên Đán) |
| Mức cam kết | **≤ 80% capacity.** Phần còn lại là buffer cho bug, học chậm và việc riêng |
| Trạng thái xuất phát | Đã xong Phase 0–2 (docs). Phase 3 đã có workspace, docker-compose và dependencies, chưa có `src/` |
| Nguồn sự thật kỹ thuật | `docs/` trong repo. Notion chỉ quản lý **việc** và **việc học** |

**Nếu vẫn thấy nặng:** sau Sprint 1, lấy *velocity thực tế* (tổng Giờ thực tế của các task Done) làm mức cam kết cho sprint sau. Cắt từ dưới lên: trước tiên là Could (SSE, admin, k6, Grafana), sau đó tới Should (v1.1). **v1.0 không cắt test và backup.**

## 2. Estimate

| Size | Thời gian | Giờ quy đổi |
|---|---|---|
| **S** | ≤ 1h | 1 |
| **M** | 1–3h | 2 |
| **L** | 3–8h | 5 |

- Task ước tính trên 8h phải tách nhỏ trước khi đưa vào sprint.
- Với 2h mỗi ngày thường, một task L kéo dài 2–3 buổi. Cuối mỗi buổi, ghi lại "dừng ở đâu, buổi sau làm gì tiếp" trong page của task.
- Task Học được **timebox**: hết giờ thì chuyển sang làm, gặp câu hỏi cụ thể thì học tiếp.

## 3. Bốn track

| Track | Ý nghĩa | Phase |
|---|---|---|
| **Học** | Học vừa đủ, đúng lúc: mỗi task học đứng ngay trước task build dùng tới nó | H1 → H5 |
| **Triển khai** | Code và deploy theo ROADMAP Phase 3–11 | T1 → T6 |
| **Quản lý** | Nghi thức Scrum, velocity, quyết định cắt scope | Q0 → Q2 |
| **Vận hành** | Hạ tầng, CI/CD, backup, monitoring, routine định kỳ | V1 |

## 4. Lộ trình

| Sprint | Ngày | Sprint Goal | Cam kết / Capacity |
|---|---|---|---|
| **0** | 05–06/12 | Thiết lập Notion và Scrum, chốt scope, có domain, VPS và Cloudflare | 7 / 8h |
| **1** | 07–20/12 | Nền móng backend chạy local, `/health` lên HTTPS trên VPS (*walking skeleton*) | 29 / 36h |
| **2** | 21/12–03/01 | API đăng ký, đăng nhập và refresh rotation có test, CI xanh, Redis và BullMQ sẵn sàng. *Sprint lễ, cam kết nhẹ* | 22 / 31h |
| **3** | 04–17/01 | Tạo link, redirect 302 có cache, click được ghi qua worker, có QR | 25 / 36h |
| **4** | 18–31/01 | Có API analytics. Frontend đủ luồng chính: đăng nhập, quản lý link, xem analytics | 26 / 36h |
| **5** | 01–14/02 | Hardening, rồi **🚀 RELEASE v1.0** có backup và monitoring. *Deploy sau Tết* | 12 / 15h |
| **6** | 15–28/02 | **🚀 RELEASE v1.1**: Google OAuth, step-up, đổi mật khẩu, quản lý phiên, admin, SSE | 24 / 36h |
| **7** | 01–07/03 | Đo và tối ưu hiệu năng, metrics, restore drill, **retro 3 tháng** | 14 / 18h |

**Mốc chính:** walking skeleton ngày 20/12 · demo API ngày 17/01 · **v1.0 ngày 14/02** · **v1.1 ngày 28/02** · tổng kết ngày 07/03.

**Vì sao có những lựa chọn này?**
- **Deploy từ Sprint 1:** VPS, Nginx, DNS và HTTPS là phần rủi ro nhất với người mới, nên làm khi hệ thống còn nhỏ.
- **Không release trước Tết:** trong kỳ nghỉ, bạn không theo dõi được production. Trước Tết chỉ làm hardening và học vận hành; deploy v1.0 vào 11–14/02.
- **Sprint 2 nhẹ:** rơi vào Noel và Tết Dương lịch.

## 5. Scope

| Bản | Nội dung | Ưu tiên |
|---|---|---|
| **v1.0** (14/02) | Auth email/mật khẩu với refresh rotation; CRUD link (slug ngẫu nhiên hoặc tùy chọn, hạn dùng, blocklist, password gate); redirect 302 có cache; click pipeline qua worker (UA, bot, GeoIP tùy chọn); API và UI analytics; QR PNG; CI/CD; HTTPS; backup đã restore thử; uptime monitoring | Must |
| **v1.1** (28/02) | Google OAuth và liên kết tài khoản; step-up re-auth; đổi mật khẩu; UI quản lý phiên; ADMIN và blocklist; SSE realtime | Should / Could |
| **Sprint 7** | k6 benchmark, tối ưu query theo số đo, metrics và Grafana | Could |
| **Sau 3 tháng** | Quên mật khẩu qua email, import CSV, custom domain… (`docs/ROADMAP.md`, mục Sau MVP) | Backlog |

## 6. Scrum cho 1 người (sprint 2 tuần)

| Nghi thức | Khi nào | Timebox | Cách làm |
|---|---|---|---|
| Sprint Planning | Thứ 2 đầu sprint | 1h | Chọn Sprint Goal, kéo task vào sprint, Tổng ước tính ≤ 80% capacity |
| Daily | Đầu mỗi buổi làm | 5 phút | Ghi Daily Log: hôm qua, hôm nay, vướng gì |
| Weekly check | Chủ nhật **tuần 1** của sprint | 20 phút | Xem đang đúng tiến độ hay trễ; tách nhỏ task L; quyết định cắt việc sớm nếu cần |
| Sprint Review | Chủ nhật **tuần 2** | 30 phút | Quay video demo 2–3 phút luồng mới chạy được |
| Retrospective | Ngay sau Review | 20 phút | Keep / Problem / Try, tối đa 3 action, tự chấm kỹ năng |

- **WIP limit:** tối đa **2 task In progress**, gồm 1 task build và 1 task học.
- Bị chặn quá 30 phút: ghi vào Daily Log, chuyển sang task khác, quay lại với câu hỏi cụ thể.
- **Ngày nghỉ là ngày nghỉ.** Capacity đã tính sẵn ngày nghỉ, nên trễ thì cắt scope, đừng làm bù đêm.

## 7. Definition of Done (task Triển khai)

1. Đạt mục "Done khi" của task.
2. `npm run lint`, `typecheck` và `test` xanh; từ Sprint 2 thì CI cũng phải xanh.
3. Có test cho đường đúng **và** đường lỗi chính (IDOR, input sai, quyền), theo `docs/TESTING.md`.
4. Đã chạy `/project-code-review`. Task đụng auth, link hoặc redirect thì chạy thêm `/project-security-review`.
5. Đã cập nhật docs và `PROJECT_STATUS.md`. Đã commit với ID task trong message.
6. **Giải thích lại được bằng lời của mình** code này làm gì và vì sao.

Task **Học** chỉ Done khi làm xong bài tập hoặc trả lời được câu tự kiểm tra trong Learning Plan.

## 8. Rủi ro chính

| Rủi ro | Dấu hiệu | Phản ứng |
|---|---|---|
| Học lâu hơn dự kiến | Task LRN vượt 2× ước tính | Dừng học, chuyển sang làm, học tiếp theo câu hỏi cụ thể |
| Mất nhịp sau kỳ nghỉ | Velocity Sprint 2 hoặc 5 dưới 50% | Sprint sau cam kết thấp hơn; bắt đầu bằng task S/M dễ để lấy lại đà |
| Auth phức tạp | Sprint 2 trễ quá 4h | Giữ rotation và reuse detection; để "ân hạn 10s" sau |
| Frontend mất nhiều thời gian | Sprint 4 trễ | BLD-21 (polish) chuyển sang Sprint 6; v1.0 chỉ cần chạy đúng, chưa cần đẹp |
| Production lỗi khi vắng nhà | — | Không deploy trước kỳ nghỉ; uptime alert gửi về điện thoại |
| Mất dữ liệu | — | Backup hằng ngày lưu ngoài VPS, restore drill hằng tháng |

## 9. Cấu trúc Notion

```
⭐ Short Link — Project Hub
├── Phases           (database)   Q0–Q2, H1–H5, T1–T6, V1
├── Sprints          (database)   Sprint 0–7 + Backlog
├── Backlog          (database)   61 task
├── Sprint Journal   (database)   Daily / Planning / Review / Retro
├── Learning Plan    (page)
└── Runbook Vận hành (page)
```

### Cách import
1. **Import → CSV**: nhập lần lượt `Phases.csv`, `Sprints.csv`, `Backlog.csv` vào page Hub.
2. **Import → Text & Markdown**: nhập các file `.md`, rồi kéo chúng vào trong Hub.
3. Trong **Backlog**, đổi kiểu cột:
   - `Size`, `Loại`, `Ưu tiên`, `Phase` → Select
   - `Trạng thái` → Status
   - `Giờ ước tính`, `Giờ thực tế` → Number
   - `Bắt đầu`, `Kết thúc` → Date
   - `Sprint` → **Relation** tới Sprints (bật *Show on Sprints*)
4. Trong **Backlog**, thêm cột Formula `Giờ Done`:
   `if(prop("Trạng thái") == "Done", prop("Giờ thực tế"), 0)`
5. Trong **Sprints**:
   - Đổi `Capacity (h)` sang Number, `Bắt đầu`/`Kết thúc` sang Date.
   - Thêm Rollup qua relation Backlog: `Tổng ước tính (h)` = Sum Giờ ước tính · `Tổng thực tế (h)` = Sum Giờ thực tế · `Velocity (h)` = Sum Giờ Done.
   - Thêm Formula `Buffer (h)` = `prop("Capacity (h)") - prop("Tổng ước tính (h)")`. Ra số âm nghĩa là sprint đang quá tải.
6. Tạo các view cho **Backlog**:
   - **Board — Sprint hiện tại**
   - **Hôm nay**: Bắt đầu ≤ hôm nay và chưa Done
   - **Timeline**
   - **Learning**: Loại = Học
   - **Backlog sau 3 tháng**
7. Tạo database **Sprint Journal** và các template từ `03-Templates.md`.

> Cột `Bắt đầu`/`Kết thúc` là **lịch tham khảo**, được xếp bằng cách lấp đầy capacity từng ngày theo thứ tự task. Lệch vài ngày là bình thường. Cái cần giữ là **Sprint Goal** và hai mốc **release**.
