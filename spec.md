# Sonicplan: đặc tả yêu cầu

Cập nhật 13/12/2026, viết lại từ mã đang chạy. Thêm hay đổi tính năng thì sửa bảng tương ứng trong cùng PR.

- **Vấn đề:** việc cần làm nằm rải trong Zalo, Gmail, biên bản họp và đầu người dùng, nên dễ sót và trễ hạn.
- **Người dùng:** hiện có 1 người, là chủ tổ chức. Dữ liệu đã tách theo tổ chức để sau này thêm khách.
- **Người duyệt:** Nguyễn Nam Hải.

## Mốc

| Mốc | Ngày | Người duyệt |
|---|---|---|
| Nền tảng nhiều tổ chức, hộp tin, việc | 11/10/2026 | Nguyễn Nam Hải |
| Chuyển sang VPS, `plan.sonicapp.top` | 22/10/2026 | Nguyễn Nam Hải |
| Gỡ khu Dự án Hòa Lạc | 13/11/2026 | Nguyễn Nam Hải |
| Đủ tài liệu SDLC đợt 1-3 | 13/12/2026 | Nguyễn Nam Hải duyệt kế hoạch; chờ duyệt PR |

## Vai trò

| Vai trò | Làm được | Không làm được |
|---|---|---|
| Chủ tổ chức (`chu`) | Mọi thao tác trong tổ chức: duyệt lời dặn AI, gửi Zalo, chạy tác vụ bằng tay, cài trạm Claude, xóa tổ chức | Xem dữ liệu tổ chức khác |
| Thành viên (`thanh_vien`) | Xem và sửa việc, tin, dự án của tổ chức; tạo mã lịch | Việc quản trị: kết nối khác, luồng, hồ sơ, duyệt lời dặn, xuất dữ liệu, xem nhật ký truy cập, soạn prompt, gửi Zalo, chạy tác vụ, cài trạm Claude, xóa tổ chức (phần lớn kiểm ở `test/phan-quyen.test.js`; gửi Zalo ở `test/zalo-gui.test.js`; xóa tổ chức ở `test/xoa-to-chuc.test.js`; chạy tác vụ và cài trạm: chưa có) |
| Quản trị hệ thống (biến `QUAN_TRI`) | Khai mã bot Telegram | Không có thêm quyền trong tổ chức |
| Máy gọi vào (Zalo, thư, MCP, lịch) | Đúng một việc theo mã riêng | MCP không xóa, không gửi tin |

## Yêu cầu chức năng và tiêu chí nghiệm thu

| Mã | Yêu cầu | Tiêu chí nghiệm thu | Kiểm thử |
|---|---|---|---|
| CN1 | Nhận tin Zalo, thư Gmail về một hộp | Cùng một tin gửi hai lần chỉ lưu một; tin thiếu mã đúng thì bị từ chối | Sai mã thư: `test/nhan-thu-http.test.js`. Tin trùng, sai mã Zalo: chưa có |
| CN2 | AI tách việc từ tin, xếp vào dự án | Việc giống việc đang mở được gắn cờ nghi trùng; hết hạn mức AI thì không gọi tiếp. Dự án lấy theo tên hoặc từ khóa nêu trong tin, rồi theo cuộc trò chuyện, cuối cùng mới theo AI | `test/chong-trung-viec.test.js`, `test/het-han-muc-ai.test.js`, `test/xep-du-an.test.js` |
| CN3 | Quản lý việc theo hạn, dự án, thứ tự | Máy không tự đổi hạn việc nào; chạy lượt 23 giờ hai đêm liền thì hạn, giờ giữ nguyên. Cuộc hẹn đã qua tự đóng ở đúng ngày giờ thật; việc trễ mà 7 ngày không ai động tới, việc chưa có hạn mà 30 ngày không ai động tới thì vào Để sau, không tính là xong | `test/luong-phan-viec.test.js`, `test/dong-hen.test.js`, `test/de-sau.test.js` |
| CN4 | Đồng bộ Lịch Google hai chiều, lịch `.ics` | Lỗi đồng bộ hiện ở trang Kết nối; mã lịch sai trả 404; sửa việc không làm đổi giờ hay độ dài sự kiện | Đồng bộ: `test/google-lich.test.js`, `test/dong-bo-lich-loi.test.js`, `test/dong-bo-viec.test.js`. Lỗi hiện ở trang Kết nối, mã lịch sai: chưa có |
| CN5 | Telegram: bản tin sáng, nhắc việc, nút Xong, Dời, Bỏ, Đồng ý ngày đề nghị; nút chọn ngày cho việc mới | Không gửi trong giờ yên lặng; bấm nút thì việc đổi đúng và có nhật ký, nút của dòng khác còn dùng được; mỗi sáng hỏi tối đa 5 việc quá hạn; việc mới chưa có ngày có nút Mai, Tuần sau, Để sau, Bỏ, không bấm thì việc nằm lại | Giờ yên lặng: `test/luong.test.js`. Nút bấm: `test/rut-kinh-nghiem.test.js`, `test/viec-tre.test.js`. Nút chọn ngày: `test/may-tu-lam.test.js` |
| CN6 | Gửi Zalo khi người dùng bấm | Chỉ chủ tổ chức gửi được; quá 20 lần trong 10 phút thì từ chối; lệnh chờ quá 3 phút thì bỏ | `test/zalo-gui.test.js` |
| CN7 | Báo khi Zalo mất tín hiệu | Mất tín hiệu (kể cả chờ quét QR) thì báo trong 10 phút (ngưỡng mặc định 5 phút), trừ giờ yên lặng; Sonicplan vừa chạy lại thì chờ thêm một lượt 5 phút; báo một lần, nhắc lại mỗi ngày, có tín hiệu thì thôi. Đèn ở Tổng quan, Kết nối và báo cáo tuần theo cùng ngưỡng | `test/canh-zalo.test.js`, `test/nguong-zalo.test.js` |
| CN8 | Ghi nhớ và lời dặn AI học được | Lời dặn chỉ dùng sau khi chủ tổ chức duyệt | `test/vong-hoc-tap.test.js` |
| CN9 | Soạn prompt cho Claude, trang Claude qua trạm | Soạn prompt chỉ chạy khi bấm; chỉ chủ tổ chức cài được trạm | `test/soan-prompt.test.js`. Chỉ chủ cài trạm: chưa có, mã chặn ở `src/tram-claude.js` |
| CN10 | MCP cho Claude đọc và sửa việc, tạo và sửa dự án | Không có công cụ xóa hay gửi tin; mã sai thì bị từ chối | `test/mcp.test.js`. Không có công cụ xóa hay gửi: chưa có kiểm thử riêng |
| CN11 | Tải và xóa dữ liệu của tổ chức | Bản tải không có khóa; xóa phải gõ lại tên và giữ bản sao 30 ngày | `test/du-lieu.test.js`, `test/xoa-to-chuc.test.js` |
| CN12 | Báo ai đang chờ trả lời, kèm lịch hôm nay trong bản tin sáng | Đã trả lời thì không báo; bấm Bỏ qua thì chỉ báo lại khi người đó nhắn mới; không gửi gì cho người khác | `test/dang-cho.test.js` |
| CN13 | Giao việc cho người khác và hẹn ngày hỏi lại | Tới ngày chỉ nhắc chủ tổ chức, mỗi việc mỗi ngày một lần; câu hỏi chỉ đặt sẵn trong khung soạn, không có đường tự gửi | `test/viec-giao.test.js` |
| CN14 | Bộ nhớ theo người và việc, tìm mọi nơi, đề xuất gộp mục trùng | Điều AI suy ra không bao giờ mang nhãn lời người dùng; chưa duyệt thì không mục nào bị ẩn hay xóa; chat Telegram chỉ chủ tổ chức tìm thấy | `test/bo-nho-nguoi.test.js` |
| CN15 | Giao việc cho Claude Code từ Telegram, trả lời bằng nút, báo kết quả | Chỉ người đã nối bot giao được; tin Zalo, thư, tin chuyển tiếp không kích hoạt được; quá trần lượt mỗi ngày thì từ chối; có lệnh dừng hết | `test/giao-claude.test.js` |
| CN16 | Máy tự làm ba bước rồi báo: xếp dự án, gộp tin trùng, đóng việc khi người nhờ xác nhận | Mỗi việc có nút Hoàn tác, bấm hai lần chỉ chạy một lần, không ghi đè thứ người dùng đã đổi sau đó; tin ở nhóm nhiều người, câu chưa rõ, việc đã giao thì không tự đóng | `test/may-tu-lam.test.js` |
| CN17 | Lời nhờ giữa những người khác vào mục "Của người khác", không vào danh sách việc | Chỉ ghi khi rõ ai làm và không có dấu hiệu là việc của người dùng; có dấu hiệu thì hỏi; hết chỗ hỏi, hay tên gần giống một việc đã hỏi hoặc đang mở, thì ghi kèm "Có thể là việc của bạn"; mục này không có trong bản tin sáng, nhắc việc, lịch và báo cáo; bấm Của tôi thì thành việc, bấm hai lần chỉ ra một việc; mục giữ 30 ngày | Luật đọc tin: `test/viec-nguoi-khac.test.js`. Cả luồng: `test/muc-nguoi-khac.test.js` |

## Yêu cầu phi chức năng

| Mã | Yêu cầu | Chỉ tiêu | Đo ngày 13/12/2026 |
|---|---|---|---|
| PCN1 | Tốc độ phía máy chủ | Yêu cầu trên 300 ms bị ghi nhật ký "Yêu cầu chậm" để sửa (`may-chu/chay.js`) | `/api/zalo`, `/api/tin` và `/api/phien-ban` có lúc vượt, cao nhất trong phần nhật ký đã xem trên 1 giây |
| PCN2 | Tốc độ người dùng thấy | Chưa có chỉ tiêu, chờ PM chọn | Trung vị 10 lần gọi qua Chrome: việc 239 ms, tin 470 ms, tổng quan 150 ms |
| PCN3 | Quy mô | 1 người dùng; cơ sở dữ liệu hiện có 10.274 tin, 607 việc | Tệp SQLite 34,6 MB. Chưa thử tải nhiều người |
| PCN4 | Tác vụ hẹn giờ | Lỗi thì ghi nhật ký và báo Telegram, không báo lặp trong 6 giờ | Từ 13/11: 71 lượt lỗi trên 23.406 lượt (0,3%) |
| PCN5 | Trợ năng | WCAG 2.2 A, AA: 0 lỗi mức nghiêm trọng ở 15 trang, hai khổ, sáng và tối | Đạt, kiểm ở mỗi PR |
| PCN6 | Điện thoại | Không cuộn ngang ở khổ 390 px | 14 trên 14 trang đạt trên trình duyệt giả lập điện thoại |
| PCN7 | Giới hạn gọi từ ngoài, mỗi phút mỗi địa chỉ | `/nhan/viec` 20, MCP 120, `/nhan/` khác 300, `/lich/` 60 | Theo `src/gioi-han.js` |
| PCN8 | Sao lưu | Trước mỗi lần triển khai, giữ 7 bản, phải qua `integrity_check` | 5 bản ngày 13/12 |

## Ngoài phạm vi

- Không tự gửi thư, không tự gửi tin Zalo. AI chỉ soạn nháp, người dùng bấm gửi (PM dặn 16/10/2026, giữ lại 13/12/2026).
- Không để AI tự đổi lời dặn khi chưa được duyệt.
- Không lưu số thẻ, mật khẩu, mã OTP, số giấy tờ vào ghi nhớ.
- Không quản lý quảng cáo, không dựng hay đăng video.
