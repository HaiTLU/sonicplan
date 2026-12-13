-- Người đang chờ trả lời (Zalo cá nhân, Gmail), mỗi cuộc trò chuyện hoặc luồng thư một dòng.
-- moc: thời điểm tin cuối của người kia. Bấm "Bỏ qua" thì dòng đó im tới khi có tin mới hơn moc.
CREATE TABLE IF NOT EXISTS dang_cho (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id     TEXT NOT NULL REFERENCES to_chuc(id),
  khoa           TEXT NOT NULL,
  ten            TEXT NOT NULL,
  moc            TEXT NOT NULL,
  trang_thai     TEXT NOT NULL DEFAULT 'cho' CHECK (trang_thai IN ('cho', 'bo_qua')),
  cap_nhat_luc   TEXT NOT NULL,
  UNIQUE (to_chuc_id, khoa)
);
