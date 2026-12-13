-- Bộ nhớ theo người và việc: lý do, phương án đã loại, ai là người nói, mục trùng chờ duyệt, nhật ký hỏi đáp Telegram.
ALTER TABLE ghi_nho ADD COLUMN ly_do TEXT;
ALTER TABLE ghi_nho ADD COLUMN da_loai TEXT;
-- 'loi_pm' chỉ dành cho chữ do chính người dùng gõ. Mặc định là 'ai_suy_ra', và CHECK không cho mục nguồn AI mang nhãn lời PM.
ALTER TABLE ghi_nho ADD COLUMN nhan TEXT NOT NULL DEFAULT 'ai_suy_ra' CHECK (nhan = 'ai_suy_ra' OR (nhan = 'loi_pm' AND nguon = 'tay'));
-- Mục đã gộp vẫn còn nguyên, chỉ ẩn đi; trỏ tới mục được giữ.
ALTER TABLE ghi_nho ADD COLUMN thay_the_boi INTEGER;

-- Mục cũ đều giữ 'ai_suy_ra': dữ liệu cũ không phân biệt được chữ người dùng gõ với chữ hệ thống ghi hộ hoặc mục AI được hoàn tác.

CREATE TABLE IF NOT EXISTS ghi_nho_gop (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id  TEXT NOT NULL,
  a_id        INTEGER NOT NULL,
  b_id        INTEGER NOT NULL,
  do_giong    REAL NOT NULL,
  trang_thai  TEXT NOT NULL DEFAULT 'cho' CHECK (trang_thai IN ('cho', 'da_gop', 'khong_trung')),
  giu_id      INTEGER,
  giu_ghim_cu INTEGER,
  giu_duyet_cu INTEGER,
  tao_luc     TEXT NOT NULL,
  quyet_luc   TEXT,
  CHECK (a_id < b_id),
  UNIQUE (to_chuc_id, a_id, b_id)
);

CREATE TABLE IF NOT EXISTS chat_telegram (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id  TEXT NOT NULL,
  cau         TEXT NOT NULL,
  tra_loi     TEXT NOT NULL,
  tim         TEXT NOT NULL,
  luc         TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_telegram_theo_luc ON chat_telegram (to_chuc_id, luc);
