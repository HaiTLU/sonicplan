# Rủi ro với dữ liệu nhạy cảm

Cập nhật 13/12/2026, theo cách chạy trên VPS. Bảng đối chiếu OWASP ASVS ở `docs/CHUAN-QUOC-TE.md` (rà 13/10/2026, trước khi chuyển VPS). Tệp này xét rủi ro theo mã đang có, chưa phải một lần rà bảo mật đầy đủ.

## Dữ liệu cần giữ

Tin Zalo, thư, việc, ghi nhớ, tệp đính kèm, giao dịch thu chi; khóa Google, Telegram, AI; mã của máy gọi vào.

## Mối đe dọa và cách chặn

| Mối đe dọa | Đang chặn bằng | Còn hở |
|---|---|---|
| Người ngoài mở web | Cloudflare Access; máy chủ tự kiểm chữ ký, hạn và nơi cấp vé (`src/xac-thuc.js`); chỉ nghe `127.0.0.1` | Ai chiếm được hộp thư đăng nhập Access thì vào được |
| Xem dữ liệu tổ chức khác | Truy vấn lọc theo `to_chuc_id`; `test/phan-quyen.test.js` | Phụ thuộc việc mỗi truy vấn mới nhớ lọc |
| Trang khác giả mạo lệnh ghi | Kiểm nguồn gọi ở `src/index.js` | - |
| Lộ khóa trong cơ sở dữ liệu | Khóa Google, Telegram, AI, GitHub và webhook mã hóa AES-GCM bằng `KHOA_MA_HOA` (`src/ma-hoa.js`); mã MCP chỉ lưu dạng băm | Khóa mã hóa nằm cùng VPS với dữ liệu |
| Lộ nội dung tin khi mất tệp dữ liệu | Quyền tệp sao lưu chỉ cho chủ tài khoản (`umask 077`) | Nội dung tin trong SQLite không mã hóa |
| Lộ giao dịch thu chi | Bảng riêng, không vào `tin_nhan`, AI, MCP, Telegram; chỉ chủ tổ chức xem (`test/thu-chi.test.js`); chỉ lưu 4 số cuối tài khoản; tệp sao kê đọc trên trình duyệt, không gửi lên | Nằm không mã hóa trong SQLite và các bản sao lưu lên Google Drive. Thư đọc thẳng từ Gmail phải qua xác thực DMARC do Gmail ghi mới vào sổ. Thư vào qua địa chỉ chuyển tiếp không kiểm được điều này: người biết địa chỉ đó có thể gửi thư giả tên ngân hàng để thêm giao dịch sai. Email báo giao dịch nhận trước khi bật vẫn còn trong Hộp tin |
| Tin nhắn chứa lệnh lừa AI | Nội dung tin là dữ liệu, không phải lệnh; AI không tự gửi thư hay Zalo; lời dặn phải được duyệt (`src/rao-chan-hoc.js`) | AI có thể tách sai việc. Nếu nối GitHub và bật luồng `giao-github`, việc AI xếp nhóm "Claude tự làm" được đẩy thành issue, không chờ duyệt |
| Lộ mã MCP trong đường dẫn | Che khi ghi nhật ký; đổi mã được; không có quyền xóa hay gửi | Ai có đường dẫn thì đọc và sửa được việc |
| Gọi dồn dập từ ngoài | Giới hạn theo địa chỉ (`src/gioi-han.js`) | Bộ đếm mất khi khởi động lại |
| Mất dữ liệu | Tác vụ `sao-luu` 23 giờ hằng đêm; bản sao trước mỗi lần triển khai; trên VPS có thêm `sonicplan-saoluu.timer` chép sang Google Drive mỗi giờ (đã thấy bản 04:00 UTC ngày 13/12/2026) | Bản sao trước triển khai nằm cùng VPS |
| Claude ở trạm làm hỏng tệp | Lệnh máy và công cụ ngoài danh sách phải chờ bấm Cho phép (`public/tram-claude.mjs`) | Ghi và sửa tệp không hỏi trước; trạm chạy cùng tài khoản với web |
| Người khác giao việc cho Claude qua Telegram | Chỉ nhận lệnh người đã nối bot tự gõ trong trò chuyện riêng, bỏ tin chuyển tiếp; chỉ chủ tổ chức thấy đường dẫn nối; trần lượt mỗi ngày, `/dung` dừng hết (`src/giao-claude.js`, `test/giao-claude.test.js`) | Ai chiếm được tài khoản Telegram của chủ tổ chức thì giao và cho phép lệnh được, trạm chạy cùng tài khoản với web; khi đó bấm Nối lại Telegram hoặc đổi mã trạm |
| Đưa khóa lên git | `.gitignore` chặn `.env`, `.dev.vars`, `du-lieu/`; hook chặn khóa khi ghi tệp | Hook chỉ chạy trong phiên Claude Code |

## Khi nghi bị lộ

1. Xem trang Dữ liệu của bạn để biết ai đã mở, đã tải. Gỡ và tạo lại mã MCP, mã Zalo, mã lịch ở trang Kết nối. Khai mã Zalo mới cho `zalo-listener.service`, nếu không tin Zalo ngừng về. Đổi cả mã nhận việc, webhook, `THU_MA` và mã trạm Claude.
2. Thu hồi khóa ở nơi cấp: Google, BotFather, hãng AI, GitHub.
3. Dừng `sonicplan.service`. Sao lưu: `bash may-chu/sao-luu-csdl.sh du-lieu/sonicplan.sqlite`. Chạy `may-chu/xoay-khoa.js` với các biến `KHOA_MA_HOA_CU`, `KHOA_MA_HOA`, `DB_FILE` như đầu tệp đó hướng dẫn. Báo thành công thì đặt `KHOA_MA_HOA` mới vào `may-chu/.env`, rồi mới bật lại dịch vụ và xem trang Kết nối. Bỏ qua việc đặt khóa mới thì mọi kết nối coi như mất. Bản sao lưu cũ vẫn mở được bằng khóa cũ, nên bước 2 vẫn phải làm.

Nếu người lạ đang ở trong hệ thống thì dừng dịch vụ ngay, làm bước 2 và 3 trước, bật lại xong mới làm bước 1.

Báo lỗi bảo mật: nhắn trực tiếp người bảo trì (`DEPLOY.md`), không mở issue công khai.
