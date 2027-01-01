# Phản biện mã: thu-chi

Trợ lý phan-bien-ma, bốn vòng, 30/12/2026 đến 01/01/2027. Vòng 1-3: REJECTED. Vòng 4: APPROVED.

- Vòng 1 (18 phát hiện): đếm hai lần khi ba nguồn cùng báo, một thư vào hai đường, "khoản" bị đọc thành "hoàn", thư giả qua tên hiển thị, cột "No." thành số tiền, nạp điện thoại MoMo thành chuyển nội bộ.
- Vòng 2: kết quả phụ thuộc thứ tự nạp. Chống trùng viết lại thành hàm thuần `src/ghep-trung.js`.
- Vòng 3: khoản mua bằng ví mất khỏi tổng khi sao kê ngân hàng ghi nạp ví. Sửa thứ tự chọn dòng được tính.
- Vòng 4: bảy phát hiện vòng 3 đã hết, không còn mức chặn. Hai phép phá mã lọt (ưu tiên dòng đã bấm "khác", nhóm tự xếp) đã có bài kiểm thêm sau đó.

Còn lại, đã chấp nhận:

- Thư nạp ví có thể ghép với khoản mua khác cùng giá, sát ngày trên sao kê; dòng bị gắn cờ nên người dùng thấy và sửa được.
- Hai, ba lần chi cùng giá trong vài ngày, có ví và sao kê trễ: tính thừa 0,20% đến 0,33% ở bộ thử ngẫu nhiên của người phản biện.
- Thư vào qua địa chỉ chuyển tiếp không kiểm được DMARC (ghi ở SECURITY.md).
