-- Mục Để sau (PM chốt 26/12/2026): việc trễ quá 7 ngày mà không ai động tới thì rời các danh sách hằng ngày, không tính là xong.
-- de_sau_luc: lúc cất. Trạng thái vẫn là 'mo', nên mã cũ vẫn chạy khi phải quay về bản trước.
ALTER TABLE viec ADD COLUMN de_sau_luc TEXT;
-- Tìm lần đóng gần nhất của từng việc (máy đóng cuộc hẹn hay người dùng bấm xong) mà không đọc cả bảng.
CREATE INDEX IF NOT EXISTS idx_viec_su_kien_viec ON viec_su_kien (viec_id);
-- Có người động tới thì việc tự rời Để sau. Đặt ở trigger vì nhiều nơi ghi các cột này (web, Telegram, Lịch Google, đề xuất, ô hỏi, MCP).
CREATE TRIGGER IF NOT EXISTS viec_roi_de_sau AFTER UPDATE OF han_ngay, trang_thai, sao, hoi_lai_ngay, bat_dau_luc ON viec
WHEN OLD.de_sau_luc IS NOT NULL AND NEW.de_sau_luc IS NOT NULL AND (
  NEW.han_ngay IS NOT OLD.han_ngay OR NEW.trang_thai <> OLD.trang_thai OR (NEW.sao = 1 AND COALESCE(OLD.sao, 0) = 0)
  OR (NEW.hoi_lai_ngay IS NOT NULL AND NEW.hoi_lai_ngay IS NOT OLD.hoi_lai_ngay)
  OR (NEW.bat_dau_luc IS NOT NULL AND NEW.bat_dau_luc IS NOT OLD.bat_dau_luc))
BEGIN UPDATE viec SET de_sau_luc = NULL WHERE id = NEW.id; END;
-- Có tin mới nhắc tới việc cũng vậy.
CREATE TRIGGER IF NOT EXISTS viec_roi_de_sau_vi_tin AFTER INSERT ON viec_su_kien WHEN NEW.loai IN ('tin_trung', 'doi_han', 'tien_do')
BEGIN UPDATE viec SET de_sau_luc = NULL WHERE id = NEW.viec_id AND to_chuc_id = NEW.to_chuc_id AND de_sau_luc IS NOT NULL; END;
-- Nút Bỏ trên Telegram từ bản này mới ghi vào lịch sử, nên số việc bị bỏ tăng mà AI không kém đi: 21 ngày đầu (ba kỳ) vòng học chưa xét tự tắt.
-- Dùng lại mốc "người dùng vừa bật lại", mốc này nghỉ 7 ngày.
INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) SELECT id, 'hoc_hang_ngay_bat_lai', strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+14 days') FROM to_chuc WHERE true
  ON CONFLICT (to_chuc_id, khoa) DO UPDATE SET gia_tri = excluded.gia_tri;
