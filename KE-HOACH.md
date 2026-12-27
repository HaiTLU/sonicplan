# Kế hoạch: sửa cách sắp lịch và xếp dự án

PM duyệt ngày 26/12/2026, đợt 2 (phần 5 và 6) ngày 27/12/2026. Bản cũ (Hệ thống rút kinh nghiệm) nằm trong lịch sử git. Tệp này không ghi tên người, tên việc thật vì kho công khai.

## Vì sao làm

Mỗi đêm lúc 23:00 máy đổi hạn của mọi việc chưa xong sang ngày mai, kể cả cuộc hẹn đã diễn ra. Vì vậy sáng nào danh sách cũng có việc không còn gì để làm. Nhiều việc bị xếp sai dự án hoặc chưa có dự án.

## PM đã chốt

1. Cuộc hẹn đã qua mà chưa bấm: tự đóng ở đúng ngày giờ thật, không báo.
2. Việc quá hạn: giữ hạn thật. Bản tin 8h nêu tối đa 5 việc trễ, mỗi việc một ngày đề nghị và nút Đồng ý, Xong, Bỏ.
3. Trễ quá 7 ngày mà không ai động tới: vào mục Để sau, không tính là xong. Thứ Hai liệt kê một lượt.
4. Máy được tự làm rồi báo kèm nút Hoàn tác, chỉ ba bước: xếp dự án khi chắc, gộp việc trùng rõ, đóng việc khi chính người nhờ xác nhận đã xong.

5. Việc mới chưa có ngày: hỏi ngay trong tin báo mỗi giờ, nút Mai, Tuần sau, Để sau, Bỏ. Không bấm thì việc nằm lại; 30 ngày không ai động tới thì vào Để sau.
6. Lời nhờ giữa những người khác: ghi kèm tên người làm vào một mục riêng, không vào danh sách hằng ngày; bấm một nút thì thành việc của người dùng.
7. Phiên Claude làm xong một việc thì tự ghi xong kèm đường dẫn kết quả.

## Sáu phần, mỗi phần một PR

- [x] **Phần 1, nhánh `claude/sap-lich-1-dung-doi` (PR 229).**
  - [x] Bỏ bước đổi hạn và tự ghi xong lúc 23:00 (commit riêng, đứng đầu).
  - [x] Bản tin và trợ lý bỏ cuộc hẹn đã qua; quá hạn nêu tối đa 5 việc.
  - [x] Thư nhắc của Lịch Google không thành việc mới.
  - [x] Lần dọn dữ liệu không vào lịch sử học.
  - [x] Phản biện (sáu vòng) và biên nhận.
  - [x] Gộp 15:48 ngày 26/12; bản chạy thật trả lời đúng, hai cuộc hẹn đã qua rời danh sách. Lượt 23:00 đầu tiên: xem `TIEN-DO.md`.
- [x] **Phần 2, nhánh `claude/sap-lich-2-ngay-gio` (PR 230).** Đọc đúng ngày giờ trong tin; nhận ra việc trùng; giữ độ dài cuộc họp trên Lịch Google; việc mở lại không bị đóng lần nữa.
  - [x] Đọc ngày, đọc giờ theo từng mốc kèm buổi; tin nhắc lại không đẩy hạn.
  - [x] Nhận việc trùng: khác số, khác kỳ, khác tên người là hai việc; nút Gộp chuyển ngày giờ mới.
  - [x] Đồng bộ Google giữ độ dài cuộc họp; việc mở lại không bị đóng lần nữa.
  - [x] Siết luật nhận cuộc hẹn (góp ý của phần 1).
  - [x] Phản biện vòng một (bốn người đọc): mười lỗi chặn, đã sửa kèm bài thử.
  - [x] Phản biện vòng hai (ba người đọc): năm nhóm lỗi, đã sửa. Nhóm lớn nhất là luật nhận ngày: đổi từ "phải có chữ chứng minh" sang "tin AI, chỉ nghi ngờ ngày gửi".
  - [x] Phản biện vòng ba (hai người đọc): sáu lỗi, đã sửa kèm bài thử. Việc phải làm thì nghiêng về hôm nay, lời dời thì phải kèm giờ, ngày hay buổi.
  - [x] Phản biện vòng bốn (hai người đọc): bảy lỗi, năm lỗi do chính phần vá vòng ba. Đã sửa bằng cách bỏ bớt: tin trước, tiêu đề thư không còn tự điền ngày giờ.
  - [x] Phản biện vòng năm (hai người đọc, tiêu chí đạt đặt bằng số từ trước): phần đọc ngày và gộp tin đạt; phần giờ hẹn còn một lỗi hiếm ở tin không dấu có tên người, đã sửa kèm bài thử.
  - [x] Đọc lại phần sửa cuối, hai lượt, mỗi lượt một người đọc mới: đều duyệt.
  - [x] Biên nhận, gộp 20:48 ngày 26/12; bản chạy thật trả lời đúng.
- [x] **Phần 3, nhánh `claude/sap-lich-3-dong-hen` (PR 231), migration 0061.** Tự đóng cuộc hẹn; mục Để sau; bản tin có nút.
  - [x] Tự đóng cuộc hẹn 3 giờ sau giờ hẹn, giữ sự kiện trên Lịch; ngày giờ mới chưa tới thì mở lại.
  - [x] Mục Để sau cho việc trễ quá 7 ngày; sáng thứ Hai liệt kê một lượt.
  - [x] Bản tin 8h hỏi tối đa 5 việc trễ, mỗi việc một ngày đề nghị và ba nút.
  - [x] Trang Việc có cột Để sau và nút Đưa về; kiểm nền sáng, nền tối, cỡ điện thoại.
  - [x] Phản biện (ba người đọc), sửa các lỗi bị trả về; một người đọc riêng phần vá: duyệt.
  - [x] Một người đọc bản gộp với phần 2: duyệt.
  - [x] Biên nhận, gộp 20:58 ngày 26/12; bản chạy thật trả lời đúng.
- [x] **Phần 4, nhánh `claude/sap-lich-4-du-an` (PR 232), migration 0062.** Ngừng dự án; xếp dự án theo cuộc trò chuyện; ba bước máy tự làm.
  - [x] Dự án của việc mới lấy theo tên nêu trong tin, rồi dự án của cuộc trò chuyện, tên nhóm hoặc người gửi, cuối cùng mới tới AI.
  - [x] Ngừng dự án: không nhận việc mới, giữ việc cũ và lịch sử; MCP có công cụ tạo và sửa dự án.
  - [x] Ba bước máy tự làm rồi báo kèm nút Hoàn tác: xếp dự án, gộp tin trùng, đóng việc khi người nhờ xác nhận.
  - [x] Trang Trợ lý có danh sách máy đã làm; kiểm nền sáng, nền tối, cỡ điện thoại.
  - [x] Phản biện (ba người đọc): tám lỗi chặn, đã sửa kèm bài thử; hai người kiểm phần sửa: duyệt.
  - [x] Một người đọc bản gộp với phần 3: duyệt. Phần sửa các góp ý nhỏ bị một người đọc khác trả về vì đóng nhầm việc; đã tách bước đếm và bước đóng, bỏ hai chỗ vá, một người đọc lại.
  - [x] Biên nhận, gộp 21:12 ngày 26/12; bản chạy thật trả lời đúng. Dự án, từ khóa và việc cũ đã xếp lại qua MCP trưa 27/12.
- [ ] **Phần 5, nhánh `claude/sap-lich-5-chua-co-ngay` (PR 234), không migration.** Hỏi ngày cho việc mới; việc chưa có hạn để lâu thì vào Để sau.
  - [x] Tin báo mỗi giờ có hàng nút chọn ngày; bấm một nút không làm mất nút của dòng khác.
  - [x] Việc chưa có hạn 30 ngày không ai động tới thì vào Để sau; danh sách sáng thứ Hai tối đa 30 việc.
  - [x] Nhãn "[Claude làm xong]"; việc đóng bằng nhãn không nhận tin mới; việc đóng khi dọn dữ liệu không tính vào số đã xong.
  - [x] Phản biện: ba người đọc, rồi ba lượt đọc phần sửa. Hai lượt giữa trả về ba lỗi, đã sửa kèm bài thử; lượt cuối duyệt.
  - [x] Biên nhận, gộp 14:31 ngày 27/12; bản chạy thật trả lời đúng.
  - [ ] Kiểm trên bản chạy thật: tin mỗi giờ có nút chọn ngày, lượt dọn 23h, danh sách sáng thứ Hai.
  - Không sửa: giờ người dùng tự nhắn riêng mà câu không có chữ hẹn ("5h anh Bình nhé") vẫn là hạn chót. Ba bản sửa đều bị người đọc trả về nên đã dừng, xem quyết định 39.
- [ ] **Phần 6, nhánh `claude/sap-lich-6-viec-nguoi-khac`, không migration.** Mục "Của người khác" cho lời nhờ giữa những người khác.
  - [x] AI trả thêm mảng `viec_nguoi_khac`; máy kiểm lại từng dòng bằng luật cố định, chưa chắc mà có dấu hiệu là việc của người dùng thì hỏi.
  - [x] Tin báo mỗi giờ có khối "Của người khác", nút Của tôi; trang Việc có mục gập sẵn; MCP đọc được mục này.
  - [x] Phản biện lượt đầu: ba người đọc đều trả về. Đã đảo mặc định của luật thành không ghi, sửa ô hỏi, nút Của tôi, tin báo mỗi giờ và câu trả lời AI bị cắt, đều kèm bài thử.
  - [x] Phản biện lượt hai: hai người duyệt, một trả về vì đơn vị, chức danh được gọi bằng "@", "ơi" bị ghi mà không hỏi. Đã sửa chỗ này và phần lớn các điểm nên sửa, đều kèm bài thử.
  - [x] Đo trên 206 lô tin thật, AI do Claude đóng vai: 33 lời nhờ vào mục, không có việc nào của người dùng; danh sách việc 98 so với 95 của bản đang chạy, câu hỏi 35 so với 34.
  - [x] Đo trên 270 câu do người không xem luật viết: 153 câu không được ghi thì máy ghi một, là câu hỏi thăm việc của người khác.
  - [x] Phản biện lượt ba, chỉ đọc phần sửa: hai người duyệt. Sửa thêm hai chỗ làm mất lời nhờ mà không để lại dấu. Một là việc khác có tên gần giống bị coi là nhắc lại, nay ghi vào mục. Hai là câu hỏi quá 3 ngày không ai trả lời vẫn bị coi là còn chờ, nay hỏi lại.
  - [x] Đọc lại phần sửa ba lần nữa, một người đọc, lần nào cũng duyệt. Sửa thêm: tên chỉ gần giống thì máy không đổi hạn của việc người dùng đã nhận; lời nhắc sau cùng ngày mà không nêu giờ thì dòng giữ giờ cũ.
  - Không sửa, người dùng còn gặp: tên đơn vị, chức danh lạ hay viết tắt chữ thường bị coi là tên người; tên viết hoa cả chữ bị hỏi thừa; hai lời nhờ tên gần giống, cùng người làm, cùng cuộc trò chuyện thì có khi chung một dòng ở mục, và dòng đó chỉ giữ tên của lời nhờ đầu; người dùng đã nhận một việc rồi người ta giục sớm hơn mà AI đặt tên khác thì hạn của việc giữ nguyên, lời giục nằm ở mục; Telegram không gửi được thì mất câu hỏi của lượt đó; máy tắt đúng lúc đang gửi câu hỏi thì có lần nhận hai câu giống nhau; bấm Của tôi, đổi tên việc rồi bỏ thì lần nhắc sau thêm một việc.
  - [ ] Sau hai ngày chạy thật: đọc lại mục này và các tin gọi tên người dùng mà không sinh việc.

## Cách làm mỗi phần

- Kiểm thử hỏng trước, sửa mã sau, rồi chạy cả bộ `npm test`. Có giao diện thì chạy thêm `scripts/kiem-tro-nang.mjs`.
- Phản biện từ diff, chấm SDLC từ 70 điểm, job `kiem` và `tro-nang` đạt thì mới gộp.
- Gộp vào `main` là máy chủ tự cập nhật. Không gộp trong 7:50-8:10, 16:50-17:10, 22:50-23:10 vì phút bị lỡ không chạy bù.
- Có lỗi thì đẩy commit revert. Riêng commit đầu của phần 1 (bỏ đổi hạn) giữ lại.
