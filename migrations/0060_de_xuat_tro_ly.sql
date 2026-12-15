-- Đề xuất của trợ lý (kiểu Claude Duet): mỗi 3 giờ AI đọc tin Zalo, người đang chờ trả lời và việc đang mở,
-- rồi đề xuất từng hành động cụ thể. Không hành động nào chạy khi người dùng chưa bấm Duyệt.
-- loai kiểm trong mã (src/de-xuat-tro-ly.js), không đặt CHECK để thêm loại mới không phải dựng lại bảng.
-- khoa: chống đề xuất trùng; một khóa đã có (kể cả đã bỏ) thì không đề xuất lại.
-- trang_thai: cho -> dang_chay -> duyet | loi; cho -> bo; cho -> het_han (quá 48 giờ).
CREATE TABLE IF NOT EXISTS de_xuat_tro_ly (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id    TEXT NOT NULL REFERENCES to_chuc(id),
  loai          TEXT NOT NULL,
  tieu_de       TEXT NOT NULL,
  ly_do         TEXT NOT NULL DEFAULT '',
  du_lieu       TEXT NOT NULL DEFAULT '{}',
  khoa          TEXT NOT NULL,
  trang_thai    TEXT NOT NULL DEFAULT 'cho' CHECK (trang_thai IN ('cho', 'dang_chay', 'duyet', 'bo', 'het_han', 'loi')),
  ket_qua       TEXT,
  tao_luc       TEXT NOT NULL,
  xu_ly_luc     TEXT,
  xu_ly_qua     TEXT,
  UNIQUE (to_chuc_id, khoa)
);
CREATE INDEX IF NOT EXISTS de_xuat_tro_ly_cho ON de_xuat_tro_ly (to_chuc_id, trang_thai, tao_luc);
