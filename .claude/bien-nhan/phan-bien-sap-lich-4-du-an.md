# Phản biện phần 4 (26/12/2026)

Ba trợ lý đọc độc lập nhánh phần 4, mỗi người một mảng. Lỗi bị trả về được sửa, rồi hai người khác kiểm từng lỗi. Người làm sửa thêm các góp ý không chặn, và một người mới đọc phần đó cùng bản gộp tại `db17c7d`. Góp ý của người này cũng được sửa; phần sửa đó đi qua hai người đọc mới nữa. Lời dặn của người làm có phạm vi, định nghĩa lỗi chặn và danh sách tình huống cần thử.

STATUS: REJECTED rồi sửa (mảng xếp dự án: hai lỗi chặn)
STATUS: REJECTED rồi sửa (mảng tự gộp và hoàn tác: hai lỗi chặn)
STATUS: REJECTED rồi sửa (mảng tự đóng theo câu xác nhận: bốn lỗi chặn)
STATUS: APPROVED (hai người kiểm phần sửa: tám lỗi trên đã hết)
STATUS: APPROVED (người đọc phần sửa thêm và bản gộp)
STATUS: REJECTED rồi sửa (người đọc phần sửa góp ý, `5d974aa..b20bbe4`: một lỗi chặn)
STATUS: APPROVED (người đọc bản sửa lại, `5d974aa..a089e79`)

Tám lỗi chặn đã sửa: tên nhóm đứng trước lần người dùng sửa tay; tên dự án chỉ dò ở 300 ký tự đầu; gộp tin của người khác mà không báo; hoàn tác hai lần gộp không về giờ cũ; đóng việc khi người nhờ nhắn thiếu ngay sau câu nhận; câu nhắn thiếu ở lượt sau bị bỏ; mất ngày ở dòng cuối thư trả lời; câu xác nhận về thứ khác vẫn đóng việc.

Lỗi thứ chín do chính phần sửa góp ý sinh ra. Hàm xét câu có hợp với việc bị thu hẹp, mà hàm đó còn dùng để đếm: có hai việc cùng hợp thì máy không đoán. Bản cuối đếm rộng như cũ, điều kiện chặt chỉ đặt ở bước đóng. Hai chỗ vá khác gây sót nhiều hơn phần được nên đã bỏ. Sau lượt đọc cuối, người làm thêm các chữ "đc", "dc", "vào", "truy cập" vào danh sách bản mềm. Chỗ này chỉ làm máy đóng ít đi, có bài thử, chưa ai đọc lại.

## Đã kiểm

- Phá thử của hai người kiểm: 8 trên 8 chỗ ở mảng tự gộp và tự đóng, 5 trên 8 chỗ ở mảng xếp dự án bị bài thử bắt.
- Bản gộp với phần 3: 43 tình huống tự đóng, 52 tình huống gộp và xếp dự án, không lỗi chặn. Có ba vòng đóng rồi hoàn tác, ba tin gộp hoàn tác theo cả sáu thứ tự, hai tổ chức cùng dữ liệu.
- So bản cuối với bản đã duyệt trên 596.904 tổ hợp tên việc và câu xác nhận: không việc nào bị đóng thêm. Người đọc tự so trên 552.874 lượt khác, cùng kết quả.
- Phá thử phần sửa cuối: 10 trên 10 chỗ bị bài thử bắt.
- Migration 0062 trên CSDL có sẵn 500 dự án: dữ liệu cũ giữ nguyên.

## Góp ý không chặn, để lại

- Hai thư khác tiêu đề của cùng một người được tính là một cuộc trò chuyện.
- Việc gắn sao, việc cha còn việc con đang mở vẫn được máy đóng khi có câu xác nhận rõ.
- Dòng đầu đoạn trích thư không ghi năm thì không cắt được.
- Trong nhóm, việc cũ đã xong, người khác nhờ lại và người dùng đáp lời: có thể có hai dòng báo cho một lời nhờ. Bấm Hoàn tác cả hai thì ra hai việc trùng tên.
- Từ khóa hai tiếng mà bỏ dấu thì trùng chữ thường gặp ("tín chỉ" và "tin chi tiết") có thể nhận nhầm. Không đặt từ khóa kiểu đó.
- Thư ký bằng "Thân,": tên đơn vị trong chữ ký vẫn tính là lời của thư.
- "Nhận được file rồi" vẫn đóng việc gửi vật không phải tệp, khi AI chỉ nhầm và cuộc trò chuyện chỉ có một việc hợp.
