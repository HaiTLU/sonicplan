# Phản biện phần 2: lượt soát thứ năm và hai lượt đọc phần sửa cuối (26/12/2026)

Ở lượt soát thứ năm, hai trợ lý đọc độc lập toàn bộ thay đổi so với `main`, một người phần giờ hẹn, một người phần ngày và gộp tin. Sau đó một người đọc riêng `9a6a999..ae8d5b3`, một người khác đọc `ae8d5b3..9ddfa78`. Lời dặn của người làm có phạm vi, tiêu chí đạt bằng số đặt trước khi đọc, và danh sách điểm cần thử.

STATUS: APPROVED (người đọc 1, phần ngày và gộp tin)
STATUS: REJECTED rồi sửa (người đọc 2, phần giờ hẹn: một lỗi ở tin không dấu có tên người)
STATUS: APPROVED (người đọc 3, phần sửa ngay sau đó, xác nhận lỗi trên đã hết)
STATUS: APPROVED (người đọc 4, mười dòng mã sửa sau cùng)

Sau người đọc 4, người làm sửa thêm một điều kiện trong `doiGioAnh` theo đúng gợi ý của người đó: giờ viết dấu hai chấm ("08:00 PM Hanoi") là buổi tối. Có bài thử và phép phá mã; chưa ai đọc lại dòng này.

Tiêu chí đặt trước: không ca nào `main` đúng mà bản mới sai gặp từ một lần mỗi tháng trở lên; không ném lỗi, không treo; không nới bài thử của `main` ngoài những chỗ đổi hành vi có chủ đích.

## Đã kiểm

- Phần ngày và gộp tin: 144 ca viết trước khi đọc mã. Cả hai bản đúng 122, bản mới đúng thêm 10, `main` đúng mà bản mới sai 0.
- Phần giờ hẹn: 120 ca. `main` đúng 101, bản mới 109.
- Hai bộ tình huống của các lượt soát trước, đo lại trên mã cuối: 231 ca, `main` đúng 166, bản mới 218; 288 ca, `main` 208, bản mới 247.
- 3.840 ca gộp tin: bản này hỏng 510, `main` hỏng 792.
- Chuỗi 60.000 ký tự: không treo.
- Bốn lượt soát trước trả về 10, 5, 6 và 7 lỗi, đều đã sửa kèm bài thử.

## Góp ý không chặn, để lại

- Một giờ nhắc hai lần, lần đầu là "xong trước 15h" của việc khác: coi 15h là hạn nên nêu thừa cuộc hẹn.
- "Họp xong gặp anh lúc 15h nhé", "Cuộc họp chuyển đến 16h nhé anh": coi là hạn, nên qua giờ vẫn nêu.
- "Gặp khách xong trước lúc 15h, 15h khách họp": vẫn coi là giờ hẹn.
- "2:30 - 4:00 PM" chỉ ghi PM ở cuối: đọc giờ đầu là 02:30, `main` cũng vậy.
- "Hạn nộp anh chuyển giúp em sang 17h", "gap anh Tuan truoc khoang 15h": đọc sai, `main` cũng sai.
- Hai kiểu câu dời lịch hiếm ở nhóm ngày, ba ca trên 519 tình huống kém `main`: ghi ở `DECISIONS.md`.
