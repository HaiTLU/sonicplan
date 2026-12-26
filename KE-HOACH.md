# Kế hoạch: sửa cách sắp lịch và xếp dự án

PM duyệt ngày 26/12/2026. Bản cũ (Hệ thống rút kinh nghiệm) nằm trong lịch sử git. Tệp này không ghi tên người, tên việc thật vì kho công khai.

## Vì sao làm

Mỗi đêm lúc 23:00 máy đổi hạn của mọi việc chưa xong sang ngày mai, kể cả cuộc hẹn đã diễn ra. Vì vậy sáng nào danh sách cũng có việc không còn gì để làm. Nhiều việc bị xếp sai dự án hoặc chưa có dự án.

## PM đã chốt

1. Cuộc hẹn đã qua mà chưa bấm: tự đóng ở đúng ngày giờ thật, không báo.
2. Việc quá hạn: giữ hạn thật. Bản tin 8h nêu tối đa 5 việc trễ, mỗi việc một ngày đề nghị và nút Đồng ý, Xong, Bỏ.
3. Trễ quá 7 ngày mà không ai động tới: vào mục Để sau, không tính là xong. Thứ Hai liệt kê một lượt.
4. Máy được tự làm rồi báo kèm nút Hoàn tác, chỉ ba bước: xếp dự án khi chắc, gộp việc trùng rõ, đóng việc khi chính người nhờ xác nhận đã xong.

## Bốn phần, mỗi phần một PR

- [ ] **Phần 1, nhánh `claude/sap-lich-1-dung-doi`.**
  - [x] Bỏ bước đổi hạn và tự ghi xong lúc 23:00 (commit riêng, đứng đầu).
  - [x] Bản tin và trợ lý bỏ cuộc hẹn đã qua; quá hạn nêu tối đa 5 việc.
  - [x] Thư nhắc của Lịch Google không thành việc mới.
  - [x] Lần dọn dữ liệu không vào lịch sử học.
  - [x] Phản biện (sáu vòng) và biên nhận.
  - [ ] Gộp, kiểm trên bản chạy thật.
- [ ] **Phần 2, nhánh `claude/sap-lich-2-ngay-gio`.** Đọc đúng ngày giờ trong tin; nhận ra việc trùng; giữ độ dài cuộc họp trên Lịch Google; việc mở lại không bị đóng lần nữa.
- [ ] **Phần 3, nhánh `claude/sap-lich-3-dong-hen`, migration 0061.** Tự đóng cuộc hẹn; mục Để sau; bản tin có nút.
- [ ] **Phần 4, nhánh `claude/sap-lich-4-du-an`, migration 0062.** Ngừng dự án; xếp dự án theo cuộc trò chuyện; ba bước máy tự làm.

## Cách làm mỗi phần

- Kiểm thử hỏng trước, sửa mã sau, rồi chạy cả bộ `npm test`. Có giao diện thì chạy thêm `scripts/kiem-tro-nang.mjs`.
- Phản biện từ diff, chấm SDLC từ 70 điểm, job `kiem` và `tro-nang` đạt thì mới gộp.
- Gộp vào `main` là máy chủ tự cập nhật. Không gộp trong 7:50-8:10, 16:50-17:10, 22:50-23:10 vì phút bị lỡ không chạy bù.
- Có lỗi thì đẩy commit revert. Riêng commit đầu của phần 1 (bỏ đổi hạn) giữ lại.
