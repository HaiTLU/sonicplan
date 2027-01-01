# Nhật ký thay đổi

Ghi theo [Keep a Changelog](https://keepachangelog.com/vi/1.1.0/), đánh số theo [SemVer](https://semver.org/lang/vi/): số giữa tăng khi thêm tính năng, số cuối tăng khi sửa lỗi.

## [Chưa phát hành]

Memory của PM chuyển từ ThangLong_KB sang kho second-brain (18/10/2026). Có migration 0034 (bảng `cau_hoi_ai`), 0035 (cột `de_xuat`, `tin_nhan_id`) và 0036 (bảng `prompt_claude`).

### Đổi lớn
- Nút đổi sáng tối ở đầu trang thành nút gạt nhật thực (PM chọn 31/12/2026): nền sáng thì mặt trăng đứng cạnh mặt trời, chuyển sang tối thì mặt trăng trượt tới che kín mặt trời. Máy bật giảm chuyển động thì đổi ngay, không trượt. Trình đọc màn hình đọc là công tắc "Chế độ tối". Ảnh Mặt Trăng của NASA's Scientific Visualization Studio, ảnh Mặt Trời của NASA/SDO và nhóm AIA. Hình ở `public/nut-nhat-thuc.css`.
- Trang Thu chi (PM duyệt 30/12/2026, migration 0063): đọc email báo giao dịch của BIDV, TPBank, MoMo trong Gmail đã nối, nhập sao kê .xlsx và .csv, thêm tay; tổng tiền vào, tiền ra và theo nhóm của từng tháng. Sửa nhóm một lần thì lần sau tự xếp. Giao dịch giống nhau từ nhiều nguồn được đánh dấu nghi trùng, chưa tính vào tổng, để người dùng chọn. Chỉ nhận thư ngân hàng đã qua xác thực của Gmail. Mặc định tắt; bật ở trang Thu chi. Khi bật, email báo giao dịch không vào Hộp tin và không gửi cho AI; email sao kê, khuyến mại của ngân hàng vẫn vào Hộp tin. Chỉ chủ tổ chức xem được.
- Lịch việc xong ở trang Hiệu suất (PM chọn 30/12/2026): mỗi ô là một ngày, càng nhiều việc xong thì ô càng đậm, tối đa 26 tuần. Bấm hoặc chạm một ô thì mở danh sách việc xong trong ngày đó; phím mũi tên đi giữa các ngày. Ngày không xong việc nào khác với ngày chưa có dữ liệu. Lịch tính theo ngày bấm Xong.
- Việc lượt dọn 23h từng tự ghi xong sau nhiều lần dời (từ 12 đến 25/12/2026) không còn tính vào số việc đã xong ở báo cáo tuần, bản tổng hợp, trang Hiệu suất, Tổng quan, Dashboard và số "xong trong 7 ngày" của dự án. Vì vậy số xong, trung bình mỗi ngày và sức làm ở các trang này giảm so với trước. Sự kiện Lịch đã qua, cuộc hẹn máy tự đóng và việc bạn xác nhận xong lại sau đó vẫn tính. Dữ liệu cũ giữ nguyên.
- Mục "Của người khác" (PM chọn 27/12/2026): lời nhờ giữa những người khác được ghi kèm tên người làm và người nhờ, không vào danh sách việc, bản tin sáng, nhắc việc, lịch và báo cáo. Chỉ lấy lời nhờ trong nhóm, và trong thư có lời chào hay câu gọi nêu đúng tên người làm. Lời nhờ người khác trong tin nhắn riêng thì máy hỏi; hết chỗ hỏi, hay tên gần giống một việc đã hỏi hoặc đang mở, mới ghi vào mục. Tin báo mỗi giờ nêu tối đa 5 dòng, mỗi dòng có nút Của tôi; giờ nào chỉ có loại này thì chờ gửi cùng tin sau. Trang Việc có mục này, gập sẵn, giữ 30 ngày, hiện tối đa 100 dòng. Bấm Của tôi thì thành việc của người dùng, trừ khi đang có việc mở trùng hẳn tên, và trùng cả ngày nếu lời nhờ có nêu ngày. Bấm rồi lại bỏ việc đó thì lần nhắc sau dòng trở lại mục. Phiên Claude xem được mục này qua MCP, lựa chọn `cua_nguoi_khac` của công cụ liệt kê việc.
- Máy chỉ ghi vào mục này khi đủ ba điều: câu nhờ có nguyên văn trong tin; tên người làm đứng đúng chỗ người phải làm ("@Lan", "Lan ơi", "Lan gửi bảng kê"), hoặc người gửi tự nhận ("để em gửi ạ"); và không có dấu hiệu là việc của người dùng. Dấu hiệu là tin nhắc tên họ, gọi cả nhóm, cuộc hẹn, lời dời lịch. Câu không gọi người làm bằng "@Lan" hay "Lan ơi" thì tính thêm hai dấu hiệu: họ vừa nói, tin khác nhắc tên họ. Có dấu hiệu thì hỏi. Không rõ ai làm mà cũng không có dấu hiệu thì bỏ như trước.
- Các câu sau tính là chưa rõ ai làm: câu kể ("Lan hỏi bảng kê"), chuyện đã qua ("hôm qua Lan gửi rồi"), câu còn một người không nêu tên phải làm ("Lan gửi bảng kê, anh duyệt giúp em"), thẻ gọi chỉ nhắc tới người đó ("theo ý @Lan"). Người được nhờ chuyển lại lời nhờ, hay người dùng nhận làm ở tin sau thì máy hỏi. Người làm là đơn vị, đội hay chức danh ("Phòng Đọc", "Team ơi", "anh Trưởng phòng") thì máy hỏi, vì có khi người dùng ở trong đó hay giữ chức đó. Máy nhận ra loại này theo một danh sách chữ hay gặp. Tên nằm ngoài danh sách, viết tắt bằng chữ thường, hay gõ không dấu trong một tin có dấu vẫn có thể bị coi là tên người và ghi vào mục.
- Câu hỏi về việc của người khác dùng tối đa một nửa số ô hỏi. Hết chỗ thì ghi vào mục này kèm chữ "Có thể là việc của bạn", đứng đầu mục và đầu khối trong tin báo.
- Người ta nhắc lại lời nhờ chưa chắc thì máy không hỏi lại trong ba trường hợp: câu gửi trong 3 ngày qua còn chờ trả lời; việc từ chính cuộc trò chuyện đó đang trong danh sách hằng ngày; người dùng đã chọn Không trong 30 ngày. Lần nhắc có ngày giờ khác thì vẫn hỏi, trừ khi đã chọn Không. Tên việc gần giống mà không trùng hẳn ("bảng kê kho sách", "bảng kê kho tranh") thì có khi là việc khác: máy không hỏi thêm mà ghi vào mục, kèm chữ "Có thể là việc của bạn". Ô hỏi được gửi ngay sau cuộc trò chuyện sinh ra nó, nên cuộc sau gặp lỗi thì câu hỏi vẫn tới.
- Cùng cuộc trò chuyện nhắc lại lời nhờ đó trong 30 ngày thì giữ một dòng, lấy ngày giờ mới; lời nhắc sau cùng ngày mà không nêu giờ thì giữ giờ cũ. Lời nhờ có tên chỉ gần giống mà nêu ngày khác thì không đổi ngày của việc người dùng đã nhận hay của dòng chưa chắc: máy thêm một dòng. Dòng đã báo mà nay có thể là việc của người dùng thì được báo lại. Tin do AI dự phòng đọc: lời nhờ chắc chắn của người khác thì bỏ như trước, vì AI này hay nhầm người làm; chưa chắc thì hỏi như trên.
- Câu trả lời của AI dự phòng khi tách việc bị cắt giữa chừng thì hỏi lại một lần với giới hạn gấp đôi. Trước đây việc của cả lô bị mất mà không có dấu hiệu nào. Vẫn bị cắt, hay lần hỏi lại gặp lỗi, thì tin của lô đó tính vào số tin không tách được ở Tổng quan, và máy làm tiếp cuộc sau. Cuộc đó có tin mới thì AI vẫn được đọc lại các tin này.
- Lọc chuyện ăn uống, quà cáp theo đúng dấu của tên việc. Trước đây "Xác nhận hóa đơn" bị coi là "nhận hoa", "Chuyển hồ sơ dự án sang phòng Pháp chế" bị coi là "ăn sáng", và việc bị bỏ.
- Hỏi ngày cho việc mới (PM chọn 27/12/2026): trong tin báo mỗi giờ, việc mới chưa có ngày có một hàng nút Mai, Tuần sau, Để sau, Bỏ mang số của dòng. Ngày tính lúc bấm; Tuần sau là thứ Hai tuần sau, gặp ngày nghỉ lễ dương lịch thì lùi một ngày. Không bấm thì việc nằm lại, máy không tự đặt ngày. Việc con đi theo việc cha nên không có hàng nút này.
- Việc chưa có hạn mà 30 ngày không ai động tới thì vào Để sau, như việc trễ 7 ngày. Việc con chờ việc cha được cất hay đóng trước; việc cha chưa có hạn thì chờ khi còn việc con có hạn hoặc mới thêm. Danh sách sáng thứ Hai nêu tối đa 30 việc, việc của dự án đang chạy trước, kèm số việc còn lại; việc cất khi dọn dữ liệu thì không nêu.
- Bấm một nút trong tin Telegram thì chỉ gỡ nút của đúng dòng đó, kể cả khi tin vừa có nút chọn ngày vừa có nút Hoàn tác. Bấm nhanh nhiều nút thì kết quả của mọi nút đều được ghi vào tin. Tin gửi đã lâu, Telegram không trả lại chữ, thì tin giữ nguyên và bot chỉ trả lời nhanh.
- Lý do mở đầu "[Claude làm xong]" dành cho phiên Claude ghi xong việc vừa làm, kèm đường dẫn kết quả; mô tả công cụ sửa việc qua MCP nêu cả hai nhãn. Việc ghi xong bằng nhãn này hoặc "[Sửa dữ liệu]" không nhận tin mới: ai nhờ lại thì thành việc mới. Người dùng bấm Xong trên việc đó (tin Telegram cũ) thì từ đó tin sau lại là lời nhắc.
- Việc ghi xong khi dọn dữ liệu không tính vào các số đếm theo ngày, theo tuần: báo cáo tuần, bản tổng hợp, trang Hiệu suất, Tổng quan, Dashboard, số "xong trong 7 ngày" của dự án. Lý do: việc đã xong từ trước, ngày ghi xong không phải ngày làm xong. Trò chơi ở đầu trang Hiệu suất giữ nguyên cách tính: việc dọn cũng được tính như khi bấm Xong. Tổng "x/y việc xong" của dự án và tiến độ của việc cha vẫn tính, vì việc đã xong thật. Việc phiên Claude làm xong thì tính ở mọi nơi.
- Cảnh báo "việc biến mất" không đếm việc người dùng bấm Bỏ trên Telegram và việc hủy khi dọn dữ liệu.
- Đặt hạn lần đầu cho việc chưa có hạn, hay bấm đúp nút chọn ngày, không còn bị tính là người dùng dời hạn, hay là AI đọc sai hạn.
- Thông báo cuộc gọi Zalo do chính người dùng gọi đi không đưa cho AI tách việc nữa, kể cả khi tới cùng lúc với tin khác hay nằm trong các tin trước của cuộc trò chuyện, nên không còn sinh ra việc "Gọi cho ...".
- Giữ nguyên hạn việc (PM dặn 26/12/2026): tác vụ 23h thôi dời việc chưa xong sang mai và thôi tự ghi xong việc đã dời 3 lần, chỉ còn đóng sự kiện Lịch đã qua và nâng ưu tiên việc sắp đến hạn. Bản tin nêu tối đa 5 việc quá hạn, việc gắn sao trước rồi tới việc mới trễ.
- Cuộc hẹn đã qua giờ (họp, gặp, dự, khám) không còn hiện ở bản tin 8h, 17h, tin báo việc mới, kế hoạch ngày, báo cáo tuần, bản tổng hợp, trang Hiệu suất, các lệnh `/viec`, `/chat`, `/hoi`, bản tổng quan Claude đọc qua MCP và đề xuất của trợ lý, không tính vào cảnh báo quá tải. Luật nhận cuộc hẹn ở `src/viec-qua-gio.js`: giấu nhầm việc phải làm hại hơn bỏ sót cuộc hẹn, nên không chắc thì vẫn nêu.
- Các danh sách có giới hạn dòng (lệnh Telegram, thẻ Việc sắp tới, Dashboard, danh sách Claude đọc qua MCP) xếp việc hôm nay trước, rồi mới tới việc trễ. Kế hoạch ngày chỉ nhận các việc trễ bản tin đã nêu. Danh sách đưa cho AI ở `/chat`, `/hoi` và bản tổng hợp dành cho việc trễ tối đa một nửa số dòng khi phải cắt, để câu "mai có việc gì" vẫn thấy việc ngày mai; `/chat`, `/hoi` báo thêm cho AI còn bao nhiêu việc không liệt kê.
- Trợ lý không còn đề xuất dời hạn việc trễ, và biết tin nào đã thành việc nên không đề xuất tạo lại. Tin có cả cuộc hẹn và việc phải làm thì việc thứ hai vẫn được đề xuất.
- Tin mới trùng một việc có hạn đã qua mà hẹn ngày khác: việc nhận ngày mới, không mang giờ cũ sang. Cuộc hẹn đã qua hoặc vừa xong chỉ nhận tin nhắc lại đúng ngày giờ đó; lần hẹn sau thành việc mới, không đổi giờ của một cuộc hẹn khác đang chờ có tên gần giống hoặc chỉ khác số ("Phỏng vấn ứng viên 2" và "3"). Việc mới được gắn cờ "có thể trùng" để gộp trên web nếu thật là một cuộc.
- Cuộc hẹn và việc phải làm quanh nó ("Họp giao ban", "Gửi biên bản họp giao ban") không gộp vào nhau, theo cả hai chiều, kể cả khi cuộc hẹn chưa tới giờ. Đã có cuộc họp 9h mà tin mới nói "chiều nay họp" thì thành cuộc thứ hai.
- Hạn chót của một cuộc gặp nằm ở tin khác trong cùng cuộc trò chuyện hoặc ở câu nhắn bot ("gặp cô Hoa trước 17h") được ghi một dòng "[Hạn chót]" vào ghi chú của việc, nên qua giờ đó việc vẫn được nêu. Tin sau nói rõ giờ hẹn thì dòng này được gỡ.
- Giờ trong tin chỉ được coi là giờ của cuộc hẹn khi gắn với chữ hẹn (họp, gặp, qua phòng...). "Anh gặp cô Hoa nhé, phòng đóng cửa lúc 16h30", "gặp cô cho kịp 15h", "11h thầy đi rồi", "10h thầy phải lên lớp", "trước 17h qua email", "8h phải có dự toán họp", "tối nay họp chi bộ - 15h chốt danh sách" thì qua giờ đó việc vẫn được nêu; "chốt lịch họp 15h" là giờ họp. Tên như "Gặp cô Hoa khớp điểm" là việc phải làm, không phải cuộc hẹn.
- Đọc giờ trong tin không còn nhầm "Sáng thứ 3 họp khoa", "Sáng 4/1 họp khoa" thành 3h và 1h sáng, nên cuộc họp không bị coi là đã qua trước khi diễn ra. Giờ cũng không dính sang ý bên cạnh: "Mai họp khoa 9h, chiều gặp cô Hoa" là họp 9h, không phải 21h, và cuộc gặp buổi chiều không nhận 9h.
- Thư nhắc sự kiện của Lịch Google (tiêu đề mở đầu "Thông báo:") bị ẩn ngay khi về, không thành việc mới. Thư mời và thư báo đổi lịch vẫn đọc.
- Việc đã giao được nhắc vào ngày hỏi lại và một lần hôm sau, rồi thôi. Lỡ cả hai ngày (máy tắt, Telegram hỏng) thì nhắc bù một lần.
- Lần sửa việc có lý do mở đầu "[Sửa dữ liệu]" không vào lịch sử học và các chỉ số học của AI.
- Tin nhắc lại một việc mà không ai nêu ngày ("anh gửi chưa ạ") không còn đẩy hạn việc đó; lịch sử việc có thêm dòng "Tin nhắc lại". Tin nêu ngày mới thì hạn đổi theo, kể cả ngày nằm ở tin trước, ở tiêu đề thư hay viết theo cách mã không đọc được ("dời sang sau lễ"). "Chiều anh gửi nhé", "gửi em trước 17h", "chuyển về phòng em trước 17h" là hôm nay; tin chỉ đáp "ok em" thì giữ ngày hôm nay mà AI đọc từ tin trước gửi cùng ngày. Tin trước và tiêu đề thư chỉ để tin ngày AI đưa: "Biên bản họp ngày 25/12" không tự thành hạn 25/12, "nhớ mang tài liệu họp nhé" không đổi giờ họp. Tin nhờ làm gấp hoặc có vẻ cần trong ngày ("trước khi về", "đang cần luôn") thì kéo hạn còn xa của việc phải làm về hôm nay, không đẩy hạn đã trễ. Hai việc trùng hệt tên, cùng ngày thì gộp dù AI xếp vào hai dự án, trừ việc gắn sao, đã giao, việc con và sự kiện từ Lịch.
- Đọc ngày trong tin đúng hơn: "một" không còn thành "mốt", tên Mai không thành ngày mai, bỏ ngày nằm trong đường dẫn, gõ nhầm năm quanh Tết dương thì lấy năm sau theo thứ trong tuần. Tin không nói tới thời gian thì việc để trống hạn, không lấy ngày gửi. AI nhận giờ gửi theo giờ Việt Nam kèm thứ; trước đây là giờ UTC nên "mai" có lúc lệch một ngày.
- Tin dời lịch sang buổi khác mà không nói giờ mới ("9h sáng nay dời sang chiều nay", "dời sang tối nay") thì việc bỏ giờ cũ; chữ dời nói về việc khác, câu hỏi có dời không, hay lịch riêng của người nhắn ("tài liệu em chuyển vào tối nay", "mai anh họp rồi nên mình dời sang chiều mai nhé") thì giữ giờ. Tin chỉ đổi giờ ("họp khoa chuyển sang 14h") thì giữ ngày cũ. "9h đổi thành 14h" vẫn là một cuộc; trong ngày có nhiều ca cùng tên thì đổi đúng ca có giờ cũ nêu trong tin, một tin đổi giờ hai ca cũng vậy. Thông báo và lời đáp của bot nêu ngày giờ đang lưu ở việc.
- Đọc giờ trong tin theo từng mốc, kèm buổi đứng trước hoặc sau (`src/gio-viet.js`): "Tối nay 8h" và "8h, tối thứ 7" là 20h; "6h-17h" là 6h sáng, "2h-4h chiều" là 14h; đọc được "8h rưỡi", "trước 5 rưỡi", "9g30", "8-10h", "2:30 PM", tin gõ không dấu ("8h toi nha"). Chữ "tôi", "tới", "sang phòng", "sáng tạo" không còn đổi giờ. Tin có nhiều mốc giờ, viết "6 rưỡi", hay không dấu "8h toi" (tối hay tới) mà AI đã đọc ra giờ sáng thì giữ giờ của AI.
- Hai việc giống gần hết tên nhưng khác số thứ tự ("ứng viên 1", "ứng viên 2"), khác kỳ (tuần, tháng) hoặc khác tên người không còn bị gộp. Khác tên người thì gắn cờ "có thể trùng". Số phòng họp không phải số thứ tự. Một tin nêu hai buổi cùng tên ("họp khoa 2 buổi: 9h và 14h") thành hai việc.
- Nút "Gộp, hủy việc này" chuyển ngày giờ mới sang việc kia rồi mới hủy, ghi vào lịch sử việc kia, có hoàn tác. Cờ "có thể trùng" nêu ngày giờ của việc kia và báo khi việc đó đã xong. Bot Telegram nêu rõ việc nào vừa đổi ngày giờ, việc nào đã có sẵn và đang ghi giờ nào, việc nào có thể trùng.
- Tin gửi sau khi cuộc họp đã diễn ra mà hẹn thêm một cuộc cùng tên trong ngày thì thành việc mới. Tin kể chuyện một ngày đã qua ("hôm qua 14h họp khoa") không đổi giờ của cuộc đang chờ. Hạn chót của việc khác trong cùng cuộc trò chuyện không còn gán cho cuộc họp cùng giờ.
- Lịch Google: sửa tên hay đổi dự án của việc không còn rút cuộc họp dài xuống 30 phút; dời giờ, dời ngày thì giữ nguyên độ dài. Sự kiện vừa bị xóa trên Lịch thì không ghi đè.
- Việc người dùng mở lại không bị đóng lần nữa: Google Tasks được mở lại theo, và bước dọn 23h bỏ qua sự kiện đã mở lại từ giờ hẹn trở đi. Bấm Dời trên Telegram khi việc đã đóng thì mở lại rồi mới đặt ngày; việc đã gộp thì bot chỉ sang việc đang giữ. Một Task lỗi trên Google không chặn các việc khác, lượt sau thử lại.
- Sửa hạn của việc mà máy đọc nhầm năm thì hạn gốc theo hạn vừa sửa.
- Cuộc hẹn đã qua được máy tự đóng 3 giờ sau giờ hẹn (hẹn theo buổi: 3 giờ sau khi hết buổi), ghi đúng ngày giờ đã diễn ra, không nhắn. Sự kiện vẫn ở lại Lịch Google. Chạy ở bước dọn 23h và ngay trước bản tin 8h, 17h; lỗi ở một tổ chức không chặn tổ chức khác.
- Cuộc hẹn máy đã tự đóng mà nhận ngày giờ chưa qua thì mở lại, và hết giờ mới vẫn tự đóng, dù ngày giờ đổi trên Lịch Google, trên web, qua MCP, ở ô hỏi, ở đề xuất hay ở nút "Gộp, hủy việc này". Lịch sử ghi "Mở lại cuộc hẹn". Người dùng kéo cuộc hẹn sang hôm nay khi giờ cũ đã qua thì việc mở và để người dùng tự đóng. Bấm Hoàn tác thì cuộc hẹn về đã đóng như trước. Việc người dùng tự bấm Xong thì sửa ngày giờ vẫn là đã xong.
- Mục Để sau (migration 0061, cột `viec.de_sau_luc`): việc trễ quá 7 ngày mà không ai động tới thì rời mọi danh sách và con số hằng ngày, vẫn mở, không tính là xong. Không cất việc gắn sao và việc đã giao còn hẹn hỏi lại. Mở ra xem, sửa, kéo thả, bấm Bắt đầu hay Dừng, trả lời ô hỏi, làm một việc con đều là động tới việc; Claude đọc qua MCP thì không. Sửa hạn, gắn sao, bắt đầu làm, hẹn hỏi lại hoặc có tin mới nhắc tới thì việc tự quay lại. AI không gợi ý, không chấm độ nặng việc trong Để sau. Cất và đưa về bằng tay ở cột Để sau của trang Việc hoặc qua MCP (`de_sau`).
- Bản tin 8h có thêm một tin hỏi tối đa 5 việc quá hạn, mỗi việc một ngày đề nghị và nút Đồng ý, Xong, Bỏ; sáng sau hỏi các việc chưa hỏi trước, không bấm thì hạn giữ nguyên. Bản tin 17h chỉ nêu việc hôm nay và số việc quá hạn, hết việc hôm nay thì không gửi.
- Sáng thứ Hai liệt kê việc mới vào Để sau, mỗi việc có nút Giữ kèm hạn và nút Bỏ; danh sách này gửi khi mục Dọn cuối ngày hoặc Báo cáo tuần đang bật; báo cáo tuần ghi số việc trong Để sau và số việc chưa có hạn mà quá 7 ngày không ai động tới.
- Tin Telegram nêu nhiều việc: bấm nút của một việc thì chỉ gỡ nút của việc đó. Ngày ghi trên nút của tin cũ đã qua thì tính lại và nói rõ, các việc rải ra những ngày ít việc. Bấm Đồng ý trên tin cũ không đè lên hạn người dùng đã tự đặt.
- Bấm Xong, Bỏ hay đổi hạn trên Telegram nay ghi vào lịch sử việc và lịch sử dự án. Vì vậy chỉ số "Đúng việc" tính thêm các việc bỏ bằng nút, nên thấp hơn trước; vòng học hằng ngày chưa xét tự tắt trong 21 ngày đầu.
- Một tổ chức chặn bot không còn làm tổ chức khác mất bản tin và báo cáo tuần; nhật ký chạy ghi rõ tổ chức nào lỗi.
- Thư trả lời kéo theo thư cũ: máy chỉ đọc ngày giờ ở phần người gửi viết lần này, kể cả câu trả lời viết xen giữa các dòng trích của Gmail. Trước đây lúc gửi thư cũ ("vào lúc 14:05 ... đã viết") bị đọc thành giờ hẹn, ngày trong thư cũ làm đổi hạn việc đã có. Thư chuyển tiếp vẫn đọc phần được chuyển. Câu trả lời mở đầu bằng ngày ("Ngày 29/12 em nhé") vẫn là chữ mới.
- Xếp dự án cho việc mới theo thứ tự: tin nêu tên hoặc từ khóa của đúng một dự án; dự án của cuộc trò chuyện đó; tên nhóm hoặc người gửi; cuối cùng mới tới tên AI đưa. Bỏ cách đoán theo từng tiếng của tên dự án. Máy dò cả tin, không chỉ đoạn đầu; chữ nằm ở chữ ký thư không tính. Từ khóa viết tắt ngắn ("AI") chỉ khớp chữ viết hoa; tin có dấu thì "học viên" khác "học viện".
- Sửa dự án của một việc bằng tay thì việc sau của cùng cuộc trò chuyện vào dự án đó. Hoàn tác một lần máy xếp nhầm, hoặc kéo nhầm rồi bấm Hoàn tác, không làm mất dự án đã nhớ.
- Dự án ngừng nhận việc được (migration 0062, cột `du_an.ngung_luc`): việc và lịch sử cũ giữ nguyên, không nhận việc mới. Bấm ở ngăn Sửa của trang Dự án hoặc qua MCP. Ô hỏi cũ còn nút của dự án đã ngừng thì việc giữ nguyên và bot nói rõ, không chuyển sang dự án có tên gần giống.
- Không tạo được hai dự án có tên chỉ khác chữ hoa hoặc khoảng trắng. Đổi tên dự án thì ô hỏi đang chờ đổi theo.
- Máy tự làm ba bước rồi báo, mỗi việc một nút Hoàn tác (PM chọn 26/12/2026): xếp dự án khi tạo việc; gộp tin của người khác vào việc đã có; đóng việc khi chính người nhờ nhắn riêng một câu xác nhận đã nhận, đã xong. Mỗi lần làm là một dòng ở bảng `de_xuat_tro_ly`, khóa mở đầu `may:`.
- Gộp: người thứ hai nhờ cùng việc, trong cùng chuỗi thư hay cùng nhóm, thì có báo kèm giờ cũ và giờ mới; một người nhắc lại thì chỉ ghi lịch sử việc. Hoàn tác nhiều tin theo thứ tự nào thì việc gốc cũng về đúng giờ và ghi chú ban đầu; việc tách ra không báo lại là việc mới.
- Đóng: món được nhận phải đúng là món việc ấy gửi cho người đó. Nhận rồi báo thiếu ngay sau đó, còn người nhận khác, còn bước sau khi gửi, nhận "file" của việc gửi bản cứng, việc đang gộp lời nhờ của người khác hay cuộc hẹn chưa tới giờ thì chỉ gợi ý. Máy đã đóng mà người nhờ xin gửi lại thì có việc mới.
- Tin báo việc mới mỗi giờ nêu dự án máy xếp và vì sao, cờ "có thể trùng", các tin đã gộp, việc đã đóng. Quá 10 dòng thì chia nhiều tin; trước đây việc thứ 16 trở đi không được báo. Telegram từ chối một tin thì giờ sau chỉ gửi phần chưa tới; một tổ chức chặn bot không làm tổ chức khác mất tin. Tắt mục này lâu ngày rồi bật lại thì chỉ báo việc của 2 ngày gần nhất.
- Trang Trợ lý liệt kê việc máy đã tự làm và cuộc hẹn máy tự đóng trong 7 ngày, có nút Hoàn tác và Mở lại.
- MCP thêm công cụ `sonicplan_sua_du_an` (tạo, đổi tên, từ khóa, ngừng, nhận việc lại; không xóa); tham số sai kiểu thì báo rõ tham số nào, không tạo dở. `sonicplan_ds_du_an` trả thêm từ khóa và mốc ngừng.
- Vai trò và phạm vi việc của người dùng lấy từ hồ sơ ở trang Ghi nhớ, không còn viết cứng ở bước soạn prompt và bước xếp luồng thư.
- MCP: `sonicplan_ds_tin` trả kèm tệp của từng tin, thêm `co_tep` và `truoc_id` (lật trang). Đường mới `GET /nhan/mcp/tep/<id>` để hoalac và mr tải tệp đính kèm: mã chỉ nhận ở header Bearer, chỉ tệp của đúng tổ chức và tin chưa ẩn, có ghi nhật ký truy cập (PM duyệt 22/12/2026).
- Trạm 1.5.3: lượt hỏi trạm Claude dừng theo hạn phòng chờ (trừ 5 giây, trần 5 phút) như Codex, để máy chủ bỏ lượt thì trạm nhả khe Claude, không chặn hỏi đáp và quét đề xuất.
- Tách việc có dự phòng trạm Claude (thầy chọn 21/12/2026): Codex hỏng nhanh hoặc đang tạm dừng thì hỏi trạm Claude trước khi xuống khóa API và Workers AI.
- Codex tiết kiệm (thầy dặn 21/12/2026): trạm 1.5.2 gọi Codex bằng mô hình `gpt-6-luna`, suy nghĩ ít (`SONICPLAN_CODEX_MO_HINH` để đổi). Codex báo hết credits hoặc hạn mức thì máy chủ tạm dừng Codex 30 phút cho tổ chức đó, đi thẳng khóa API rồi Workers AI; dòng AI ở Tổng quan ghi mốc hết tạm dừng.
- Bộ đếm lượt Codex mỗi ngày (thầy yêu cầu 21/12/2026): mỗi lượt AI đi Codex qua trạm được đếm đạt hoặc lỗi (trạm lỗi, quá giờ, JSON hỏng) theo ngày giờ Việt Nam cho từng tổ chức, lưu ở `cai_dat` khóa `codex_dat_<ngày>`, `codex_loi_<ngày>`. Dòng AI ở Tổng quan và trang Tình trạng ghi thêm "Codex hôm nay: N lượt đạt, M lượt lỗi". Không thêm migration.
- Dashboard: mục "Rút kinh nghiệm" luôn hiện một dòng trạng thái. Chưa có số liệu (tác vụ 23h chưa chạy) thì báo "chưa có số liệu"; đã chạy mà chưa đủ 5 việc cùng kết cục thì báo "chưa đủ mẫu" kèm số hành động trong 14 ngày.
- Ô "AI của bạn" ở trang Kết nối chọn sẵn nhiều hãng (PM dặn 19/10/2026): Claude (Anthropic), OpenAI, Google Gemini, OpenRouter, DeepSeek, Groq, Mistral, xAI, hoặc hãng khác tương thích OpenAI. Chọn hãng là điền sẵn địa chỉ và mô hình gợi ý, sửa được; khóa vẫn lưu mã hóa theo tổ chức, kiểm trước khi lưu, lỗi thì quay về Claude Code rồi Workers AI. Không đổi phía máy chủ, không thêm lần gọi AI. Chưa kiểm bằng khóa thật của từng hãng: tên mô hình do hãng đổi, sai thì sửa ở ô Mô hình.
- Gỡ hẳn lớp FPT AI (PM dặn 19/10/2026): không còn ô chọn nhà cung cấp AI, ô nhập khóa FPT và nút "Tắt hẳn Claude" ở trang Kết nối. AI chạy như trước: Claude Code, rồi Workers AI. Tệp `du-lieu/khoa-fpt.enc` và `du-lieu/nha-cung-cap-ai.json` (nếu đã tạo) không còn dùng, xóa tay được.
- Khung báo lỗi trang: lỗi kiểu "Cannot read properties of undefined" (tab còn mã cũ sau khi máy chủ lên bản mới) thì nút đổi thành "Tải lại trang" và tải lại thật, không chỉ chạy lại mã cũ.
- Thợ Claude chỉ còn soạn prompt (PM dặn 19/10/2026), không làm việc trực tiếp trong Sonicplan. Nút "Soạn prompt" ở thẻ việc, ngăn sửa việc, đầu cột dự án và khối Đề xuất: một lần bấm là một lần gọi AI (Haiku 5.5 effort medium; tờ trình, hợp đồng, phân tích dùng Sonnet 5.5; không Opus). Prompt gồm bối cảnh (việc, hạn, dự án, tin gốc và người gửi, cuộc trò chuyện, liên kết tệp đính kèm và thư Gmail, ghi nhớ liên quan), phần yêu cầu do AI viết (đầu ra mong muốn, tiêu chí xong, các bước nên làm, giả định) và quy tắc (chỉ soạn nháp, không gửi gì ra ngoài). Lưu ở bảng `prompt_claude` để mở lại và "Copy prompt" mà không tốn thêm AI. Không có đường nào tự soạn.
- Đã gỡ: giao Claude chạy trên GitHub Actions (luồng `sonicplan-claude.yml`, `/nhan/claude`, nút "Cài luồng Claude"), hàng đợi và tự chạy của thợ ở Mac mini, hạn mức lượt, hỏi lại trước khi giao, đánh giá Đạt hoặc Làm lại, nháp Gmail từ kết quả của Claude, nhãn trạng thái "Claude đang làm" trên thẻ việc. Mac mini còn đồng bộ ghi nhớ hằng đêm và "Rà soát tách việc ngay" (chỉ chạy khi bấm). Lượt cũ đang chờ hoặc đang làm được đóng thành lỗi; dữ liệu lượt cũ giữ nguyên trong bảng `luot_claude`.
- Bảng ghép dự án với thư mục ThangLong_KB (`kb_thu_muc`) vẫn còn nhưng thợ không còn ghi kết quả vào KB.

### Thêm
- Khối Lịch việc ở Tổng quan (PM chọn 27/12/2026): xem việc theo tuần hoặc tháng, chấm dưới ngày cho biết ngày đó còn việc mở (đỏ là quá hạn), bấm một ngày thì thấy việc của ngày đó, bấm việc để sửa, có nút thêm việc vào đúng ngày đang chọn. Theo bộ lọc dự án của Tổng quan, dùng được bằng phím mũi tên. Đường dữ liệu `GET /api/dashboard/lich` chỉ đọc, không có migration. Ai đã tự xếp Tổng quan thì thứ tự được giữ, khối mới chen ngay sau Việc cần làm. Ai chưa xếp thì theo thứ tự mặc định mới: Trí nhớ và bài học lên trước Tình trạng hệ thống, để hàng thứ hai không hở ô trống. Ẩn hay đổi cỡ ở nút Chỉnh bố cục.
- Trợ lý đề xuất, kiểu Claude Duet (migration 0060, bảng `de_xuat_tro_ly`): mỗi 3 giờ trong giờ làm việc trợ lý đọc tin Zalo mới, người đang chờ trả lời, việc quá hạn hoặc chưa có dự án rồi đề xuất tối đa 5 việc: nháp trả lời, dời hạn, xếp dự án, tạo việc. Không có gì chạy khi chưa bấm Duyệt ở trang Trợ lý (nhóm Hôm nay) hoặc trên Telegram; mỗi đề xuất chạy đúng một lần, quá 48 giờ thì hết hạn; nháp thư và Zalo không tự gửi. Bỏ tin nhóm rao bán và tin chỉ để nhận lời, cảm ơn; đọc cả tin thầy gửi. Không đọc lại khi không có gì mới. Tắt ở trang Luồng, khâu `quet-de-xuat`.
- Trợ lý đề xuất đặt hoặc dời giờ một việc (loại "Đặt giờ"), và tạo việc kèm giờ hẹn khi tin nói rõ. AI thấy lịch 7 ngày tới để nhận ra chỗ trùng giờ. Duyệt thì chỉ đổi ngày, giờ của việc; sự kiện Google Lịch đổi theo ở lần đồng bộ có sẵn. Không mời thêm ai, không xóa sự kiện, không gọi Google trước khi duyệt.
- Trang Trợ lý thêm phần "Trợ lý đang làm": lượt đọc tin gần nhất và kế tiếp, người đang chờ trả lời, việc đã giao người khác kèm ngày hỏi lại, phiên Claude đang chạy. Chỉ để xem, chỉ chủ tổ chức.
- Hỏi đáp tự do trên Telegram: tin nhắn vẫn qua khâu tách việc trước như cũ. Không ra việc mà là câu hỏi (dấu ?, hoặc từ hỏi như gì, khi nào, bao nhiêu, chưa) thì trợ lý tìm trong việc, tin Zalo, thư, ghi nhớ và phiên Claude rồi trả lời kèm dòng "Nguồn:" (loại, ngày, người gửi). Chỉ chat riêng đã nối bot; nhóm vẫn chat tự do như cũ. Không tìm thấy thì chat tự do như cũ.
- Bản tin sáng có lịch hôm nay (đọc thẳng Lịch Google, cả sự kiện lặp) và tin "Đang chờ trả lời": Zalo cá nhân và thư Gmail mà người kia nhắn cuối, quá 4 giờ (đổi ở trang Luồng), nút Bỏ qua từng người. Chỉ nhắc chủ tổ chức, không gửi cho người khác. Migration 0056.
- Việc giao người khác: ô "Giao cho" và "Hỏi lại ngày" ở ngăn sửa việc, bộ lọc "Người làm" ở trang Việc. Tới ngày, bản tin sáng gửi thêm một tin Telegram kèm câu hỏi soạn sẵn và nút mở khung soạn Zalo; người dùng bấm mới gửi. Việc đã giao còn ngày hỏi lại ở phía trước thì 23h không tự đóng. Migration 0057.
- Bộ nhớ theo người và việc: ghi nhớ có thêm "Vì sao", "Đã loại" và nhãn ai nói ("Lời bạn" chỉ dành cho chữ người dùng tự gõ, có ràng buộc ở cơ sở dữ liệu); trang Người gom tin, việc, quyết định theo từng người; trang Tìm mọi nơi gồm cả hỏi đáp Telegram và phiên Claude; 23h tìm ghi nhớ trùng, người dùng duyệt từng cặp, gộp chỉ ẩn và tách lại được. Câu hỏi đáp với bot Telegram từ nay được lưu. Migration 0058.
- Giao việc cho Claude Code từ Telegram: `/lam`, `/tiep`, `/phien`, `/dung`, `/tran`; Claude hỏi hoặc xin chạy lệnh thì hiện nút trả lời; xong thì báo kết quả. Bản tin sáng có "Claude đã làm đêm qua". Khung soạn prompt có nút "Giao cho Claude" đặt sẵn chữ ở trang Claude, người dùng bấm mới gửi.
- Trang Claude: các tin của một phòng chạy lần lượt, hết cảnh hai lời xin phép tới sát nhau đè lên nhau; bấm Dừng lúc trạm rớt mạng thì trạm dừng khi nối lại. Trạm 1.3.1.
- Đường dẫn nối Telegram chỉ chủ tổ chức thấy; mã nối cũ bị bỏ (migration 0059), cuộc trò chuyện đã nối giữ nguyên.
- Tài liệu dự án (13/12/2026): `spec.md`, `DEPLOY.md` (có cách quay lại bản cũ, đã diễn tập), `SECURITY.md`, `DECISIONS.md`, `docs/architecture.md`, bảng khai `sdlc-cham.json`. `.gitignore` chặn thêm `.env` ở thư mục gốc. Không đổi mã chạy.
- Trợ năng (13/12/2026): bảy khung và nhãn ở trang Việc, Hộp tin, Zalo, Claude có thêm `role` để trình đọc màn hình đọc được nhãn; không đổi giao diện. Bước kiểm `tro-nang` chờ từng trang dựng xong mới kiểm, trang nào quá 20 giây chưa xong thì báo lỗi thay vì bỏ qua.
- Ô "AI của bạn" ở trang Kết nối (13/12/2026): nút "Thay khóa" mở ô dán mà không phải gỡ dịch vụ đang dùng. Khóa mới vẫn được gọi thử trước; thử hỏng thì giữ khóa cũ và hiện câu lỗi ngay trong thẻ.
- Trang Kết nối không còn cuộn ngang trên điện thoại (13/12/2026): cột thẻ co theo màn hình; nút "Mở Sonicplan kho trên Drive" kèm email dài tự xuống dòng.
- Trang Kết nối (13/12/2026): thẻ "Nối thẳng với Claude (MCP)" đứng riêng ở nhóm Claude, không còn nằm trong mục gập "API trong luồng việc"; luôn nhắc dán cả địa chỉ có `/nhan/mcp/<mã>`. Thẻ Zalo đổi tên thành "Zalo trên VPS". Không đổi cách xác thực, không migration. Địa chỉ dài tự xuống dòng, không làm trang cuộn ngang trên điện thoại.
- Canh tín hiệu Zalo (13/12/2026): khi đang mất tín hiệu, nhật ký ghi "Mất tín hiệu N giờ" thay cho "Tín hiệu ổn"; Telegram nhắc lại mỗi ngày một lần tới khi có tín hiệu. Trước đó chỉ báo một lần nên đợt mất từ 14/11 đến 13/12 bị bỏ qua. Chưa nối Telegram thì không còn ghi nhầm là đã báo.
- Phần Zalo không còn ghi "máy Mac" (13/12/2026): cảnh báo Telegram, báo cáo tuần, lỗi gửi tin và trang Luồng chỉ đúng chỗ cần kiểm là dịch vụ `zalo-listener` trên VPS và mã QR. Không đổi luồng xử lý.
- Thẻ Zalo ở trang Kết nối (13/12/2026): đổi tên "Zalo trên máy Mac" thành "Zalo cá nhân", ghi rõ "Mất từ ..." khi quá 6 tiếng không có tín hiệu kèm việc cần kiểm trước khi tạo lệnh mới. Lệnh cài chạy được cả trên máy chủ Linux (dịch vụ systemd `zalo-listener.service`), không chỉ máy Mac.
- Việc đã tự dời đủ 3 lần mà chưa bấm xong thì lúc 23h mặc định là xong, không dời lần thứ 4 (PM dặn 12/12/2026). Lịch sử ghi "Tự xong sau N lần dời"; mở lại việc hoặc sửa hạn thì đếm lại từ 0. Bản tin sáng báo trước các việc này.
- Máy chủ MCP `/nhan/mcp` (12/12/2026): Claude (claude.ai, ứng dụng điện thoại, Desktop, Claude Code) nối thẳng vào Sonicplan. 9 công cụ: tổng quan hôm nay, danh sách và chi tiết việc, tạo việc, sửa việc (kể cả đánh dấu xong, hủy), danh sách và đọc tin, danh sách dự án, tìm ghi nhớ. Không xóa, không gửi tin. Mã riêng mỗi tổ chức tạo ở thẻ "Nối thẳng với Claude (MCP)" trang Kết nối, lưu dạng băm; gửi trong đường dẫn `/nhan/mcp/<mã>` (Connector của claude.ai) hoặc header Bearer (Claude Code). Hạn mức 120 lần gọi mỗi IP. Việc Claude tạo có nguồn `mcp` (nhãn "Claude (MCP)"). Không có migration.
- Sao lưu `sonicplan.sqlite` trước mỗi lần triển khai (13/12/2026): `may-chu/cap-nhat.sh` chép bằng `.backup`, kiểm `integrity_check`, giữ 7 bản mới nhất ở `du-lieu/sao-luu-trien-khai/`. Sao lưu lỗi thì dừng trước khi kéo mã mới và chạy migration.
- Hệ thống rút kinh nghiệm (08/11/2026): bảng `nhat_ky_hanh_dong` (migration 0049, chỉ cộng thêm) ghi nút Telegram, thao tác web và việc bị bỏ mặc; `src/rut-kinh-nghiem.js` tìm thói quen, đề xuất lời dặn chờ duyệt, đo hiệu quả lời dặn đã duyệt; hiện ở Dashboard, báo cáo tuần và mục Ghi nhớ. Telegram không có nút duyệt lời dặn, duyệt vẫn ở web.
- Trang Việc: ô thêm nhanh luôn hiện ô hạn và giờ (trước đây điện thoại ẩn khi chưa gõ); thêm chọn "Sắp xếp" (thứ tự tay kéo, hạn và giờ, mới thêm, tên A-Z; việc có sao luôn lên trước), nút "Ẩn nhãn" (ẩn nguồn, dự án, nhãn Claude trên thẻ, vẫn giữ ngày giờ) và hai bộ lọc mới trong "Lọc": Giờ (có giờ hẹn, chưa có giờ) và Claude (chưa giao, đang chạy, hỏi lại, đã xong). Tất cả được nhớ trên trình duyệt. Chỉ sửa giao diện, không đổi model AI, không thêm lần gọi AI.
- Thẻ việc hiện ngày kèm giờ trên cùng một chip ("Thứ 2, 19/10 · 14:45", không hiện giờ khi việc chưa có giờ). Bấm vào chip để sửa nhanh ngày và giờ ngay trên thẻ (có nút Hôm nay, Ngày mai, Tuần sau, Bỏ ngày giờ); việc chưa có hạn có chip "Thêm ngày giờ". Lưu qua cách sửa việc cũ nên vẫn đồng bộ lên Lịch Google. Không đổi model AI, không thêm lần gọi AI.
- Lời dặn tách việc có thêm nguyên tắc 18: kế hoạch đi gặp chưa có giờ ("có khi chiều lên gặp anh Hùng Vụ KHTC"), kể cả khi bên kia nói "để cô liên hệ đã", thành việc "Gặp anh Hùng Vụ KHTC (chờ cô liên hệ, giờ chưa chốt)" nhóm 3, hạn theo mốc trong tin, không giờ, kèm ô hỏi giờ qua Telegram; tin đứng một mình chưa rõ có đi cùng không thì vào `phan_van` để hỏi anh. Nguyên nhân trước đó: lời dặn chỉ có luật cho lịch hẹn CÓ giờ (nguyên tắc 15), còn tin này rơi vào nguyên tắc 7 và 13 (việc của người khác, câu hỏi suông) và "Vâng ạ" bị coi là tin vụn. Không thêm lần gọi AI. Thêm 3 tin mẫu cho `thu-tach-viec` (khóa `hoac_phan_van` cho phép ô hỏi thay việc). Chưa kiểm bằng AI thật vì runner chưa đăng nhập Claude: sau khi gộp cần chạy workflow "Thu tach viec".
- Ô hỏi "Có thêm việc này không?" trên Telegram: tin AI phân vân có nên thành việc (trà sữa, hoa, rủ ăn uống, chuyển tệp, nhờ vặt) thì AI ghi vào mảng `phan_van` ngay trong lượt tách việc (không gọi thêm AI) thay vì tự bỏ. Bot hỏi kèm nút Thêm / Không, hoặc nhắn "có" / "không". Thêm thì tạo việc luôn; cả hai câu trả lời gộp vào mục Ghi nhớ theo nhóm Zalo hoặc người gửi để lần sau AI làm theo. Cùng giới hạn với các ô hỏi khác (3 ô mỗi lượt, 8 ô chưa trả lời, hết hạn sau 3 ngày), mỗi tin hỏi một lần, tối đa 2 việc phân vân mỗi lượt. Tin vụn ("ok", "dạ") và tin Telegram anh tự nhắn vẫn không hỏi.
- Lời dặn tách việc có thêm hai loại việc trước đây bị bỏ: việc chung của nhóm phát sinh từ cuộc bàn (hưởng ứng sự kiện, mời trà sữa, tặng hoa, lên kinh phí, tìm đầu mối, hạn "ngày mai") thành một việc gộp của anh khi anh đề xuất, được hỏi hoặc giao khâu; và tài liệu anh chuyển cho người khác xin ý kiến thành việc theo dõi. Nguyên nhân trước đó: nguyên tắc 11 và 13 cấm việc ăn uống, quà, đặt đồ, và bộ lọc `laViecVanVat` xóa tiêu đề có "trà sữa", "hoa quả". Bộ lọc nay giữ việc có sự kiện, kinh phí, đầu mối. Không thêm lần gọi AI.
- Nhận dự án theo từ riêng của tên dự án ("bên CPG" khớp "CPG - TLU"), bỏ từ có ở từ 2 dự án trở lên; còn lẫn thì AI hỏi qua Telegram. Thêm 3 tin mẫu cho `thu-tach-viec` (bộ nhiều tin dùng khóa `lo`).
- Ô hỏi ý kiến trên Telegram: khi AI chưa chắc giờ hẹn, hạn, tên người, dự án, loại việc hoặc có phải việc thật không, AI đánh dấu `chua_chac` ngay trong lượt tách việc (không gọi thêm AI) và bot gửi tin kèm nút bấm; anh cũng có thể nhắn trả lời đúng tin đó. Trả lời sửa luôn việc, ghi một lần sửa vào lịch sử (để AI học như các lần anh sửa tay và để báo cáo tuần đề xuất lời dặn) và gộp một dòng vào mục Ghi nhớ cùng bối cảnh (nhóm Zalo hoặc người gửi). Hỏi tối đa 3 ô mỗi lượt, tối đa 8 ô chưa trả lời, không hỏi lại một việc, ô quá 3 ngày tự hết hạn.
- AI học từ việc anh sửa: mỗi lượt tách việc nạp tối đa 10 lần hủy, đổi tên, đổi dự án, đổi nhóm, sửa hạn gần đây (30 ngày, chỉ việc do AI tạo) vào lời nhắc.
- Hủy việc do AI tách thì có nút "Ghi lý do" (`ly_do` trong PATCH `/api/viec/:id`), lý do lưu cùng sự kiện hủy.
- Nút "Chèn khung mẫu" ở hồ sơ (Ghi nhớ): vai trò, nhóm Zalo công việc hoặc riêng, người ưu tiên, cách hiểu giờ "5h30".
- Báo cáo tuần thứ Hai kèm gợi ý lời dặn do AI đề xuất từ các lần sửa; duyệt ở mục Ghi nhớ thì nối vào hồ sơ (`/api/goi-y-loi-dan`, khóa `goi_y_loi_dan`). Không tự đổi lời dặn.
- Bộ tin mẫu `test/tin-mau/tach-viec.json` và `node scripts/thu-tach-viec.mjs` để chạy thử lời dặn bằng AI thật trên Mac mini sau mỗi lần sửa `src/ai.js`.

### Đổi
- Thợ Claude mặc định không tự chạy (`tu_chay: false`) để tiết kiệm token: chỉ chạy lượt PM bấm giao; rà soát tách việc hằng tuần cũng chỉ tự chạy khi bật. Bật lại bằng ô "Tự chạy việc nhóm Claude" ở trang Claude. Trạm Claude không đổi.
- Mọi chỗ dùng Claude Code đổi sang Haiku 5.5 (AI tách việc effort medium, thợ Claude mặc định, ghi nhanh của Trạm) và Sonnet 5.5 cho việc khó của thợ (tờ trình, hợp đồng, phân tích), thay Opus.
- Ghi nhớ Sonicplan xuất vào `memory/projects/Sonicplan_GhiNho.md` của kho second-brain (`SB_REPO`, mặc định `HaiTLU/second-brain`), đẩy thẳng `main`, chỉ thư mục `memory/`, không mở PR. Bị từ chối vì `main` đã đổi thì nạp lại, rebase rồi đẩy lại tối đa 3 lần.
- Tiết kiệm token: tách việc không nạp trùng việc đang mở (một danh sách có mã V và hạn), bỏ qua AI khi cả lô chỉ có tin Zalo vài chữ không số không "@", nhóm 3 không viết bước và bản nháp; lượt "ghi nhanh" và "gộp" bộ nhớ của Trạm Claude không còn nạp cài đặt người dùng, kỹ năng, MCP (thêm `--setting-sources local`, `--strict-mcp-config`, `--disable-slash-commands`); thợ Claude dừng ở 60 lượt (`--max-turns 60`); mỗi lần AI nền gọi Claude Code ghi một dòng nhật ký token (vào, cache, ra, số giây).
- Kết quả việc của thợ Claude không còn đẩy `memory/` lên ThangLong_KB, chỉ đẩy thư mục làm việc của dự án.

### Thêm
- Workflow bấm tay `Tach lai tin`: đưa vài tin về hàng chờ tách việc trên Mac mini để AI đọc lại bằng bản mới.

### Sửa
- Bấm lùi khi đang mở ngăn việc, bảng Ctrl K hay hộp khác thì chỉ đóng hộp đó (01/01/2027). Trước đây trang phía sau đổi sang mục trước mà hộp vẫn che bên trên; hộp đang mở mà sang mục khác cũng không tự đóng.
- Bấm đúp hoặc nhấn Enter hai lần ở Lưu việc, Thêm nhanh, Thêm dự án, Thêm ghi nhớ, đề xuất bài học chỉ gửi một lần (01/01/2027). Trước đây Lưu việc và Thêm nhanh tạo hai việc giống nhau.
- Tải lại trang ở mục khác Tổng quan không còn thoáng hiện chữ "Tổng quan" ở đầu trang (01/01/2027).
- Máy để giao diện sáng mà chọn tối trong Sonicplan thì cả trang chuyển tối. Trước đây chỉ biểu tượng của nút đổi, nền và chữ vẫn sáng. Thanh cuộn, ô chọn ngày giờ của trình duyệt cũng theo lựa chọn này, không theo cài đặt của máy.
- Canh tín hiệu Zalo chạy mỗi 5 phút nhưng lúc tín hiệu ổn chỉ giữ một dòng nhật ký mỗi giờ (lượt mới nhất), như trước khi đổi lịch. Dòng mất tín hiệu, đã báo và lỗi giữ nguyên.
- Đèn Zalo ở trang Tổng quan và trang Kết nối, dòng Zalo trong báo cáo tuần đổi theo ngưỡng phút ở trang Luồng (mặc định 5 phút), cùng lúc với cảnh báo Telegram. Trước đây ba chỗ này chờ đủ 6 giờ mới báo mất, nên đèn vẫn xanh khi Telegram đã báo.
- Mất tín hiệu Zalo thì báo Telegram trong 10 phút, kể cả khi Zalo đăng xuất và chờ quét mã QR. Trước đây tác vụ xem mỗi giờ và chờ đủ 6 giờ: mất lúc 17:43 ngày 29/12/2026 mà 08:00 hôm sau mới báo. Giờ yên lặng (22 giờ đến 8 giờ) vẫn không gửi, tới 8 giờ sáng gửi. Sonicplan vừa chạy lại dưới 2 phút thì chờ lượt sau mới xét, để không báo nhầm. Tin báo nêu cách đăng nhập lại, không kèm mã QR. Ngưỡng ở trang Luồng đổi từ giờ sang phút, mặc định 5 phút.
- Chương trình đọc Zalo không còn sập hay mất tin khi đang gửi lô mà có tin mới tới. Ngày 29/12/2026 lỗi này làm Zalo ngừng về hơn 17 giờ. Bản trên VPS đã sửa tay ngày 30/12/2026; nay bản vá `may-chu/zalo-listener/va-hoi-thoai.mjs` ra đúng mã đó, và tự sửa bản cũ còn lỗi.
- Ảnh Zalo dạng đường dẫn tự lưu được vào kho tệp. Máy chủ Zalo trả kiểu `image/jpg`, trước đây Sonicplan chỉ nhận `image/jpeg` nên báo "Đường dẫn không trả về ảnh".
- Quay lại một trang đã xem (Hiệu suất, Trợ lý, Người, Tìm, Dữ liệu của bạn, Nguồn đã chặn) không còn nháy: trước đây nội dung hiện ra, biến mất ở khoảng 0,2 giây rồi hiện lại xong lúc 0,5-0,7 giây. Trang Hiệu suất còn nháy khung chờ mỗi lần số việc xong trong ngày thấp hơn trung bình, nay cũng hết.
- Đổi cỡ cửa sổ hay xoay điện thoại lúc đang ở trang khác rồi quay lại, trang Luồng không còn thoáng hiện sơ đồ theo cỡ cũ. Lần quay lại đầu tiên sau khi đổi cỡ, trang nào phải tải dữ liệu thì hiện khung chờ như lúc mở lần đầu. Rời Tổng quan lúc chưa tải xong rồi quay lại thì dòng "Đang mở trung tâm điều hành…" không còn nằm đè lên nội dung vừa hiện. Bài kiểm trình duyệt có thêm bảy lượt cho hai trường hợp này.
- Quay lại trang Trợ lý, Ghi nhớ, Luồng (và Tổng quan trên điện thoại), nội dung không còn tụt xuống 10-15px rồi nhảy về chỗ cũ. Trang Luồng đã vẽ xong thì không tự vẽ lại theo kiểu màn hẹp khi bị ẩn, nên rời trang rồi quay lại mà giữ nguyên cỡ cửa sổ thì trên máy tính không còn thoáng hiện sơ đồ kiểu dọc. Bài kiểm trình duyệt có thêm phép so vị trí này ở 14 trang, hai cỡ màn hình.
- Mở trang Hiệu suất, nội dung không còn bị khối trò chơi đẩy xuống sau khi đã hiện, dù trò chơi đang bật hay tắt: trang lấy dữ liệu trò chơi cùng lúc với số liệu rồi hiện một lần.
- Rời trang Hiệu suất lúc trò chơi đang nạp, trình duyệt không còn ghi lỗi vẽ cảnh trò chơi.
- Chuyển động gọn hơn: nút biểu tượng, chip lọc, tab con, nút chọn ngày nhanh và mục trong trình đơn chuột phải đổi nền ngay khi nhấn; bảng thông báo mở ra từ nút chuông, cửa sổ xem tệp hiện dần trong 0,18 giây; trang mở lần đầu hiện xong nhanh hơn; bảng lệnh mở bằng Ctrl K hiện ngay; chấm đỏ báo lỗi nhấp nháy ba lần rồi đứng yên. Máy bật giảm chuyển động thì mọi thứ hiện ngay, không trượt hay mờ dần.
- Mọi tác vụ AI còn lại (tóm tắt tin Zalo, gợi ý việc, kế hoạch ngày, phân tích tuần, chat Telegram, việc đang chờ trả lời, phân luồng thư, chấm hiệu suất, lời dặn tuần, tổng hợp, soạn prompt, đề xuất bài học ở dashboard) cũng hỏi gói ChatGPT qua Codex trên trạm trước, rồi khóa API, rồi Workers AI. Lượt quét đề xuất và hỏi đáp theo nguồn giữ trạm Claude; `/hoi`, `/chat` đi Codex. Yêu cầu web đang chờ dùng hạn 45 giây. Trạm 1.5.1: Codex có 3 khe riêng, dừng theo hạn máy chủ chờ để nhả khe sớm. Thầy quyết 21/12/2026, vì các tác vụ này vẫn gọi khóa Claude API 401 mỗi 5 phút rồi đốt hạn mức Workers AI.
- Tách việc hỏi AI bằng gói ChatGPT của thầy qua Codex trên trạm (`codex exec` chỉ đọc, tắt lệnh máy, ứng dụng, trình duyệt, tìm web, không lưu phiên, dừng sau 140 giây) trước; trạm tắt, chưa có Codex, lỗi, quá 150 giây hoặc trả chữ không đọc ra JSON thì dùng khóa API rồi Workers AI như cũ. Trạm lên 1.5.0, tự cập nhật, báo phiên bản Codex; trang Claude hiện dòng Codex. Tin Telegram chủ tổ chức gửi thẳng cũng đi đường này. Thầy quyết 21/12/2026, vì Workers AI hết hạn mức ngày lúc 07:35 (lỗi 429 báo qua Telegram) và khóa Claude API 401 từ 08/12. Trên máy trạm cần cài Codex và đăng nhập ChatGPT (`codex login --device-auth`).
- Lượt quét đề xuất và hỏi đáp Telegram hỏi AI qua trạm Claude (gói Claude của thầy, `claude -p` không công cụ) trước; trạm tắt, lỗi hay quá giờ thì dùng khóa API rồi Workers AI như cũ. Trạm lên 1.4.0, tự cập nhật. Tách việc không đổi. Thầy quyết 17/12/2026, vì từ 16/12 khóa Claude API báo 401 và Workers AI hết hạn mức trước lượt quét 8 giờ nên chưa có đề xuất nào.
- Dọn cuối ngày (23 giờ): sự kiện lấy từ Lịch (cuộc họp có giờ hoặc sự kiện cả ngày) đã qua thì tự đóng, giữ đúng ngày diễn ra, không dời sang mai nữa. Việc thường và việc con tách từ cuộc họp vẫn dời như cũ. Việc lấy từ Lịch đã xong thì đồng bộ Google không xóa sự kiện gốc. Thầy dặn 17/12/2026.
- Sửa một việc mở từ Hộp tin không còn làm mất ghi chú, dự án, buổi và màu của việc đó: API tin nay trả đủ thông tin của việc.
- Lưu việc khi danh sách dự án chưa tải xong hoặc tải lỗi không còn làm việc mất dự án; trang Tổng quan cũ cũng giữ đủ buổi, dự án, màu khi sửa việc.
- Trợ năng: chữ phụ trên nền màu (`--mat-3`) ở giao diện sáng chỉ đạt 4.33:1, dưới ngưỡng WCAG AA 4.5:1 (nút "Tìm, chuyển mục" và chip "chưa" của trang Hiệu suất). Đổi token `--c-ink-2` bản sáng từ `#6e6e73` sang `#5f5f64`: 5.42:1 trên `--mat-3`, 6.35:1 trên nền trắng. Giao diện tối giữ nguyên, không đổi bố cục hay hành vi.
- Lịch hẹn qua Zalo không lên Lịch: AI bỏ câu hẹn trong nhóm bạn bè như "a 5h30 nhé" vì coi là chuyện vặt. Lời nhắc thêm nguyên tắc 15: lịch hẹn có giờ của người dùng luôn là việc, kể cả việc riêng.
- Giờ 1-6 viết trống không ("5h30", "4 giờ") hiểu là buổi chiều. Trước đây "a 5h30 nhé" gửi lúc 11:39 thành 05:30 sáng hôm sau. AI trả 05:30 trong khi chữ gốc là "5h30" thì code sửa thành 17:30.

## [1.14.0] - 2026-10-17

Đợt 1 của kế hoạch "AI giải quyết được việc" (PM duyệt 17/10/2026). Không có migration.

### Sửa
- Thợ Claude không ra được Word và Excel: PATH dưới launchd rơi về `python3` 3.9 của hệ thống, không có python-docx và openpyxl. PATH nay có `/usr/local/bin` và các bản Python cài từ python.org (đặt `PYTHON_BIN` trong cấu hình thợ nếu cần).
- "Làm lại" không gửi kết quả lần trước cho Claude (`tiep_luot`), và dòng "lần làm lại thứ N" không bao giờ hiện. Nay cả hai có.

### Đổi
- Thợ chỉ tự chạy việc đủ đầu vào: có ít nhất một tệp đọc được ở các tin quanh việc, hoặc tin gốc cùng hội thoại từ 300 ký tự và tin gốc không phải E-Office (E-Office thường chỉ có trích yếu). Việc thiếu đầu vào hiện nhãn "Cần thêm tệp" ở thẻ việc, chờ bạn thêm tệp rồi giao. Tắt lọc bằng `loc_dau_vao: false` trong cấu hình `tho_claude`.
- Model theo loại việc: tờ trình, hợp đồng, thỏa thuận, MOU, NDA, pháp lý, phân tích, đề xuất, BGH, đối tác dùng Claude Opus 5.5; còn lại dùng model cấu hình. Tắt bằng `model_theo_loai: false`. Model dùng ghi ở đầu CAU-TRA-LOI.md.
- Tệp ghi âm (m4a, mp3, wav...) không tải cho Claude, ghi chú để bạn mở bằng SonicRec; khung giao Claude bỏ chọn sẵn và đánh nhãn.
- Bỏ bước chép tệp riêng sang thư mục Drive "Sonicplan Claude": tệp nằm trong `01_Projects/<dự án>/Sonicplan/...` của KB và về Drive khi PR gộp vào main (thư mục ThangLong_KB trên Drive tự kéo main). Ngăn việc hiện đường dẫn, trạng thái "đã về Drive" hay "PR chưa gộp", và nút mở thư mục Drive của dự án (nếu có link).
- Tổng quan và thẻ Claude làm việc ở máy sửa câu chữ cho đúng thực tế (thợ tự chạy việc đủ đầu vào, không còn "chỉ làm khi bạn bấm").

## [1.13.0] - 2026-10-16

### Sửa
- Ngăn sửa việc quá hẹp, khó đọc kết quả Claude trên laptop: ngăn rộng 560 đến 760 px tùy màn hình, ô kết quả cao tới 60% màn hình và tự xuống dòng thay vì cuộn ngang.
- Mục "Câu hỏi cho bạn" của lượt Claude nhận nhầm dòng "Nháp Gmail" hệ thống nối phía sau thành câu hỏi: bộ tách giờ dừng ở dòng tiêu đề khác.
- Bảng ghép dự án với thư mục ThangLong_KB (thẻ Claude làm việc ở máy) bị các hàng đè lên nhau, ô chọn bị cắt: ô ghép giờ tự cao.
- Nút, tab, tiêu đề, đồng hồ và số liệu không chọn được chữ, nên không hiện con trỏ nhấp nháy khi trình duyệt bật duyệt bằng con trỏ văn bản (Chrome F7). Nội dung tin và ô nhập liệu vẫn chọn được.

### Đổi
- Ngăn sửa việc kéo đổi độ rộng được: kéo mép trái (hoặc phím mũi tên trái phải khi đang chọn mép), bấm đúp để về mặc định; độ rộng được nhớ trên trình duyệt. Không áp dụng trên điện thoại.
- Thợ Claude hỏi lại ít hơn: 18/22 lượt xong gần đây kết thúc bằng câu hỏi. Lời nhắc nay cấm hỏi vai trò của PM, đơn vị nhận, địa chỉ email (phải tự tìm trong ngữ cảnh) và kiểu "bạn có muốn tôi làm X không"; chỉ hỏi khi thiếu dữ kiện không đoán được, tối đa 2 câu.
- Tệp thư đưa cho Claude chỉ lấy luồng Đào tạo ngắn hạn và thông tin chung của Trường. AI xếp từng thư Gmail vào luồng (lưu ở tin_nhan.luong, thư E-Office luôn là thông tin chung); tệp thư luồng Kết nối doanh nghiệp bị bỏ ở lượt tự động và bỏ chọn sẵn ở khung giao (tích lại được). Không chắc luồng thì giữ tệp. Hộp tin vẫn nhận đủ thư. Migration 0033.
- Giao Claude cả dự án (gộp nhiều việc một lượt): ngữ cảnh gồm tin gốc, cuộc trò chuyện và tệp đính kèm của TỪNG việc (trước đây chỉ lấy của việc đầu). Khung giao có mục "Tệp đi kèm": hiện các tệp tìm được để bỏ chọn, và nút "Thêm tệp" để tự đính kèm (tối đa 10 tệp, 25 MB mỗi tệp; lượt gộp nhận tối đa 25 tệp). Migration 0032.
- Hộp tin mở thẳng tab Zalo. Thứ tự tab: Zalo, Dòng tin (đổi tên từ Tất cả tin), Đã chặn. Bỏ chip Zalo lặp trong Dòng tin, xếp chip: Tất cả, Chưa xem, Hôm nay, Thư, Họp.
- Tạo dự án ngay ở trang Việc: nút "+ Dự án" ở hàng lọc dự án, gõ tên rồi Enter, dự án mới được chọn sẵn.
- Trang Việc nhớ cách hiển thị trên trình duyệt: kiểu xem (Theo hạn, Theo dự án), Ẩn cột trống, Có sao và các bộ lọc Nguồn, Hạn, Độ nặng. Tab Đang mở/Đã xong và dự án đang chọn vẫn về mặc định mỗi lần mở để không ẩn nhầm việc.
- Mở Sonicplan (và bấm Hôm nay, logo) vào thẳng trang Việc thay vì Tổng quan. Tổng quan vẫn là thẻ đầu tiên của Hôm nay.
- Hộp tin Zalo: tin tệp của chat riêng nhập chung với cuộc trò chuyện của người gửi, hết hiện hai mục.

### Thêm
- Soạn và gửi tin Zalo ngay trong Sonicplan (chỉ chủ tổ chức): gõ chữ, chọn emoji, đính kèm ảnh và tệp bằng kẹp giấy, kéo thả hoặc dán ảnh, Enter gửi. Lệnh vào hàng đợi, chương trình Zalo trên Mac (chạy lại `cai-va.sh` để vá) lấy lệnh và gửi thật; lệnh chờ quá 3 phút thì bỏ, không gửi muộn; tối đa 20 lần mỗi 10 phút, 5 tệp mỗi lần. Chỉ tạo khi người dùng bấm gửi, thợ Claude và tác vụ hẹn giờ không tạo được. Cuộc trò chuyện chưa có mã Zalo thì giữ cách cũ (chép tin, mở Zalo). Migration 0031.
- Hộp tin Zalo hiện ảnh đại diện thật như Zalo: ảnh cuộc trò chuyện ở danh sách và đầu khung chat, ảnh từng người gửi trong nhóm. Chương trình Zalo trên Mac gửi kèm địa chỉ ảnh (chạy lại `cai-va.sh` để vá), Sonicplan tải về lưu ở kho tệp, chỉ nhận ảnh từ máy chủ Zalo, đổi ảnh trên Zalo thì ảnh được tải lại. Chưa có ảnh hoặc ảnh lỗi thì vẫn hiện chữ cái đầu như trước. Migration 0030.

## [1.12.0] - 2026-10-16

### Thêm
- Thợ Claude chạy ở máy riêng: việc AI xếp nhóm "Claude làm được" tự vào hàng đợi (2 việc cùng lúc, 10 việc tự chạy mỗi ngày, Sonnet 5.5 mức medium), chạy trong bản sao ThangLong_KB, kết quả lên nhánh `sonicplan/luot-N`, PR tự gộp, tệp chép sang Google Drive, báo bằng thông báo đẩy. Cầu dao khi hai lượt lỗi liền; khởi động lại thì lượt đang làm tự xếp lại hàng đợi. Claude chạy không có máy chủ MCP nào và không gửi được thư.
- Ghép dự án với thư mục `01_Projects` của ThangLong_KB (thẻ "Claude làm việc ở máy" ở trang Kết nối).
- Ghi nhớ trong Sonicplan tự xuất sang `memory/projects/Sonicplan_GhiNho.md` của KB mỗi đêm (nút đồng bộ ngay); trạm Claude 1.3.0 nạp thêm bộ nhớ ThangLong_KB (chỉ đọc) vào lời dặn.
- Nút đổi sáng tối ở đầu trang, nhớ lựa chọn.
- Trang Hiệu suất: bảng "AI tách việc đúng đến đâu" tự đo từ việc bạn hủy, đổi nhóm, đổi dự án, sửa hạn và từ nút Đạt của Claude (5 chỉ số, có mục tiêu). Mỗi sáng thứ Hai Claude rà 30 tin mẫu (cả tin không sinh việc), báo cáo và 3 đề xuất sửa lời nhắc vào ThangLong_KB, báo bằng thông báo đẩy; nút "Rà soát tách việc ngay".
- Ghi nhớ hai chiều với ThangLong_KB: điều PM hay Claude thêm hoặc sửa trong `memory/projects/Sonicplan_GhiNho.md` được nhận về Sonicplan mỗi đêm (hợp nhất ba bên, Sonicplan thắng khi cùng sửa, không xóa vì file thiếu, mục nhạy cảm bị chặn).
- Dự án chưa khớp thư mục KB: khớp tên với thư mục có sẵn, dự án thật không khớp thì tạo `01_Projects/<Tên>`, nhóm chung (Khác, Cá nhân) vào `_INBOX/Sonicplan`.
- Nháp Gmail: Claude ghi `ket-qua/nhap-email.json`, hệ thống tạo bản nháp trong Thư nháp (đúng luồng thư gốc, gửi cho người viết thư). Cần đăng nhập lại Google và tick quyền soạn thư. Chỉ tạo nháp, không có mã gửi (có test quét mã).
- Ghi sự kiện khi người dùng đổi nhóm, đổi tên, sửa hạn việc (dữ liệu đo chất lượng tách việc).

### Thay đổi
- Lời nhắc AI tách việc thêm 3 quy tắc theo báo cáo rà soát đầu tiên (PM duyệt 16/10/2026): chỉ tách khi tin đặt việc lên người dùng, tên việc có động từ và đối tượng, có dấu, sửa lỗi gõ, bắt buộc tách khi tin gọi đích danh họ.
- `src/api.js` tách thành 10 nhóm trong `src/api/`, `public/app.js` tách thành 11 mô-đun trong `public/trang/`.
- Chữ nhỏ dưới 12px nâng lên; bố cục điện thoại gọn hơn (tab con, Kết nối, bộ lọc Việc, Tổng quan).

### Bảo mật
- Chặn SSRF cho webhook và địa chỉ AI, giới hạn tần suất `/nhan/*`, kiểm vai trò chủ, CSP cho bản Node, xoay khóa mã hóa (`may-chu/xoay-khoa.js`).

## [1.11.0] - 2026-10-15

### Thêm
- Thông báo trên web. Chuông ở thanh trên có số chưa đọc; bấm vào ra danh sách, bấm từng dòng mở thẳng việc đó (hoặc trang Claude), tự đánh dấu đã đọc. Trang đang mở thì chuông tự làm mới mỗi 30 giây và ngay khi có thông báo đẩy.
- Thông báo đẩy của trình duyệt (Web Push, mã hóa theo RFC 8291, khóa VAPID tạo và lưu mã hóa trên máy chủ): hiện cả khi đã đóng trang, trên máy tính và điện thoại (iPhone cần "Thêm vào màn hình chính"). Bật ở Cài đặt, thẻ "Thông báo trên trình duyệt", nút "Bật thông báo" và "Gửi thử".
- Báo bốn loại, mỗi loại một công tắc: việc mới AI tách từ Hộp tin (Zalo, Gmail, họp, dịch vụ ngoài), việc đổi hạn theo tin mới, việc tới giờ hẹn, Claude hỏi lại hoặc làm xong (cả lượt Giao Claude và trang Claude). Trong giờ yên lặng chỉ ghi vào chuông, không đẩy. Telegram giữ nguyên.
- Liên kết `#viec/<mã>` mở thẳng ngăn việc. API `GET /api/viec/<mã>`.

## [1.10.1] - 2026-10-15

### Sửa
- Bản tin sáng không còn cụt ở mục "Kế hoạch hôm nay". AI trả lời bị cắt vì hết token thì Sonicplan hỏi lại một lần với giới hạn gấp đôi, vẫn cắt thì báo lỗi thay vì gửi nửa câu. Dòng tiêu đề treo ở cuối (như "- Làm trước:") bị bỏ. Áp cho mọi lượt gọi AI, nên lỗi "AI không trả kết quả chấm đọc được" do JSON bị cắt cũng hết.
- Bản Worker cũ trên Cloudflare thôi chạy tác vụ hẹn giờ. Nó vẫn được tự triển khai từ main và chạy song song với Mac mini trên D1 cũ, nên gửi tin Telegram trùng: lỗi "D1_ERROR: no such column: so_lan_doi" lúc 8h ngày 15/10 và lỗi Google 401 mỗi 5 phút là của bản này. Muốn bật lại thì đặt biến CHAY_TREN_CF = "1".
- Máy chủ trên Mac tự áp migration còn thiếu mỗi lần khởi động, để mã mới không chạy trước cơ sở dữ liệu.
- Khối "việc dời nhiều lần" lỗi thì bỏ khối đó, bản tin vẫn gửi.
- "Lưu ý từ tin mới" chỉ nêu điều cần làm hoặc cần biết để hành động, không giải thích vì sao không tạo việc.

## [1.10.0] - 2026-10-14

### Thêm
- Khối "Đề xuất giao Claude" ở Tổng quan: việc AI xếp nhóm Claude tự làm được, chưa giao lượt nào. Mỗi việc có nút "Giao Claude" (mở khung giao như trên thẻ việc) và "Để tôi làm" (bỏ khỏi đề xuất, hoàn tác được). Claude chỉ làm khi bạn bấm, thay cho khâu tự đẩy việc sang GitHub đã tắt ở bản 1.8.1.

## [1.9.0] - 2026-10-14

### Thêm
- Chuyển tay tin Zalo anh gửi mà máy chủ không đoán được gửi cho ai (còn nằm ở mục "Nam Hai"): bấm giữ hoặc bấm chuột phải vào tin, chọn người nhận. Chuyển được cả cụm tin liền nhau hoặc một tin. Chỉ đụng tin anh gửi chưa có mã hội thoại, không đụng tin nhóm hay tin đã xếp.

## [1.8.4] - 2026-10-14

### Đổi
- AI tách việc đọc từng cuộc trò chuyện riêng (mỗi lượt tối đa 6 cuộc, mỗi cuộc 20 tin), không trộn 20 tin của nhiều người vào một lượt nữa, nên không còn lẫn "anh" của người này với người kia. Phần "tin trước đó" lấy đúng cuộc trò chuyện đó, gồm cả tin anh gửi.

## [1.8.3] - 2026-10-14

### Đổi
- Dọn cuối ngày đếm số lần tự dời của mỗi việc. Thẻ việc hiện "Dời N lần" (rê chuột thấy hạn gốc), từ 3 lần thì chữ đỏ. Bản tin 8h có mục "Đã tự dời từ 3 lần, nên xem lại". Anh tự đặt hạn mới thì số đếm về 0.

## [1.8.2] - 2026-10-14

### Đổi
- Ưu tiên tự cập nhật theo hạn: lúc 23h, việc có hạn đến hết ngày mai được nâng lên "cao". Chỉ nâng, không hạ.
- Chống trùng rộng hơn: so với việc đang mở trong 60 ngày (trước là 14) và việc vừa xong 3 ngày, nên tin nhắc lại việc vừa làm không tạo việc mới. Hai việc cùng một cuộc trò chuyện dùng ngưỡng giống 65% thay vì 80%.

## [1.8.1] - 2026-10-14

### Sửa
- Dời hạn (dọn cuối ngày lúc 23h, nút "Dời mai", "Dời tuần sau" trên Telegram) nay dời luôn ngày bên Google Tasks và Lịch; trước đây hai bên lệch ngày.
- Việc bị dọn cuối ngày dời sang mai được nhắc lại đúng giờ hẹn; trước đây việc đã nhắc một lần thì không bao giờ nhắc nữa.
- Tin sau đổi hạn hoặc giờ của một việc đã có ("dời sang thứ 6", "chuyển 15h") thì việc cũ nhận hạn mới, có dòng "Đổi hạn" trong lịch sử; trước đây hạn mới bị bỏ.
- Mỗi việc mới chỉ còn một tin Telegram (tin "Báo việc mới" mang luôn nhóm và bước tiếp); trước đây tác vụ gợi ý nhắn thêm tin "Việc mới" thứ hai.
- Khâu "Giao việc cho Claude qua GitHub" tắt sẵn: khâu này tự tạo issue cho mọi việc AI xếp nhóm "AI tự làm" mà chưa ai duyệt. Giao Claude dùng nút "Giao Claude" trên thẻ việc; ai muốn bật lại thì bật ở trang Luồng.
- Chưa nối AI thì báo rõ "Chưa nối AI" thay vì lỗi khó hiểu.

## [1.8.0] - 2026-10-14

### Thêm
- Trang Claude: khi Claude cần hỏi lại, câu hỏi hiện thành thẻ có nút lựa chọn để bấm (một câu một lựa chọn thì bấm là gửi ngay), có ô gõ câu trả lời khác và nút "Bỏ qua, để Claude tự quyết". Phiên đang chờ có nhãn "chờ bạn" ở cột trái.
- Lệnh máy (Bash) và công cụ ngoài danh sách tự cho phép: trang hiện thẻ "Claude xin phép" kèm nguyên lệnh, bấm "Cho phép" hoặc "Không". Chế độ lập kế hoạch: kế hoạch hiện nguyên văn với nút "Duyệt, làm theo" hoặc "Chưa, sửa lại". Lệnh chỉ đọc (như `ls`, `date`) Claude Code tự chạy, không hỏi.
- Không ai trả lời sau 30 phút thì trạm báo Claude "không được phép" để lượt không treo; bấm Dừng cũng hủy mọi câu đang chờ. Câu hỏi và câu trả lời lưu trong lịch sử phiên.
- Trạm lên bản 1.2.0 (tự cập nhật khi khởi động lại).

## [1.7.0] - 2026-10-14

### Thêm
- Bộ nhớ dự án cho trang Claude: chọn dự án thì trạm đọc `memory.md` trong thư mục dự án (`~/Sonicplan Claude/<dự án>/memory.md`) và đưa vào lời dặn của Claude; khung chat hiện dòng "Đã nạp bộ nhớ dự án ...".
- Chu kỳ ghi nhớ: sau mỗi lượt thành công, một lượt Sonnet riêng ghi tối đa 3 ý vào hàng chờ (`_bo-nho/hang-cho.md`); mỗi đêm sau 23 giờ (giờ Việt Nam), hoặc khi hàng chờ đủ 30 ý, hoặc khi ý chờ quá 30 giờ, một lượt Sonnet gộp hàng chờ vào `memory.md` theo 5 mục cố định, tối đa 12.000 ký tự. Bản gộp phải qua kiểm khung; không đạt thì giữ bản cũ. Bản cũ chép vào `_bo-nho/lich-su/` trước mỗi lần sửa.
- Nút "Bộ nhớ" cạnh ô Dự án: xem, sửa tay, lưu `memory.md`, bấm "Nhớ lại ngay" để gộp tức thì.
- Trạm tự cập nhật khi khởi động: tải bản mới từ Sonicplan, kiểm cú pháp, thay tệp rồi để launchd chạy lại; bản mới khởi động lỗi 3 lần thì tự quay về bản cũ và không tải lại bản hỏng. Trạm lên bản 1.1.0.

### Ghi chú nâng cấp
- Trạm đang chạy bản 1.0.0 chưa biết tự cập nhật: thay `~/.sonicplan-tram/tram-claude.mjs` bằng bản 1.1.0 một lần (hoặc cài lại bằng lệnh ở trang Claude), từ đó các bản sau tự cập nhật.

## [1.6.0] - 2026-10-13

### Thêm
- Trang Claude (mục Dự án): chat với Claude Code như trên máy. Chữ trả lời hiện dần, mỗi việc Claude làm hiện thành một dòng mở ra xem được, tệp Claude tạo hiện thành thẻ để xem hoặc tải, nút Dừng (hoặc Esc) để ngắt giữa chừng. Chọn dự án, model (Opus, Sonnet, Haiku, Fable), effort (thấp tới tối đa), chế độ tự sửa tệp hoặc chỉ lập kế hoạch. Đính kèm bằng nút kẹp giấy, kéo thả hoặc dán ảnh chụp màn hình. Danh sách phiên cũ ở cột trái, lượt sau Claude nhớ hội thoại trước.
- Trạm Claude trên máy Mac: chương trình chạy nền (launchd) gọi Claude Code bằng tài khoản đang đăng nhập trên máy, chỉ nối ra ngoài tới Sonicplan. Cài bằng một lệnh lấy ở trang Claude. Tệp Claude tạo nằm ở `~/Sonicplan Claude/<dự án>/Claude/`.
- Phòng chat là Durable Object `TramClaude` (không đọc ghi D1); trên máy chủ Node (`may-chu/`) phòng chạy ngay trong tiến trình, có WebSocket riêng.

## [1.3.0] - 2026-10-13

### Thêm
- Thư mục Drive cho từng dự án: link để bấm mở và đường dẫn trong Drive để máy chạy Claude chép kết quả vào. Cần chạy migration 0020 và cập nhật luồng trong kho làm việc trước khi triển khai.
- Nút "Spam" ở Hộp tin (PR #61): chặn nhóm Zalo, người gửi hoặc địa chỉ thư; tin của họ không hiện, không tách thành việc; mục "Đã chặn" để bỏ chặn.
- Nhật ký ai xem, tải dữ liệu ở trang Dữ liệu của bạn.
- Chủ tổ chức tự xóa cả tổ chức: hỏi hai lần, sao lưu trước, giữ bản sao 30 ngày.
- Kiểm tra trợ năng tự động bằng axe-core trong CI.

## [1.2.0] - 2026-10-13

### Đổi
- Gom 11 mục thành 4 mục chính: Hôm nay, Hộp tin, Dự án, Cài đặt; mỗi mục có thanh mục con dưới tiêu đề. Điện thoại có 4 nút ở đáy. Đường dẫn cũ vẫn mở được.
- Màu chữ phụ ở giao diện sáng đậm hơn để đủ tương phản 4.5:1 (WCAG 2.2 AA).

### Thêm
- Trang "Dữ liệu của bạn": lưu gì, ai xem, giữ bao lâu; nút tải toàn bộ dữ liệu dạng JSON.
- Chặn lệnh ghi gửi từ trang khác (chống giả mạo yêu cầu).
- Sao lưu hằng đêm có thêm dự án, lịch sử dự án, kết quả Claude.
- Bảng kiểm chuẩn quốc tế: `docs/CHUAN-QUOC-TE.md`.

## [1.1.0] - 2026-10-13

### Thêm
- Giao việc cho Claude Code: nút "Giao Claude" trong ngăn sửa việc, Claude chạy trên GitHub Actions của kho đã nối, kết quả (lời trả lời, tệp, PR, nhật ký) hiện ngay trong việc; duyệt bằng nút Đạt hoặc Làm lại; Telegram báo khi xong.
- Nút "Cài luồng Claude" ở trang Kết nối tự cài workflow vào kho.
- Kiểm tra tự động trên GitHub cho mọi PR (kiểm thử và đóng gói thử), Dependabot cập nhật thư viện hằng tuần.
- Tiêu đề bảo mật cho trang (CSP, HSTS, nosniff, chặn nhúng trang).

## [1.0.0] - 2026-10-12

Bản dùng thật đầu tiên trên plan.sonicrec.app: hộp tin Zalo và Gmail, AI tách việc, việc, dự án, ghi nhớ, tệp, luồng, đồng bộ Google, Telegram, hiệu suất và chế độ game.
