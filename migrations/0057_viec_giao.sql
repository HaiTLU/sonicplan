-- Việc giao người khác: ai làm, cuộc trò chuyện Zalo của người đó (để mở khung soạn), ngày hẹn hỏi lại.
-- Chỉ thêm cột, không đổi dữ liệu cũ. hoi_lai_nhac: ngày (giờ Việt Nam) đã nhắc gần nhất, để mỗi ngày chỉ nhắc một lần.
ALTER TABLE viec ADD COLUMN giao_cho TEXT;
ALTER TABLE viec ADD COLUMN giao_khoa TEXT;
ALTER TABLE viec ADD COLUMN hoi_lai_ngay TEXT;
ALTER TABLE viec ADD COLUMN hoi_lai_nhac TEXT;
CREATE INDEX IF NOT EXISTS viec_hoi_lai ON viec (to_chuc_id, trang_thai, hoi_lai_ngay);
