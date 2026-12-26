# Phản biện phần 3 (26/12/2026)

Ba trợ lý đọc độc lập nhánh phần 3, mỗi người một mảng. Lỗi bị trả về được sửa, rồi hai người khác kiểm từng lỗi. Sau đó một người đọc riêng phần vá `f78eb91..aeb01b7`, và một người đọc bản gộp với phần 2 tại `b159ff9`. Lời dặn của người làm có phạm vi, định nghĩa lỗi chặn và danh sách tình huống cần thử.

STATUS: REJECTED rồi sửa (mảng tự đóng cuộc hẹn: hai lỗi chặn)
STATUS: REJECTED rồi sửa (mảng Để sau: một lỗi chặn)
STATUS: APPROVED (mảng bản tin và nút)
STATUS: APPROVED (hai người kiểm phần sửa: ba lỗi trên đã hết)
STATUS: APPROVED (người đọc phần vá)
STATUS: APPROVED (người đọc bản gộp với phần 2)

Ba lỗi chặn đã sửa: bấm Gộp sau khi máy đã đóng cuộc hẹn cũ thì mất cuộc hẹn mới; sửa ngày giờ của cuộc hẹn máy đã đóng thì việc vẫn đóng; việc người dùng vừa sửa ghi chú, giờ hay sao vẫn bị cất vào Để sau.

Sau lượt đọc cuối, người làm thêm một dòng trong `deNghiNgay`: ngày đề nghị bỏ cả bốn ngày nghỉ lễ dương lịch. Có bài thử; chưa ai đọc lại dòng này.

## Đã kiểm

- Phần vá: 39 tình huống viết trước khi đọc mã, bản vá đúng 38, bản trước đúng 30.
- Chuỗi kéo, sửa, Hoàn tác trên cuộc hẹn máy đã đóng: 14 trên 14 và 6 trên 6 tình huống đúng.
- Phá thử: 14 trên 16 chỗ ở mảng tự đóng, 19 trên 20 chỗ ở mảng Để sau, 12 trên 13 chỗ ở phần vá bị bài thử bắt.
- Migration 0061 chạy hai lần trên CSDL có dữ liệu, không lỗi.
- Bản gộp với phần 2: 39 chuỗi thao tác trên cuộc hẹn máy đã đóng, 33 đúng, 2 chấp nhận được, 4 sai cùng một lỗi hiếm (góp ý đầu tiên dưới đây). Chạy đầu cuối bằng AI giả, Google giả, hai tổ chức cùng dữ liệu, mỗi nút bấm hai lần liền: đúng.
- Migration 0061 trên CSDL 3.000 việc: dữ liệu cũ giữ nguyên.

## Góp ý không chặn, để lại

- Cuộc hẹn từ 20 giờ trở đi được đóng vào sáng hôm sau. Kéo sang hôm nay rồi sửa riêng giờ về lúc đã qua thì máy đóng lại. Người đọc ước dưới một lần mỗi tháng.
- Kéo sự kiện trên Lịch Google sang hôm nay ở giờ đã qua thì việc vẫn là đã đóng, giữ ngày cũ; kéo trên web thì mở lại.
- Hai ca cùng tên cùng ngày trên Lịch thứ hai chỉ tạo ca đầu, có từ trước.
- Chưa có bài thử cho việc trang Việc gửi mã việc vừa kéo.
- Cất một việc trễ làm trò chơi tính thêm một màn.
- Một tổ chức chặn bot làm tổ chức sau mất lời nhắc giờ hẹn, có từ trước (bản tin và báo cáo tuần thì đã sửa).
