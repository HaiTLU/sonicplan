# Phản biện: việc dời quá 3 lần tự xong (12/12/2026)

- Vòng 1 REJECTED: nút Dời trên Telegram không đặt lại bộ đếm, việc vừa hoãn vẫn bị tự đóng.
- Đã sửa: telegram.js, google.js (2 câu), viec.js đặt so_lan_doi về 0 khi hạn đổi; thêm kiểm thử.
- Vòng 2 APPROVED: 479 kiểm thử đạt, 0 lỗi. Ghi chú: đường Google Lịch chưa có khẳng định riêng cho so_lan_doi, câu SQL đã kiểm riêng.

STATUS: APPROVED
