// Cuộc hẹn đã qua giờ (họp, gặp, dự, khám, sự kiện lấy từ Lịch) thì không còn gì để làm: bản tin và trợ lý không đưa lại (PM dặn 26/12/2026).
// Luật nhận cuộc hẹn chặt có chủ đích: giấu nhầm một việc phải làm hại hơn bỏ sót một cuộc hẹn. Đo ngày 26/12/2026 trên 545 tên việc
// đã có: nhận 69 việc có giờ và 11 việc không giờ, đều là cuộc hẹn; không nhận nhầm việc phải làm nào.

import { KHONG_PHAI_SUA_DU_LIEU } from './nhat-ky-hanh-dong.js';
import { congNgay, khungGio, ngayCoThat, ngayVN, sangUTC } from './tien-ich.js';

const CHU = '[\\p{L}\\p{N}_]'; // \w của JavaScript không nhận chữ có dấu
const dau = (mau) => new RegExp(`^(?:${mau})(?!${CHU})`, 'u');
const tu = (mau) => new RegExp(`(?<!${CHU})(?:${mau})(?!${CHU})`, 'u');

// Nhóm họp: phần sau không có động từ việc thì là cuộc hẹn.
const HOP = dau('tham dự(?! thầu)|dự (?:họp|buổi|lễ|hội|liên hoan|tiệc|lớp|khai|sinh nhật|tọa đàm|toạ đàm|workshop)|họp|cuộc họp|lịch họp'
  + '|tham gia (?:cuộc họp|họp|buổi|lớp|hội nghị|hội thảo|tọa đàm|toạ đàm|workshop|lễ|phỏng vấn)|invitation(?=\\s*:)');
// Nhóm gặp: cả tên không có động từ việc mới là cuộc hẹn, vì "gặp", "đi", "lên" hay đứng đầu một việc phải làm.
const DU = `dự(?! (?:án|toán|thảo|thầu|kiến|trù|phòng|báo|chi)(?!${CHU}))`; // dự họp, dự lễ; không phải dự án, dự toán
const GAP = dau('hẹn gặp|gặp(?! (?:lỗi|sự cố|vấn đề|trục trặc|khó khăn|vướng mắc))|có mặt(?! bằng)|ăn (?:sáng|trưa|tối|cơm|cưới|tiệc)|tập (?:với|cùng|lúc|gym|luyện|yoga|bơi)|đón'
  + '|tiếp (?:đoàn|khách|đối tác|anh|chị|thầy|cô)|lịch (?:hẹn|gặp|làm việc|khám)|đi (?:dự|họp|gặp|ăn|khám|tiêm|thăm|đón|công tác|tập|học|xe (?:cơ quan|trường))|(?:qua|đến|lên)(?=.* lúc \\d)'
  + `|(?:qua|đến|lên) (?!lịch|dự |kế hoạch|danh sách|phương án|nội dung|báo|kịch|khung|bảng|đề|ý|chương|mẫu|đơn|bài|thư).*(?<!${CHU})(?:(?<!(?:phòng|tài liệu|biên bản) )họp|gặp|${DU}|ăn|chúc mừng|thăm|khám)`);
// "Lên" hay đứng đầu việc soạn thảo (lên kinh phí, lên hồ sơ): theo sau phải là nơi chốn, động từ hẹn hoặc tên riêng mới là đi tới đó.
const LEN_NOI = dau('lên (?:họp|gặp|ăn|thăm|khám|bộ(?! (?:hồ sơ|tài liệu|slide|câu hỏi|mẫu|ảnh|quy))|vụ|cục|sở|ubnd|ủy ban|uỷ ban|quận|phường|tỉnh|trường|khoa|phòng|ban|viện|trung tâm|công ty'
  + '|tầng|lầu|nhà|chỗ|quán|khách sạn|cơ quan|văn phòng|hội trường|hà nội|hòa lạc|hoà lạc)');
const LEN_TEN_RIENG = /^Lên \p{Lu}\p{Ll}/u;
// Tên mở đầu bằng chính sự kiện. Chỉ nhận khi cả tên không có động từ việc và không có phần tách bằng dấu câu, vì phần đó hay là sản phẩm phải làm ("Hội thảo: bản nháp").
const SU_KIEN = dau('giao ban|hội nghị|hội thảo|tọa đàm|toạ đàm|seminar|workshop|webinar|(?:zoom|meeting) (?:với|cùng)|phỏng vấn|coi thi|tập huấn|làm việc (?:với|cùng|tại)|(?:tham gia |tập trung )?đá bóng'
  + '|buổi (?:họp|gặp|làm việc|lễ|tập huấn|giao lưu|tọa đàm|toạ đàm)|lễ (?:khai|bế|ký|kí|trao|tốt nghiệp|kỷ niệm|kỉ niệm|công bố|ra mắt|cưới|khánh thành|khởi công|tổng kết|sơ kết)');

const DONG_TU_VIEC = tu('nộp|lấy|k[ýí](?! kết)|gửi|trả|nhận|rút|mua|xin|photo|in|công chứng|chuẩn bị|soạn|lập|chốt|đăng ký|hoàn thành|hoàn thiện|thanh toán|bảo dưỡng|sửa'
  + '|(?<!trao )(?<!chuyển )đổi(?! mới)|duyệt|kiểm tra|rà soát|rà|tổng hợp|cập nhật|xác nhận|phản hồi|(?<!bài )báo(?! cáo)|nhắn|gọi|hỏi|nhờ|đặt|đưa|chuyển(?! đổi)|tìm|bổ sung|điền|đăng'
  + '|theo dõi|xong|rồi|đóng|giao(?! ban| lưu)|lùi|dời|huỷ|hủy|mang|nhắc|(?<!lời )mời|thông báo');
// Chỉ xét với nhóm gặp, vì tên cuộc họp hay có các chữ này ("Họp bố trí nhân sự"). Chừa "làm việc", người tên Thu, "Đào tạo", "vận tải".
const DONG_TU_THEM = tu('viết|ghi|làm(?! việc)|xem|quyết toán|(?:hoàn|tạm) ứng|thanh l[ýí]|đối chiếu|đối soát|mượn|thuê|cài|lắp|tắt|dọn|xử l[ýí]|khắc phục|giải quyết|scan|chọn|bố trí|sắp xếp|chỉnh|so sánh|góp ý'
  + '|cung cấp|liên hệ|tóm tắt|book|chụp ảnh|thu (?:tiền|học phí|phí|nợ|lại|hồi)|trình (?:hồ sơ|văn bản|k[ýí]|duyệt)|mở (?:tài khoản|lớp|thẻ|khóa|khoá)|kiểm (?:kê|đếm)|(?<!vận )tải|(?<!đào )(?<!sáng )tạo');
// Ngay sau dấu câu là động từ việc ("Họp BGH: làm slide") thì là việc. "Họp viết hướng dẫn" vẫn là cuộc hẹn.
const VIEC_SAU_DAU = new RegExp('(?:[:,;]\\s*(?:viết|ghi|làm(?! việc)|xem(?! xét)|đọc|(?:hoàn|tạm) ứng|tạo|tải|scan|thu (?:tiền|học phí|phí|quỹ)|bố trí|sắp xếp|dựng|tính|xử l[ýí]|dọn|thuê|book|chọn|quay|up|liên hệ|góp ý|tóm tắt'
  + `|cài|chỉnh|dịch|cung cấp|so sánh|thiết kế|phân (?:ca|công)|nhập|thay|thêm|đánh giá|tra cứu|review|trình(?! (?:bày|diễn|độ)))|(?<!${CHU})và (?:viết|ghi|làm(?! việc)))(?!${CHU})`, 'u');
const NHAN_VIEC = tu('chuẩn bị|soạn|nộp|gửi|làm|viết|in|đăng ký'); // chữ trong ngoặc vuông đầu tên: "[Chuẩn bị] Họp BGH"
const MOC_HAN = 'trước|trc|truoc|(?<!ngắn )(?<!dài )(?<!trung )hạn(?: chót| cuối)?|muộn nhất|chậm nhất|không quá|deadline'; // chữ báo đây là hạn chót
const HAN_CHOT = tu(`${MOC_HAN}|đến kỳ|chưa`);

export function laCuocHen(tieuDe) {
  const [, nhan, ten] = /^((?:\[[^\]]*\]\s*)*)([^]*)$/.exec(String(tieuDe || '').normalize('NFC').trim());
  const s = ten.toLowerCase();
  if (!s || HAN_CHOT.test(`${nhan}${ten}`.toLowerCase()) || NHAN_VIEC.test(nhan.toLowerCase()) || VIEC_SAU_DAU.test(s)) return false;
  if (s.startsWith('lên ') && !LEN_NOI.test(s) && !LEN_TEN_RIENG.test(ten)) return false;
  const hop = HOP.exec(s);
  if (hop) return !DONG_TU_VIEC.test(s.slice(hop[0].length));
  if (SU_KIEN.test(s)) return !/[,;:]| - /.test(s) && !DONG_TU_VIEC.test(s) && !DONG_TU_THEM.test(s);
  const gap = GAP.exec(s);
  // Nhánh "qua, đến, lên" khớp tới tận từ khóa cuối, nên phải xét cả đoạn giữa ("Lên cơ quan làm slide họp").
  return Boolean(gap) && !DONG_TU_VIEC.test(s) && !DONG_TU_THEM.test(/^(?:qua|đến|lên) /.test(s) ? s : s.slice(gap[0].length));
}

// Tin gốc ghi "trước 17h" (hay "chậm nhất 17h", "hạn: 5h chiều") mà giờ hẹn là 17:00 thì đó là hạn chót, không phải giờ diễn ra. Việc chỉ ghi buổi thì xét "trước chiều nay".
const SAU_MOC = `(?<!${CHU})(?:${MOC_HAN})(?:\\s*:\\s*|\\s+)(?:(?:là|vào|lúc|khoảng|tầm|buổi|cuối)\\s+)*`;
const GIO_VIET = '(\\d{1,2})\\s*(?:(?:h|g|giờ)(?!\\p{L})|:\\d|\\.(?:00|15|30|45)(?![.\\d]))';
const HAN_THEO_GIO = new RegExp(`(?<!(?:có mặt|tập trung) )${SAU_MOC}${GIO_VIET}`, 'gu'); // "có mặt trước 8h" là dặn đến sớm
const GIO_TRONG_TIN = new RegExp(`(?<![\\d.,:/])${GIO_VIET}`, 'gu');
const HAN_THEO_BUOI = { sang: new RegExp(`${SAU_MOC}(?:sáng|trưa)(?!${CHU})`, 'u'), chieu: new RegExp(`${SAU_MOC}(?:chiều|tối)(?!${CHU})`, 'u') };
const chuTin = (tinGoc) => String(tinGoc || '').normalize('NFC').toLowerCase();

export function gioLaHanChot(tinGoc, gioHen) {
  if (!tinGoc || !gioHen) return false;
  const gio = Number(String(gioHen).slice(0, 2));
  const dem = (mau) => [...chuTin(tinGoc).matchAll(mau)].filter(([, so]) => Number(so) === gio || (Number(so) <= 12 && Number(so) % 12 === gio % 12)).length;
  const han = dem(HAN_THEO_GIO);
  // Tin còn nhắc giờ đó mà không kèm chữ "trước" ("họp lúc 14h, gửi tài liệu trước 14h") thì đó là giờ diễn ra.
  return han > 0 && dem(GIO_TRONG_TIN) <= han;
}
const laHanChot = (v) => (v.gio_hen ? gioLaHanChot(v.tin_goc, v.gio_hen) : Boolean(HAN_THEO_BUOI[v.buoi]?.test(chuTin(v.tin_goc))));

const LA_LICH = new Set(['lich', 'lich_tlu']);
const AI_LO = new Set(['claude_tu_lam', 'claude_chuan_bi']); // AI đã xếp là việc soạn thảo: không phải cuộc hẹn, dù tên trông giống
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
  // Người dùng mở lại, hoặc tự kéo sang ngày này, từ giờ hẹn trở đi: còn việc phải làm (như MO_LAI_SAU_HEN).
  if (v.mo_lai_luc && Date.parse(v.mo_lai_luc) >= sangUTC(v.han_ngay, khungGio(v)?.bat_dau || '00:00').getTime()) return false;
  return LA_LICH.has(v.nguon) || (!AI_LO.has(v.nhom) && laCuocHen(v.tieu_de) && !laHanChot(v));
}

// Điều kiện SQL trên bảng viec: người dùng đã mở lại việc từ giờ hẹn trở đi (không ghi giờ thì từ đầu ngày hẹn). Còn việc phải làm nên máy
// không tự đóng nữa. gio_hen là giờ Việt Nam, luc là giờ UTC.
export const MO_LAI_SAU_HEN = `EXISTS (SELECT 1 FROM viec_su_kien e WHERE e.to_chuc_id = viec.to_chuc_id AND e.viec_id = viec.id AND e.loai = 'mo_lai'
  AND e.luc >= strftime('%Y-%m-%dT%H:%M:%fZ', viec.han_ngay || 'T' || COALESCE(viec.gio_hen, '00:00') || ':00', '-7 hours'))`;

// Cột và bảng cho henDaQua. Tin gốc chỉ cần khi việc có giờ hoặc buổi, cắt ngắn để không kéo cả thư dài.
export const COT_HEN = `v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.buoi, v.nguon, v.nhom, v.viec_cha_id, v.giao_cho, v.hoi_lai_ngay, v.hoi_lai_nhac, v.tao_luc,
  CASE WHEN v.gio_hen IS NOT NULL OR v.buoi IN ('sang', 'chieu') THEN substr(t.noi_dung, 1, 4000) END AS tin_goc, ml.luc AS mo_lai_luc`;
// Lần người dùng mở lại hoặc đổi hạn gom một lượt cho mọi việc: viec_su_kien không có chỉ mục theo việc, hỏi riêng từng việc là đọc cả bảng mỗi lần.
export const TU_VIEC = `viec v LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = v.to_chuc_id
  LEFT JOIN (SELECT e.to_chuc_id AS tc, e.viec_id, MAX(e.luc) AS luc FROM viec_su_kien e WHERE e.loai = 'mo_lai' OR (e.loai = 'sua_han' AND ${KHONG_PHAI_SUA_DU_LIEU})
    GROUP BY e.to_chuc_id, e.viec_id) ml ON ml.tc = v.to_chuc_id AND ml.viec_id = v.id`;

// Thứ tự đọc: việc hôm nay, việc trễ (có sao trước, rồi mới trễ trước), việc sắp tới, việc chưa có hạn. Danh sách có giới hạn dòng thì xếp trước rồi mới cắt.
export function xepDeDoc(viec, homNay) {
  const nhom = (v) => (!v.han_ngay ? 3 : v.han_ngay === homNay ? 0 : v.han_ngay < homNay ? 1 : 2);
  return [...viec].sort((a, b) => nhom(a) - nhom(b) || (nhom(a) === 1
    ? Number(Boolean(b.sao)) - Number(Boolean(a.sao)) || b.han_ngay.localeCompare(a.han_ngay)
    : (a.han_ngay || '').localeCompare(b.han_ngay || '') || (a.gio_hen || '99').localeCompare(b.gio_hen || '99')));
}
// Việc đang mở của một tổ chức theo thứ tự đọc, đã bỏ cuộc hẹn đã qua giờ. them: cột cần thêm, ví dụ "v.uu_tien".
export async function docViecMo(env, tc, bayGio, them = '') {
  const { results } = await env.CSDL.prepare(`SELECT ${COT_HEN}, v.sao${them && `, ${them}`} FROM ${TU_VIEC} WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo'`).bind(tc).all();
  return xepDeDoc(results.filter((v) => !henDaQua(v, bayGio)), ngayVN(bayGio));
}
// Cùng thứ tự đó cho câu SQL có LIMIT. ngay: tham số ngày hôm nay ("?2"), v: tên bảng kèm dấu chấm nếu có.
export const thuTuDoc = (ngay, v = '') => `CASE WHEN ${v}han_ngay = ${ngay} THEN 0 WHEN ${v}han_ngay < ${ngay} THEN 1 WHEN ${v}han_ngay IS NULL THEN 3 ELSE 2 END,
  CASE WHEN ${v}han_ngay < ${ngay} THEN ${v}sao END DESC, CASE WHEN ${v}han_ngay < ${ngay} THEN ${v}han_ngay END DESC, ${v}han_ngay, ${v}gio_hen IS NULL, ${v}gio_hen, ${v}id DESC`;
