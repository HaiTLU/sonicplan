# Triển khai Sonicplan

Cập nhật 13/12/2026. Bản chính chạy trên VPS, không còn chạy trên Cloudflare Workers hay Mac mini.

## Đang chạy ở đâu

| Thành phần | Nơi |
|---|---|
| Địa chỉ | `https://plan.sonicapp.top`, qua Cloudflare Access rồi Cloudflare Tunnel |
| Mã và dữ liệu | VPS, `~/apps/sonicplan`, dữ liệu ở `du-lieu/sonicplan.sqlite` |
| Dịch vụ web | `systemd --user`, `sonicplan.service`, nghe `127.0.0.1:8787` |
| Đọc Zalo | `zalo-listener.service`, thư mục `~/apps/sonicapp/zalo` |
| Trạm Claude | `sonicplan-tram.service` |
| Máy nhận việc của GitHub | `runner-sonicplan.service` |

## Lên bản mới

1. Mở PR. Hai bước `kiem` và `tro-nang` phải đạt.
2. Chấm SDLC từ 70 điểm. Dưới 70 thì cần PM duyệt riêng.
3. Gộp vào `main`. Luồng `.github/workflows/trien-khai-mac.yml` (tên cũ, nay chạy trên VPS) gọi `may-chu/cap-nhat.sh`.
4. Kịch bản đó sao lưu dữ liệu, kéo mã, áp migration, khởi động lại rồi gọi `/api/suc-khoe`. Sao lưu lỗi thì dừng, bản đang chạy giữ nguyên.

Kiểm sau khi lên, trên VPS:

```bash
git -C ~/apps/sonicplan log --oneline -1
```

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8787/api/suc-khoe
```

## Quay lại bản cũ

Cách chính: hoàn tác PR bằng một PR mới (`gh pr revert <số>`) rồi gộp. Chỉ dùng khi PR đó không có migration xóa hoặc đổi bảng: `may-chu/migrate.js` không có chiều lùi, nên hoàn tác mã không trả lại dữ liệu. Có migration như vậy thì dùng cách gấp.

Cách gấp, khi web đã hỏng, chạy trên VPS trong `~/apps/sonicplan`:

1. Dừng máy nhận việc và web để không có bản nào tự lên trong lúc sửa: `systemctl --user stop runner-sonicplan.service sonicplan.service`.
2. Đưa mã về bản tốt gần nhất: `git checkout <mã commit>`.
3. Chỉ khi bản hỏng có migration xóa hoặc đổi bảng: giữ lại tệp dữ liệu đang có dưới tên khác, kể cả tệp `-wal` và `-shm`. Chép bản sao lưu ngay trước lần triển khai hỏng (xem ngày giờ trong tên tệp ở `du-lieu/sao-luu-trien-khai/`) vào `du-lieu/sonicplan.sqlite`. Đừng lấy bản mới nhất: mỗi lần chạy lại `cap-nhat.sh` đều tạo một bản, có thể là bản sau migration. Dữ liệu ghi sau lúc sao lưu sẽ mất.
4. Bật lại: `systemctl --user start sonicplan.service`, rồi kiểm `/api/suc-khoe`.
5. Gộp bản sửa vào `main` xong mới đưa VPS về `main`: `git fetch origin main && git checkout -B main origin/main`, rồi `SONICPLAN_DIR=~/apps/sonicplan SONICPLAN_LAUNCHD=sonicplan bash may-chu/cap-nhat.sh` (thiếu hai biến này thì kịch bản tìm thư mục của Mac mini và dừng). Thấy thoát 0 mới bật lại `runner-sonicplan.service`. Không dùng `git checkout main` trơn: nhánh `main` trên VPS còn ở bản hỏng.

Migration chỉ cộng thêm thì mã cũ chạy được trên dữ liệu mới, bỏ qua bước 3.

### Diễn tập 13/12/2026

Làm trên VPS, trong thư mục tạm, bản chép dữ liệu, máy chủ thử nghe ở 127.0.0.1:8799, tắt hẹn giờ, không có tệp bí mật.

| Bước | Kết quả |
|---|---|
| Bản `5d27d76` khởi động | `/api/suc-khoe` trả 200, gọi `/api/viec` không đăng nhập trả 401 |
| Quay về `ff21c4f` cùng bản sao lưu | 200 và 401, `integrity_check` ok |
| Số dòng trước và sau | 607 việc, 10.273 tin, 78 ghi nhớ, 55 migration, bằng nhau |
| Thời gian đổi bản | 0,5 giây, chưa tính thời gian người thao tác |

Hai bản này không khác nhau về migration. Chưa diễn tập trường hợp bản mới có migration xóa bảng, và chưa diễn tập bước 1 và 5.

## Người bảo trì

Nguyễn Nam Hải. Claude sửa theo lệnh của người bảo trì, qua PR.
