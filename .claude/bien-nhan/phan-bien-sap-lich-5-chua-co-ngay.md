# Phản biện phần 5: hỏi ngày cho việc mới, cất việc chưa có hạn

Bốn lượt đọc độc lập với sáu người đọc (lượt 1 ba người, các lượt sau mỗi lượt một người). Người đọc chỉ nhận hợp đồng và diff.

STATUS: APPROVED (nút Telegram)
STATUS: APPROVED (cất việc và nhãn)
STATUS: REJECTED rồi sửa (số liệu: tài liệu sai về trang Dự án)
STATUS: REJECTED rồi sửa (đọc `d0d7334`: hai lỗi chặn)
STATUS: REJECTED rồi sửa (đọc `4b23d73`: một lỗi chặn)
STATUS: APPROVED (đọc `9e0c96a`)

- Lượt 1 (commit 69debac, ba người đọc theo ba phần): nút Telegram duyệt; cất việc và nhãn duyệt; số liệu trả về vì tài liệu nói sai về trang Dự án, đã sửa.
- Lượt 2 (commit d0d7334): trả về hai lỗi (dọn việc cuối của dự án làm tính thành hạ Boss; cuộc gọi đi còn nằm ở phần tin trước). Lỗi hai đã sửa. Lỗi một: xem lượt 4.
- Lượt 3 (commit 4b23d73): trả về một lỗi (bản sửa lỗi một làm mất lần hạ Boss đã có).
- Lượt 4 (commit 9e0c96a): duyệt. Trò chơi trở về đúng cách tính đang chạy. Sau lượt này chỉ sửa tài liệu và thêm một ca thử, không đổi tệp nào trong src hay public.

## Lượt 4, kết luận: APPROVED

Lỗi chặn: không có.

Nên sửa:

- Câu "để điểm và lần hạ Boss đã có không bị mất" chưa đúng trong mọi trường hợp. Tình huống: dự án có 4 việc, 1 việc cất Để sau, 3 việc xong ngày 05/10 (hạ Boss 1 lần), sau đó có việc thứ 5 đang mở. Đóng việc đang cất bằng "[Sửa dữ liệu]" thì điểm giảm từ 205 xuống 80, cấp từ 2 xuống 1, số lần hạ Boss từ 1 xuống 0. Lý do: việc đang cất không có trong danh sách trò chơi; khi đóng, nó quay lại danh sách và được coi là đang mở vào ngày hạ Boss cũ. Bản đang chạy ra đúng cùng số, và bấm Xong thường cũng giảm như vậy, nên đây là lỗi có từ trước, không do lần sửa này. Bản 4b23d73 còn giảm thấp hơn (60). Tôi không coi là lỗi chặn vì điểm 1 yêu cầu trò chơi y như bản đang chạy. Tuy vậy, trước khi đóng thêm nhiều việc đang cất nên biết điểm có thể giảm. Nên sửa lời ở CHANGELOG.md, DECISIONS.md dòng 35 và tên phép kiểm "dọn việc nào thì điểm ... cũng không mất" cho đúng phạm vi, hoặc mở việc riêng để sửa lanHaBoss. Tái hiện: cd sonicplan-5t && node --no-warnings --test --test-name-pattern='^M ' <thư mục tạm>/pb22/thu.test.mjs (CHANGELOG.md:14; DECISIONS.md:41; test/hieu-suat.test.js:152; src/game.js:88-102)
- Hai cách viết luật cuộc gọi đi lệch nhau ở 2 dạng chữ: có dấu cách ở đầu, và chữ có dấu viết dạng tách rời (NFD). Bản JS nhận là cuộc gọi đi, bản SQL không nhận, nên tin đó vẫn vào phần "Tin trước đó" và mẫu rà soát. Hợp đồng nói dữ liệu thật chỉ có một dạng chữ nên chưa gây hại. Muốn chắc thì chuẩn hóa NFC và bỏ dấu cách ngay lúc nhận tin (src/nhan-zalo.js:40), hoặc cho bản JS so thẳng như SQL. (src/viec.js:508-512)
- Bộ kiểm chưa bắt được khi bỏ điều kiện nguon = 'zalo' trong câu SQL: năm tệp kiểm liên quan vẫn xanh. Nên thêm một tin Gmail do 'Tôi' gửi, có cùng chữ mở đầu, vào phép kiểm mẫu rà soát. Mã hiện tại xử lý đúng trường hợp này (tôi đã thử riêng). (test/tho-claude.test.js:201-213)

Đã kiểm:

- Điểm 1: git diff c0ce81c..HEAD -- src/game.js test/game.test.js rỗng (0 byte).
- Điểm 1, tình huống của hợp đồng (4 việc, 1 việc cất Để sau, 3 việc xong từ trước, dọn việc đang cất): điểm 205 lên 240, cấp giữ 2, số lần hạ Boss giữ 1. Bản đang chạy ra cùng số.
- Điểm 1, các trang khác: đọc mã thấy hieu-suat.js, ban-tin.js, tong-hop.js, api/tong-quan.js, api/dashboard.js, du-an.js (số xong 7 ngày) vẫn bỏ việc đã dọn.
- Điểm 2: 60 cuộc gọi đi sau 9 tin thật vẫn lấy đủ 8 tin thật gần nhất, đúng thứ tự.
- Điểm 2: nội dung NULL và người gửi NULL đều được giữ; tin tổ chức khác và tin đã ẩn không lọt vào; tin Gmail có cùng chữ mở đầu vẫn được giữ; chữ và liên kết mình gửi, cuộc gọi tới vẫn được giữ.
- Điểm 2, lượt tin mới: 25 cuộc gọi đi cùng 1 tin thật thì AI chỉ được gọi một lần, không thấy cuộc gọi nào, mọi tin đều ghi là đã đọc. Khi AI lỗi, cả cuộc gọi lẫn tin thật đều quay về hàng chờ, không tin nào kẹt.
- Điểm 2, so JS với SQL trên 195 tổ hợp nguồn, người gửi, nội dung: chỉ lệch 2 dạng đã nêu ở phần nên sửa. Hàm laCuocGoiDi không xuất ra nên tôi thử qua laTinVun với tiêu đề khác rỗng.
- Điểm 3: mẫu rà soát lấy đúng 7 tin cần giữ (chữ mình viết, hai kiểu liên kết, cuộc gọi tới, người gửi NULL, hai tin Gmail), bỏ cả 40 cuộc gọi đi, tin tổ chức khác và tin đã ẩn.
- Điểm 4: 300 cuộc ngẫu nhiên không có cuộc gọi đi cho kết quả giống hệt bản đang chạy; chạy hai lượt, lượt sau có 1.378 tin trước đó và 74 cuộc đủ 8 tin.
- Điểm 5: đối chiếu dòng CHANGELOG về số đếm, dòng về cuộc gọi và DECISIONS dòng 35 với mã. Phần mô tả cách tính đúng; câu nêu lý do về trò chơi nói quá, đã ghi ở phần nên sửa.
- Vòng nhập: nạp riêng 92 tệp gồm mọi tệp trong src (kể cả src/api) và may-chu/tho-claude.js, không tệp nào lỗi. Kho không có server.js; tệp chạy máy chủ là may-chu/chay.js, nạp được.
- Cả bộ kiểm: 1075 phép, 1074 đạt, 0 hỏng, 1 todo, khoảng 32 giây.
- Phá mã: bắt được 6/7; lọt: bỏ điều kiện nguon = 'zalo' trong SQL.
- Bản chép: <thư mục tạm>/pb22/ban, 4,5 MB. Hai kho đọc vẫn sạch theo git status.

Chưa kiểm:

- Chưa chạy trên D1 thật. Giới hạn 50 byte của LIKE và việc substr chạy được là theo lời hợp đồng, tôi không đo lại.
- Chưa xem dữ liệu thật, nên chưa tự xác nhận chỉ có một dạng chữ cuộc gọi, và chưa biết có bao nhiêu dự án thật rơi vào tình huống giảm điểm.
- Chưa mở giao diện trang Hiệu suất và trò chơi trên trình duyệt.

Xử lý các mục nên sửa: mục 1 và mục 3 đã sửa ở commit sau. Mục 2 để nguyên, vì dữ liệu thật chỉ có một dạng chữ và bản JS nhận rộng hơn thì không sinh lỗi.
