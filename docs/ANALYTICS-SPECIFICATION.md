# Analytics Specification

## 1. Định nghĩa

| Metric | Định nghĩa |
|---|---|
| **Click** | Một request `GET` được redirect 302 thành công đến URL đích. Request `HEAD`, lượt xem password gate, nhập sai mật khẩu, link tắt/hết hạn/bị khóa **không** tính. |
| **Human click** | Click có `isBot = false`. |
| **Bot click** | Click có `isBot = true` (xem mục 2). |
| **Daily unique visitors** | Số `visitorHash` khác nhau **trong mỗi ngày UTC**, chỉ tính human click. Với khoảng nhiều ngày, hiển thị là **"Tổng lượt khách duy nhất theo ngày"** (= tổng unique của từng ngày): một người vào 10 ngày khác nhau được tính 10. UI **không** được gọi số này là "Unique visitors" trơn; tooltip giải thích phương pháp. Đây là ước tính, không phải số người thật. |
| **Active links** | Link chưa xóa, `isActive = true`, chưa hết hạn. |
| **Top links** | Link có nhiều click nhất trong khoảng thời gian chọn. |

Hệ thống **không** xác định danh tính thật của người click. IP + User-Agent chỉ dùng để ước tính vị trí, thiết bị và loại trùng lặp.

## 2. Phân loại bot

`isBot = true` khi một trong các điều kiện:
1. User-Agent rỗng hoặc thiếu.
2. Thư viện `isbot` nhận diện là crawler/bot (danh sách mẫu được cộng đồng duy trì).
3. UA của các preview fetcher (Slackbot, facebookexternalhit, Twitterbot, TelegramBot, WhatsApp, Discordbot…) — phần lớn đã nằm trong `isbot`.

Bot click vẫn được lưu (để người dùng biết link bị crawl) nhưng tách riêng khỏi human click và không tính unique visitor. Giới hạn: bot giả mạo UA trình duyệt sẽ bị tính là human.

## 3. Unique visitor methodology

```
dayKey      = HMAC-SHA256(VISITOR_HASH_SECRET, "YYYY-MM-DD")   // theo ngày UTC của click
visitorHash = first16Bytes(HMAC-SHA256(dayKey, ip + "|" + userAgent))   // bytea 16 byte (128 bit)
```

- Khóa đổi mỗi ngày → không thể liên kết cùng một visitor qua các ngày; giảm rủi ro theo dõi.
- Không lưu IP thô hay UA thô. Không lưu `dayKey`.
- Hạn chế: nhiều người chung NAT + cùng trình duyệt bị gộp; một người đổi mạng (Wi-Fi ↔ 4G) bị đếm 2 lần.
- Xoay `VISITOR_HASH_SECRET` sẽ làm các hash trong ngày đó không so khớp được với hash trước khi xoay (chấp nhận được).
- Không thể tính unique thực sự qua nhiều ngày — đây là **cái giá có chủ đích** để không liên kết được visitor giữa các ngày.
- Ngày của visitor hash **luôn là ngày UTC**, kể cả khi dashboard chọn múi giờ khác (ví dụ `Asia/Ho_Chi_Minh`). Timeline click theo giờ/ngày dùng múi giờ được chọn; số daily unique theo ngày UTC. UI ghi chú điều này.

## 4. GeoIP

- Interface `GeoIpProvider.lookup(ip) → { countryCode, country, city }`.
- Mặc định `MmdbGeoIpProvider` đọc file `.mmdb` từ `GEOIP_DATABASE_PATH` (DB-IP Lite City – CC BY 4.0, hoặc MaxMind GeoLite2-City). Phải ghi attribution theo license khi dùng DB-IP.
- Không cấu hình / không tra được / IP private → `country_code = NULL`, `city = NULL`; UI hiển thị **Unknown**.
- Chỉ lưu `country_code` (ISO 3166-1 alpha-2); tên quốc gia do frontend suy ra bằng `Intl.DisplayNames` (hỗ trợ tiếng Việt).
- Lỗi GeoIP không bao giờ làm hỏng redirect (GeoIP chỉ chạy trong worker).
- Event `ingestPath = FALLBACK` (ghi trực tiếp khi queue lỗi) không có GeoIP → Unknown. Tỷ lệ này được theo dõi qua metric `click_ingest_total{path="fallback"}`.
- Vị trí là **ước tính**: VPN, proxy, mobile carrier có thể sai lệch quốc gia/thành phố.

IP client lấy từ `req.ip` với `trust proxy` cấu hình đúng số hop (Nginx/Cloudflare) — không tin `X-Forwarded-For` tùy ý.

## 5. User-Agent

`ua-parser-js` v1 (MIT). Chuẩn hóa:

- Browser: `Chrome | Safari | Firefox | Edge | Other`
- OS: `Windows | macOS | Linux | Android | iOS | Other`
- Device: enum `DESKTOP | MOBILE | TABLET | OTHER` (ua-parser không trả device type → `DESKTOP` nếu không phải bot, `OTHER` nếu là bot).
- Browser/OS lưu `varchar(32)` đã chuẩn hóa (không dùng enum vì danh sách sẽ mở rộng).

## 6. Traffic sources

- `referrerDomain`: hostname (lowercase, bỏ `www.`) từ header `Referer`; không có header → `null` (hiển thị **Direct**); header không parse được → `"(unknown)"` (hiển thị **Unknown**; dấu ngoặc không hợp lệ trong hostname nên không thể trùng domain thật).
- UTM: `utm_source`, `utm_medium`, `utm_campaign` lấy từ query string của **short URL request**, cắt tối đa 100 ký tự. Không lấy từ URL đích.

## 7. Aggregation

Truy vấn trực tiếp `ClickEvent` qua index `(userId, occurredAt)` / `(linkId, occurredAt)`:

- Timeline: `date_trunc(:granularity, "occurredAt" AT TIME ZONE :tz)` với granularity `hour | day | week | month`; phía server điền các bucket trống bằng 0.
- Phân phối: `GROUP BY country|browser|os|deviceType|referrerDomain` + `COUNT(*)`, `COUNT(*) FILTER (WHERE NOT "isBot")`.
- Khoảng thời gian tối đa mỗi truy vấn: 366 ngày; granularity `hour` tối đa 14 ngày.
- **Biên thời gian**: khoảng nửa mở `[from, to)`; `from`/`to` bắt buộc có offset. `tz` (IANA) chỉ quyết định cách chia bucket; tuần là tuần ISO (bắt đầu thứ Hai); bucket trả về là ISO có offset theo `tz`; bucket trống điền 0.
- **Breakdown**: một truy vấn `GROUP BY <cột trong whitelist>` theo `dimension`, trả top `limit` + `otherClicks` (phần còn lại). `key = NULL` là Unknown/Direct.
- **Link đã xóa (soft delete)**: click của link đã xóa vẫn tính trong mọi số tổng và breakdown (đúng lịch sử); top-links trả kèm `deleted: true`.
- **Top-links** xếp theo click **trong khoảng thời gian** (`GROUP BY link_id` + `JOIN links` trong một truy vấn), không dùng `click_count` trọn đời.
- Danh sách link sắp xếp theo click dùng cột `links.click_count` (tổng trọn đời, gồm bot) — không đếm `click_events` khi phân trang. Sau khi retention xóa event cũ, bộ đếm này sẽ lớn hơn số event còn lại; UI ghi "tổng click từ khi tạo".
- Bảng rollup (`LinkDailyStat`) sẽ được thêm khi benchmark cho thấy truy vấn raw vượt mục tiêu (p95 > 500ms).

## 8. Realtime

- Worker publish `analytics:user:<userId>` sau khi insert thành công.
- `GET /api/v1/analytics/stream` (SSE, heartbeat 25s) đẩy `{ type: "click", linkId, occurredAt }`.
- Frontend nhận event → invalidate các query analytics (debounce 1s). Fallback polling 10s khi SSE mất kết nối.
- Server đóng stream khi access token hết hạn và kiểm tra lại phiên bị thu hồi mỗi 60s; client kết nối lại bằng token mới.
- Mục tiêu: click hiển thị ≤ 5s ở tải bình thường; không cam kết khi hệ thống quá tải.

## 9. Độ tin cậy ingest

- Idempotency: `ClickEvent.id = eventId`, BullMQ `jobId = eventId`, insert `ON CONFLICT DO NOTHING`.
- Retry: 5 lần, exponential backoff 1s.
- Queue lỗi → fallback ghi trực tiếp DB (enrich nhẹ, `ingestPath = FALLBACK`), log cảnh báo + metric; DB cũng lỗi → log error `click_ingest_lost` (kèm eventId, linkId) + metric `click_ingest_total{path="lost"}`. Không bao giờ mất dữ liệu âm thầm.
- `eventId` là **UUID v7** sinh tại redirect (ghi tuần tự vào index PK).
- `click_count` chỉ tăng theo số row thực sự được insert (`RETURNING`) → retry/duplicate không làm đếm sai. Worker gom theo lô và tăng `click_count + n` một lần mỗi link, không đụng `version`/`updated_at`.

## 10. Retention

- `ClickEvent` giữ `CLICK_RETENTION_DAYS` (mặc định 395 ngày ≈ 13 tháng), xóa theo batch hằng ngày.
- Xóa link (soft delete): event giữ nguyên để analytics lịch sử còn đúng; xóa tài khoản: xóa toàn bộ event.
