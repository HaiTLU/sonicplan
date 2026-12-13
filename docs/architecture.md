# Kiến trúc Sonicplan

Cập nhật 13/12/2026.

```mermaid
flowchart LR
  ND[Trình duyệt] --> CF[Cloudflare Access và Tunnel]
  TG[Telegram] --> CF
  MCP[Claude qua MCP] --> CF
  ZL[zalo-listener trên VPS] --> CF
  CF --> MC[sonicplan.service<br/>may-chu/chay.js, cổng 8787]
  MC --> LOI[src/index.js<br/>kiểm đăng nhập, chia đường]
  LOI --> API[src/api<br/>API cho giao diện]
  LOI --> NHAN[src/nhan-*<br/>nhận tin]
  HG[may-chu/lich.js<br/>hẹn giờ] --> TV[src/tac-vu.js<br/>17 tác vụ]
  API --> DB[(SQLite)]
  NHAN --> DB
  TV --> DB
  TV --> AI[Dịch vụ AI]
  TV <--> GG[Gmail, Lịch, Drive]
  TV --> TG2[Gửi Telegram]
  LOI <--> TRAM[Trạm Claude<br/>sonicplan-tram.service]
```

## Các lớp

| Lớp | Thư mục | Việc |
|---|---|---|
| Giao diện | `public/` | JavaScript thuần, không bước đóng gói, chuyển trang bằng phần `#` |
| Nghiệp vụ | `src/` | Viết theo kiểu Cloudflare Worker, không gọi thẳng hệ điều hành |
| Lớp thay thế | `may-chu/` | Cho mã Worker chạy trên Node: D1 thành SQLite, R2 thành thư mục |
| Dữ liệu | `migrations/` | Chạy theo số thứ tự, mỗi tệp một lần |

## Một tin Zalo được xử lý thế nào

1. `zalo-listener` gom tin, gửi tới `/nhan/zalo-*` kèm mã riêng.
2. `src/nhan-zalo.js` kiểm mã, lưu tin, bỏ tin trùng.
3. AI tách việc ngay khi nhận tin nếu lần trước đã quá 10 phút; tác vụ `tach-viec` quét lại 5 phút một lần.
4. `bao-viec-moi` và `ban-tin` báo qua Telegram.

Lý do chọn từng cách: `DECISIONS.md`.
