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
| 11 | 13/12/2026 | Làm dòng 10: `/lam` chỉ nhận lệnh chủ tổ chức gõ trong trò chuyện riêng; trần 20 lượt mỗi ngày, 3 phiên cùng lúc; một tài khoản Claude, hết hạn mức thì báo lỗi, không đổi tài khoản | Trần là giả định của người làm, đổi bằng `/tran` | PM chọn "Làm cả bốn" 13/12/2026, `src/giao-claude.js` |
| 12 | 17/12/2026 | Lượt quét đề xuất và hỏi đáp Telegram dùng gói Claude của thầy qua trạm Claude; tách việc vẫn dùng Workers AI. Thay một phần dòng 5 | Khóa Claude API báo 401 từ 08/12, Workers AI hết hạn mức ngày trước 8 giờ, 0 đề xuất từ 16/12; thầy chọn phạm vi hẹp để ít tốn hạn mức gói | PR ai-qua-tram |
| 13 | 21/12/2026 | Tách việc dùng gói ChatGPT của thầy qua Codex trên trạm trước, rồi khóa API, rồi Workers AI. Thay phần "tách việc vẫn dùng Workers AI" của dòng 12 | Workers AI hết hạn mức ngày lúc 07:35 ngày 21/12, khóa Claude API 401 từ 08/12; gói ChatGPT không cấp khóa API nên chỉ dùng được qua Codex CLI. Codex chạy chỉ đọc, tắt lệnh máy vì tin Zalo, thư do người ngoài viết | PR tach-viec-codex |
| 14 | 21/12/2026 | Mọi tác vụ AI còn lại cũng hỏi Codex qua trạm trước (hàm `tramCodex` ở `src/ai.js`); lượt quét đề xuất và hỏi đáp theo nguồn (`hoi-dap.js`) giữ trạm Claude theo dòng 12; lệnh Telegram `/hoi`, `/chat` (trước đây Workers AI) đi Codex. Yêu cầu web đang chờ dùng hạn 45 giây. Mở rộng dòng 13 | Thầy yêu cầu sau khi tách việc qua Codex chạy được; các tác vụ khác vẫn 401 rồi Workers AI | PR ai-con-lai-codex |
| 15 | 21/12/2026 | Codex dùng mô hình tiết kiệm `gpt-6-luna`, suy nghĩ ít (đổi được bằng `SONICPLAN_CODEX_MO_HINH` của dịch vụ trạm). Codex báo hết credits hoặc hạn mức gói (không tính 429 tạm thời) thì tạm dừng Codex 30 phút cho tổ chức đó, đi thẳng đường cũ. Gói không có mô hình tiết kiệm thì trạm thử lại bằng mô hình mặc định và nhớ tới lần khởi động sau | Gói ChatGPT báo "out of credits" lúc 05:10-06:00 và 08:05 UTC ngày 21/12; thầy chọn tạm dừng 30 phút và dùng mô hình tiết kiệm | PR codex-tiet-kiem |
| 16 | 21/12/2026 | Tách việc: Codex hỏng nhanh (dưới 20 giây) hoặc đang tạm dừng thì hỏi trạm Claude (gói Claude) trước khi xuống khóa API và Workers AI. Các tác vụ khác không bật | Ngày 21/12 Codex hết credits, khóa API 401, Workers AI hết hạn mức, 47 tin phải chờ tới 7:00 hôm sau; thầy chọn thêm dự phòng | PR tach-viec-du-phong-claude |
| 17 | 26/12/2026 | Máy không đổi hạn việc. Thay quy tắc 12/12/2026 (chưa xong thì dời sang mai, dời đủ 3 lần thì tự ghi xong). Cuộc hẹn đã qua thì không nhắc lại; việc quá hạn giữ hạn thật, bản tin nêu tối đa 5 việc | Dời hạn làm cuộc hẹn đã diễn ra hiện lại mỗi sáng, làm mất hạn thật, và làm Lịch Google gửi thư nhắc lại sinh thêm việc trùng | Trả lời của PM 26/12/2026, `src/tac-vu.js`, `src/viec-qua-gio.js` |
