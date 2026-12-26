-- Ngừng dự án (PM chốt 26/12/2026): dự án đã ngừng không nhận việc mới và không đưa cho AI, việc và lịch sử cũ giữ nguyên.
-- ngung_luc: lúc ngừng; trống là đang dùng. Chỉ thêm cột, nên mã cũ vẫn chạy khi phải quay về bản trước.
ALTER TABLE du_an ADD COLUMN ngung_luc TEXT;
