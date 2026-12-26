// Cuộc hẹn đã qua giờ (họp, gặp, dự, khám, sự kiện lấy từ Lịch) thì không còn gì để làm: bản tin và trợ lý không đưa lại (PM dặn 26/12/2026).
// Luật nhận cuộc hẹn chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn. Đo ngày 26/12/2026 trên 545 tên việc
// đã có: nhận 66 việc có giờ và 10 việc không giờ, đều là cuộc hẹn; không nhận nhầm việc phải làm nào.

import { congNgay, khungGio, ngayCoThat, sangUTC } from './tien-ich.js';

const CHU = '[\\p{L}\\p{N}_]'; // \w của JavaScript không nhận chữ có dấu
const dau = (mau) => new RegExp(`^(?:${mau})(?!${CHU})`, 'u');
const tu = (mau) => new RegExp(`(?<!${CHU})(?:${mau})(?!${CHU})`, 'u');

// Nhóm họp: phần sau không có động từ việc thì là cuộc hẹn.
const HOP = dau('tham dự|dự (?:họp|buổi|lễ|hội|liên hoan|tiệc|lớp|khai|sinh nhật|tọa đàm|toạ đàm|workshop)|họp|cuộc họp|lịch họp'
  + '|tham gia (?:cuộc họp|họp|buổi|lớp|hội nghị|hội thảo|tọa đàm|toạ đàm|workshop|lễ|phỏng vấn)|invitation');
// Nhóm gặp: cả tên không có động từ việc mới là cuộc hẹn, vì "gặp", "đi", "lên" hay đứng đầu một việc phải làm.
const GAP = dau('hẹn gặp|gặp|có mặt|ăn (?:sáng|trưa|tối|cơm|cưới|tiệc)|tập (?:với|cùng|lúc|gym|luyện|yoga|bơi)|đón'
  + '|tiếp (?:đoàn|khách|đối tác|anh|chị|thầy|cô)|lịch (?:hẹn|gặp|làm việc|khám)|đi (?:dự|họp|gặp|ăn|khám|tiêm|thăm|đón|công tác|tập|học)'
  + `|(?:qua|đến|lên) (?!lịch|dự |kế hoạch|danh sách|phương án|nội dung|báo|kịch|khung|bảng|đề|ý|chương|mẫu|đơn|bài|thư).*(?<!${CHU})(?:họp|gặp|dự|ăn|chúc mừng|thăm|khám)`);
const DONG_TU_VIEC = tu('nộp|lấy|ký|gửi|trả|nhận|rút|mua|xin|photo|in|công chứng|chuẩn bị|soạn|lập|chốt|đăng ký|hoàn thành|hoàn thiện|thanh toán|bảo dưỡng|sửa'
  + '|(?<!trao )(?<!chuyển )đổi|duyệt|kiểm tra|rà soát|rà|tổng hợp|cập nhật|xác nhận|phản hồi|báo(?! cáo)|nhắn|gọi|hỏi|nhờ|đặt|đưa|chuyển(?! đổi)|tìm|bổ sung|điền|đăng'
  + '|theo dõi|xong|rồi|đóng|giao(?! ban| lưu)|lùi|dời|huỷ|hủy|mang|nhắc|(?<!lời )mời|thông báo');
const DONG_TU_THEM = tu('viết|làm|xem'); // chỉ xét với nhóm gặp
const HAN_CHOT = tu('trước|(?<!ngắn )(?<!dài )(?<!trung )hạn|muộn nhất|chậm nhất|deadline|đến kỳ|chưa');

export function laCuocHen(tieuDe) {
  const s = String(tieuDe || '').normalize('NFC').trim().toLowerCase().replace(/^(?:\[[^\]]*\]\s*)+/, '');
  if (!s || HAN_CHOT.test(s)) return false;
  const hop = HOP.exec(s);
  if (hop) return !DONG_TU_VIEC.test(s.slice(hop[0].length));
  const gap = GAP.exec(s);
  return Boolean(gap) && !DONG_TU_VIEC.test(s) && !DONG_TU_THEM.test(s.slice(gap[0].length));
}

// Tin gốc ghi "trước 17h" mà giờ hẹn là 17:00 (hoặc 5:00) thì đó là hạn chót, không phải giờ diễn ra.
export function gioLaHanChot(tinGoc, gioHen) {
  if (!tinGoc || !gioHen) return false;
  const gio = Number(String(gioHen).slice(0, 2));
  const chu = String(tinGoc).normalize('NFC').toLowerCase();
  return [...chu.matchAll(new RegExp(`(?<!${CHU})trước\\s+(?:lúc\\s+|khoảng\\s+)?(\\d{1,2})\\s*(?:h|g|:|giờ)`, 'gu'))].some((m) => Number(m[1]) % 12 === gio % 12);
}

const LA_LICH = new Set(['lich', 'lich_tlu']);
const GIO_MS = 3600000;

// Lúc cuộc hẹn kết thúc (ms): giờ hẹn cộng 30 phút, hoặc hết buổi, như khung giờ đẩy sang Lịch. Cả ngày thì hết ngày. Không rõ giờ: null.
function hetLuc(v) {
  if (!ngayCoThat(v.han_ngay)) return null;
  const k = khungGio(v);
  if (k) return sangUTC(k.sang_ngay_sau ? congNgay(v.han_ngay, 1) : v.han_ngay, k.ket_thuc).getTime();
  return v.buoi === 'ca_ngay' || LA_LICH.has(v.nguon) ? sangUTC(congNgay(v.han_ngay, 1), '00:00').getTime() : null;
}

// v cần các cột của COT_HEN. choGio: chờ thêm mấy giờ sau khi kết thúc.
export function henDaQua(v, bayGio, choGio = 0) {
  const het = hetLuc(v);
  if (het === null || Date.parse(bayGio) <= het + choGio * GIO_MS) return false;
  if (v.viec_cha_id) return false; // việc con tách từ cuộc họp là việc phải làm
  if (v.giao_cho && v.hoi_lai_ngay && (v.hoi_lai_nhac || '') <= v.hoi_lai_ngay) return false; // còn hẹn hỏi lại, như CON_HEN_HOI ở viec-giao.js
  if (v.tao_luc && Date.parse(v.tao_luc) > het + 3 * GIO_MS) return false; // tạo sau giờ hẹn đã lâu: nhiều khả năng máy đọc nhầm ngày
  if (v.mo_lai_luc && Date.parse(v.mo_lai_luc) >= sangUTC(v.han_ngay, v.gio_hen || '00:00').getTime()) return false; // như MO_LAI_SAU_HEN
  return LA_LICH.has(v.nguon) || (laCuocHen(v.tieu_de) && !gioLaHanChot(v.tin_goc, v.gio_hen));
}

// Điều kiện SQL trên bảng viec: người dùng đã mở lại việc từ giờ hẹn trở đi (không ghi giờ thì từ đầu ngày hẹn). Còn việc phải làm nên máy
// không tự đóng nữa. gio_hen là giờ Việt Nam, luc là giờ UTC.
export const MO_LAI_SAU_HEN = `EXISTS (SELECT 1 FROM viec_su_kien e WHERE e.to_chuc_id = viec.to_chuc_id AND e.viec_id = viec.id AND e.loai = 'mo_lai'
  AND e.luc >= strftime('%Y-%m-%dT%H:%M:%fZ', viec.han_ngay || 'T' || COALESCE(viec.gio_hen, '00:00') || ':00', '-7 hours'))`;

// Cột và bảng cho henDaQua. Tin gốc chỉ cần khi việc có giờ, cắt ngắn để không kéo cả thư dài.
export const COT_HEN = `v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.buoi, v.nguon, v.viec_cha_id, v.giao_cho, v.hoi_lai_ngay, v.hoi_lai_nhac, v.tao_luc,
  CASE WHEN v.gio_hen IS NOT NULL THEN substr(t.noi_dung, 1, 4000) END AS tin_goc, ml.luc AS mo_lai_luc`;
// Lần mở lại gom một lượt cho mọi việc: viec_su_kien không có chỉ mục theo việc, hỏi riêng từng việc là đọc cả bảng mỗi lần.
export const TU_VIEC = `viec v LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = v.to_chuc_id
  LEFT JOIN (SELECT to_chuc_id AS tc, viec_id, MAX(luc) AS luc FROM viec_su_kien WHERE loai = 'mo_lai' GROUP BY to_chuc_id, viec_id) ml ON ml.tc = v.to_chuc_id AND ml.viec_id = v.id`;

// Thứ tự đọc: việc hôm nay, việc trễ (có sao trước, rồi mới trễ trước), việc sắp tới, việc chưa có hạn. Danh sách có giới hạn dòng thì xếp trước rồi mới cắt.
export function xepDeDoc(viec, homNay) {
  const nhom = (v) => (!v.han_ngay ? 3 : v.han_ngay === homNay ? 0 : v.han_ngay < homNay ? 1 : 2);
  return [...viec].sort((a, b) => nhom(a) - nhom(b) || (nhom(a) === 1
    ? Number(Boolean(b.sao)) - Number(Boolean(a.sao)) || b.han_ngay.localeCompare(a.han_ngay)
    : (a.han_ngay || '').localeCompare(b.han_ngay || '') || (a.gio_hen || '99').localeCompare(b.gio_hen || '99')));
}
