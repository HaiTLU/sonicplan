# Quyết định kỹ thuật

Chỉ thêm dòng, không sửa dòng cũ. Quyết định đổi thì ghi dòng mới và nêu dòng bị thay. Không có ghi chép lý do thì ghi "Không tìm thấy".

| Số | Ngày | Quyết định | Lý do | Nguồn |
|---|---|---|---|---|
| 1 | 11/10/2026 | Mọi bảng có `to_chuc_id`, mọi truy vấn lọc theo cột này | Làm sẵn cho nhiều khách để sau này bán | `LO_TRINH.md`, `README.md` |
| 2 | 11/10/2026 | Không dùng n8n, chỉ lấy mô hình 5 luồng | Không tìm thấy | `LO_TRINH.md` |
| 3 | 16/10/2026 | Không tự gửi thư | Lời dặn của PM; có kiểm thử quét mã | `src/google.js`, `test/tho-claude.test.js` |
| 4 | 19/10/2026 | Thợ Claude chỉ soạn prompt, không tự chạy | Lời dặn của PM | `CHANGELOG.md` |
| 5 | 20/10/2026 | Ngừng dùng Claude Code gói Max cho phần AI của Sonicplan | Không tìm thấy | commit `43480e7` |
| 6 | 13/10 và 22/10/2026 | Chạy bằng Node và SQLite trên Mac mini, rồi chuyển sang VPS; giữ cách viết Worker, thay quyết định chỉ dùng Cloudflare | Không tìm thấy | `src/index.js`, `memory/projects/SonicApp_VPS.md` ở kho second-brain |
| 7 | 12/12/2026 | MCP chỉ đọc, tạo, sửa việc | Không cho Claude xóa hay gửi tin | `src/mcp.js` |
| 8 | 13/12/2026 | Sao lưu trước mỗi lần triển khai, lỗi thì dừng | Giữ bản đang chạy nguyên vẹn khi có sự cố | `may-chu/cap-nhat.sh` |
| 9 | 13/12/2026 | Bước `tro-nang` chờ trang dựng xong mới kiểm | Chờ cứng 600 ms làm kết quả lúc có lỗi lúc không | PR 203 |
| 10 | 13/12/2026 | Cho giao việc tới Claude Code từ Telegram và báo lại kết quả, thay dòng 4; thư và Zalo vẫn chỉ soạn nháp | PM chọn khi duyệt nhóm tính năng trợ lý. Chưa làm, chờ kế hoạch riêng | Trả lời của PM 13/12/2026 |
