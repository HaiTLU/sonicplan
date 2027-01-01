-- Sổ thu chi cá nhân (PM duyệt 30/12/2026). Để riêng khỏi tin_nhan: bảng đó được AI, MCP, Drive và trạm Claude đọc.
-- so_tien là số nguyên đồng; rỗng khi giao dịch bằng ngoại tệ mà chưa biết số tiền Việt (so_goc, tien_te giữ số gốc).
-- trung: 0 bình thường, 1 nghi trùng (chưa tính vào tổng), 2 người dùng xác nhận là giao dịch khác.
-- trung_voi: khi trung = 1 là id dòng được tính; khi trung = 2 là id lớn nhất lúc xác nhận (khác mọi dòng có tới lúc đó).
-- lo: mã lần nhập sao kê, để hai dòng trong cùng một tệp không bị ghép với nhau.
-- Chỉ lưu 4 số cuối của tài khoản, thẻ.
CREATE TABLE IF NOT EXISTS tai_khoan_tien (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id  TEXT NOT NULL REFERENCES to_chuc(id),
  ngan_hang   TEXT NOT NULL,
  so_cuoi     TEXT NOT NULL DEFAULT '',
  loai        TEXT NOT NULL DEFAULT 'tai_khoan',
  ten         TEXT NOT NULL,
  tao_luc     TEXT NOT NULL,
  UNIQUE (to_chuc_id, ngan_hang, so_cuoi)
);

CREATE TABLE IF NOT EXISTS giao_dich (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id    TEXT NOT NULL REFERENCES to_chuc(id),
  tai_khoan_id  INTEGER REFERENCES tai_khoan_tien(id),
  nguon         TEXT NOT NULL,
  ma_goc        TEXT NOT NULL,
  lo            TEXT,
  chieu         TEXT NOT NULL CHECK (chieu IN ('vao', 'ra')),
  so_tien       INTEGER,
  so_goc        TEXT,
  tien_te       TEXT NOT NULL DEFAULT 'VND',
  ngay          TEXT NOT NULL,
  gio           TEXT,
  noi_dung      TEXT NOT NULL DEFAULT '',
  nhom          TEXT NOT NULL DEFAULT 'chua',
  nhom_tay      INTEGER NOT NULL DEFAULT 0,
  trung         INTEGER NOT NULL DEFAULT 0,
  trung_voi     INTEGER,
  an            INTEGER NOT NULL DEFAULT 0,
  tao_luc       TEXT NOT NULL,
  UNIQUE (to_chuc_id, nguon, ma_goc)
);
CREATE INDEX IF NOT EXISTS giao_dich_ngay ON giao_dich (to_chuc_id, ngay);
CREATE INDEX IF NOT EXISTS giao_dich_so_tien ON giao_dich (to_chuc_id, so_tien, chieu);

CREATE TABLE IF NOT EXISTS quy_tac_chi (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id  TEXT NOT NULL REFERENCES to_chuc(id),
  mau         TEXT NOT NULL,
  nhom        TEXT NOT NULL,
  tao_luc     TEXT NOT NULL,
  UNIQUE (to_chuc_id, mau)
);

-- Thư báo giao dịch mà hệ thống không đọc ra số tiền: để người dùng tự xem, không chuyển cho AI. Không lưu nội dung thư.
CREATE TABLE IF NOT EXISTS thu_ngan_hang_cho (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  to_chuc_id  TEXT NOT NULL REFERENCES to_chuc(id),
  ma_goc      TEXT NOT NULL,
  nguoi_gui   TEXT NOT NULL,
  tieu_de     TEXT NOT NULL,
  thoi_diem   TEXT NOT NULL,
  da_xem      INTEGER NOT NULL DEFAULT 0,
  UNIQUE (to_chuc_id, ma_goc)
);
