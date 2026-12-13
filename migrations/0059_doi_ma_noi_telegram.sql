-- Mã nối Telegram cũ từng hiện cho mọi thành viên. Người nối được Telegram giao được việc cho Claude, nên bỏ mã cũ;
-- mã mới tự sinh khi chủ tổ chức mở trang Kết nối. Cuộc trò chuyện đã nối không đổi.
DELETE FROM cai_dat WHERE khoa = 'telegram_ma_noi';
