// Việc: thêm việc (có chống trùng), tách việc từ tin bằng AI.

import { NHOM_THEO_SO, tachViec, tramCodex } from './ai.js';
import { chonBaiHoc } from './chon-bai-hoc.js';
import { ghiChuKeHoach } from './ai.js';
import { docHoSo, ghiNhoChoAi, luuGhiNho, nhayCam } from './ghi-nho.js';
import { laHetHanMucNgay } from './han-muc-ai.js';
import { ghiCaiDat, ghiTinHieu } from './hop-tin.js';
import { docLuong } from './luong.js';
import { KHONG_PHAI_SUA_DU_LIEU } from './nhat-ky-hanh-dong.js';
import { baoSuKien, dangViecMoi, docTichHop } from './tich-hop.js';
import { cacGio } from './gio-viet.js';
import { boSungHan, canNgay, chuMoi, coNoiLuc, laNgayTrongTin, ngayChoGio, nhacGio, noiDoiLich, TACH_Y } from './ngay-viet.js';
import { cat, chuanHoa, doGiong, khungGio, lucVN, ngayVN } from './tien-ich.js';
import { chonDuAn, docDuAn, ghiSuKien } from './du-an.js';
import { moTaViec, taoThongBao } from './thong-bao.js';
import { HET_HAN_NGAY, TOI_DA_DANG_CHO, TOI_DA_MOI_LUOT as TOI_DA_HOI, taoCauHoi, taoCauHoiThem } from './hoi-y-kien.js';
import { cauXacNhan, chiLichSu, chuaChac, DANG_GOP, dongViecMay, ghiMayGop, ghiMayNguoiKhac, ghiMayXepDuAn, GOI_Y_DONG, hopTenViec, MAY_DA_DONG, NGAY_NGUOI_KHAC, nguoiNhanKhac } from './may-tu-lam.js';
import { tenHien } from './nguoi.js';
import { cungNguoiLam, xetNguoiKhac } from './viec-nguoi-khac.js';
import { boGhiHanChot, COT_HEN, coTheLaHen, docViecMo, dongCoNhan, GHI_HAN_CHOT, ghiHanChot, henDaQua, laCuocHen, laHanChot, laHen, TU_VIEC } from './viec-qua-gio.js';

// Tiêu đề giống từ 80% với một việc đang mở trong 60 ngày (hoặc vừa xong 3 ngày) thì coi là trùng.
export const NGUONG_TRUNG = 0.8;

// Khóa cuộc trò chuyện của một tin: Zalo theo mã hội thoại (tin cũ theo nhóm hoặc tên chat, giống Hộp tin),
// thư và nguồn khác theo người gửi. Mỗi lượt AI chỉ đọc tin của một cuộc trò chuyện để không lẫn "anh" của người này với người kia.
export const KHOA_HOI_THOAI = `CASE WHEN nguon = 'zalo' THEN COALESCE(NULLIF(ma_hoi_thoai, ''),
    CASE WHEN COALESCE(nhom, '') <> '' THEN 'nhom~' || nhom ELSE 'ca-nhan~' || COALESCE(NULLIF(tieu_de, ''), NULLIF(nguoi_gui, ''), '') END)
  ELSE nguon || '~' || COALESCE(NULLIF(nguoi_gui, ''), CAST(id AS TEXT)) END`;

// Vài tin đã xử lý của cùng cuộc trò chuyện (gồm cả tin mình gửi), trong 3 ngày, để AI hiểu câu trả lời ngắn như "ok", "đồng ý".
// dong: dòng đưa cho AI. noi_dung: chữ người gửi viết, để biết cuộc trò chuyện có nêu ngày hay không.
export async function tinTruocChoLo(env, toChucId, tin, khoa) {
  const ids = tin.map((t) => t.id).filter(Boolean);
  if (!ids.length || !khoa) return [];
  const { results } = await env.CSDL.prepare(
    `SELECT nguon, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem FROM tin_nhan
     WHERE to_chuc_id = ?1 AND da_tach IN (1, 3) AND an = 0 AND id < ?2 AND tao_luc >= ?3 AND (${KHOA_HOI_THOAI}) = ?4 AND NOT ${CUOC_GOI_DI} ORDER BY id DESC LIMIT 8`,
  ).bind(toChucId, Math.min(...ids), new Date(Date.now() - 3 * 86400000).toISOString(), khoa).all();
  return results.reverse().map((t) => ({ nguoi_gui: t.nguoi_gui, noi_dung: chuMoi(t), thoi_diem: t.thoi_diem, dong: `[${lucVN(t.thoi_diem)}${t.nhom ? ` nhóm "${t.nhom}"` : ''} từ ${t.nguoi_gui || 'không rõ'}] ${t.tieu_de ? `${t.tieu_de}: ` : ''}${String(t.noi_dung || '').replace(/\s+/g, ' ').slice(0, 300)}` }));
}

// Dự án người dùng đã xếp cho cuộc trò chuyện này, xét việc trong 90 ngày. Tính các lần tự xếp sau lần gỡ gần nhất của cuộc, phải cùng một dự án.
// - Gỡ là người dùng gỡ một việc khỏi dự án, hoặc hoàn tác lần máy xếp theo chính trí nhớ này. Hoàn tác lần máy xếp theo tên, theo nhóm hay AI đoán thì không.
// - Kéo nhầm rồi bấm Hoàn tác trên web là hai lần sửa liền nhau, lần sau trả đúng dự án cũ: cuộc nhớ như trước khi kéo.
// - Lấy dự án hiện tại của việc; dự án đã ngừng, đã xóa thì bỏ qua. Việc xếp tay nào cũng đã được dọn dữ liệu sang chỗ khác thì mọi việc có dự án phải cùng
//   một dự án. Chỉ có lần dọn dữ liệu thì mọi việc của cuộc, kể cả việc đã đóng hay chưa có dự án, phải cùng một dự án.
export async function duAnCuaCuoc(env, toChucId, khoa) {
  if (!khoa) return null;
  // Lịch sử việc chỉ ghi tên dự án mới. ban_dau: dự án của việc trước lần người dùng sửa đầu tiên. go_may: lúc hoàn tác lần máy xếp không theo trí nhớ này
  // (khóa 'may:xep_du_an:<mã việc>:...', dấu ';' đứng ngay sau ':' nên so khoảng để dùng được chỉ mục).
  const { results } = await env.CSDL.prepare(
    `SELECT v.id, v.du_an_id, d.ngung_luc, e.noi_dung, e.luc, ${KHONG_PHAI_SUA_DU_LIEU} AS tu_xep,
       (SELECT g.ten FROM nhat_ky_hanh_dong h LEFT JOIN du_an g ON g.id = h.truoc AND g.to_chuc_id = h.to_chuc_id
        WHERE h.to_chuc_id = v.to_chuc_id AND h.viec_id = v.id AND h.loai = 'web_doi_du_an' ORDER BY h.id LIMIT 1) AS ban_dau,
       (SELECT m.xu_ly_luc FROM de_xuat_tro_ly m WHERE m.to_chuc_id = v.to_chuc_id AND m.khoa > 'may:xep_du_an:' || v.id || ':'
        AND m.khoa < 'may:xep_du_an:' || v.id || ';' AND m.trang_thai = 'bo' AND json_extract(m.du_lieu, '$.cach') <> 'cuoc') AS go_may
     FROM viec v JOIN (SELECT id, ${KHOA_HOI_THOAI} AS khoa FROM tin_nhan WHERE to_chuc_id = ?1) t ON t.id = v.tin_nhan_id
     LEFT JOIN du_an d ON d.id = v.du_an_id AND d.to_chuc_id = v.to_chuc_id
     LEFT JOIN viec_su_kien e ON e.viec_id = v.id AND e.to_chuc_id = v.to_chuc_id AND e.loai = 'doi_du_an'
     WHERE v.to_chuc_id = ?1 AND v.tao_luc >= ?2 AND t.khoa = ?3 ORDER BY e.id`,
  ).bind(toChucId, new Date(Date.now() - 90 * 86400000).toISOString(), khoa).all();
  const cacViec = new Map();
  let nho = new Map(); // mã việc người dùng đã xếp -> true, hay false khi sau đó được dọn dữ liệu
  let coDon = false;
  let vuaSua = null; // lần người dùng sửa ngay trước đó và trí nhớ trước lần ấy
  for (const r of results) {
    if (!cacViec.has(r.id)) cacViec.set(r.id, { ...r, ten: r.ban_dau || '' });
    if (!r.luc) continue; // việc chưa đổi dự án lần nào
    const v = cacViec.get(r.id);
    const cu = v.ten;
    v.ten = r.noi_dung.startsWith('Gỡ khỏi') ? '' : r.noi_dung.replace('Chuyển vào dự án ', '').split(' | lý do: ')[0];
    if (!r.tu_xep) {
      coDon = true;
      vuaSua = null;
      if (nho.has(v.id)) nho = new Map([...nho, [v.id, false]]);
    } else if (!v.ten && v.go_may && r.luc >= v.go_may) {
      v.go_may = null;
    } else if (vuaSua?.v === v && vuaSua.cu === v.ten && Date.parse(r.luc) - Date.parse(vuaSua.luc) < 60000) {
      nho = vuaSua.nho;
      vuaSua = null;
    } else {
      vuaSua = { v, cu, luc: r.luc, nho };
      nho = v.ten ? new Map([...nho, [v.id, true]]) : new Map();
    }
  }
  const tatCa = [...cacViec.values()];
  const dungDuoc = tatCa.filter((v) => v.du_an_id && !v.ngung_luc);
  const tay = dungDuoc.filter((v) => nho.has(v.id));
  const xet = tay.some((v) => nho.get(v.id)) ? tay : tay.length ? dungDuoc : coDon ? tatCa : [];
  const ds = new Set(xet.map((v) => v.du_an_id));
  return ds.size === 1 ? [...ds][0] : null;
}

// Việc đủ rõ để làm: tên có từ 3 chữ, hoặc 2 chữ kèm hạn hoặc ghi chú. Tên một chữ hay mơ hồ ("Hơi", "Vote") không phải việc.
export function laViecRo(v) {
  const chu = String(v?.tieu_de || '').trim().split(/\s+/).filter(Boolean).length;
  const ghiChu = String(v?.ghi_chu || '').trim().length;
  return chu >= 3 || (chu === 2 && Boolean(v?.han_ngay || ghiChu >= 20));
}

// Tin sinh ra việc. AI hay bỏ trống tin_so khi lô có nhiều tin, làm việc mất liên kết với tin gốc và bị gắn nhãn "Tự thêm".
// Thứ tự: tin_so hợp lệ, lô chỉ có một tin, rồi tin trùng nhiều từ nhất với tên việc (có từ 80% từ của tên việc, nhiều tin cùng đủ thì lấy tin ngắn nhất).
export function timTinNguon(viec, tin) {
  const theoSo = viec?.tin_so && tin[viec.tin_so - 1];
  if (theoSo) return theoSo;
  if (tin.length === 1) return tin[0];
  return tinNhacViec(viec, tin, 0.8);
}

// Tin có từ một phần (phan) số từ của tên việc trở lên.
function tinNhacViec(viec, tin, phan) {
  const tu = (chu) => new Set(chuanHoa(chu).split(' ').filter((w) => w.length >= 2));
  const cua = tu(viec?.tieu_de);
  if (cua.size < 2) return null;
  let tot = null;
  let dai = Infinity;
  for (const t of tin) {
    const trongTin = tu(`${t.nhom || ''} ${t.tieu_de || ''} ${String(t.noi_dung || '').slice(0, 2000)}`);
    let chung = 0;
    for (const w of cua) if (trongTin.has(w)) chung++;
    // Phải có gần đủ từ của tên việc; nhiều tin cùng đủ thì lấy tin ngắn nhất (thư dài chứa mọi từ thông dụng).
    if (chung >= 2 && chung / cua.size >= phan && trongTin.size < dai) { tot = t; dai = trongTin.size; }
  }
  return tot;
}

// Cả lô cùng một nguồn (toàn Zalo hay toàn thư) thì việc không rõ tin gốc vẫn mang nhãn nguồn đó, không rơi về "Tự thêm".
function nguonChung(tin) {
  const ds = [...new Set(tin.map((t) => t.nguon).filter(Boolean))];
  return ds.length === 1 ? { nguon: ds[0] } : null;
}

// Việc đời thường vụn vặt (ăn uống, mua nước, quà, chuyện lớp): AI hay lỡ tạo dù đã dặn, nên chặn thêm bằng code.
// Việc có hạn thuộc dự án hoặc ưu tiên cao thì giữ lại, vì đó là việc người dùng chủ động đặt ra.
// Tên có dấu thì so đúng dấu: "xác nhận hóa đơn", "hồ sơ dự án sang phòng Pháp chế" không phải "nhận hoa", "ăn sáng".
const CHUYEN_VAT = 'ăn trưa|ăn tối|ăn sáng|đi ăn|bữa ăn|cơm trưa|uống nước|trà sữa|trà thạch|trà đào|cà phê|cafe|café|mua nước|mua trà|mua đồ ăn|bánh ngọt|hoa quả|nhận hoa|ra nhận|tặng quà|nước ngọt|trà đá|chai nước';
const [TU_VAN, TU_VAN_KD] = [CHUYEN_VAT, CHUYEN_VAT.split('|').map(chuanHoa).join('|')].map((ds) => new RegExp(`(?:^| )(?:${ds})(?: |$)`));
// Việc chung của nhóm (sự kiện, kinh phí, đầu mối, hưởng ứng) không phải chuyện vặt dù có trà sữa hoặc hoa trong tên.
const VIEC_CHUNG = /\b(su kien|kinh phi|ngan sach|du toan|dau moi|hung ung|le ky niem|le khai|khai truong|khanh thanh|hoi nghi|hoi thao|workshop|ban to chuc)\b/;
export function laViecVanVat(v) {
  const kd = chuanHoa(v?.tieu_de), ten = String(v?.tieu_de || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  if (!(ten === kd ? TU_VAN_KD : TU_VAN).test(ten)) return false;
  if (VIEC_CHUNG.test(`${kd} ${chuanHoa(v?.ghi_chu)}`)) return false;
  return v?.uu_tien !== 'cao' && !v?.du_an;
}

// Cùng một cuộc trò chuyện (cùng nhóm Zalo hoặc cùng người gửi) thì hạ ngưỡng: "Gửi báo giá cho chị Lan" và
// "Gửi chị Lan bản báo giá" (giống 0,77) là một việc; "Gửi hợp đồng cho chị Lan" (0,62) vẫn là việc khác.
export const NGUONG_TRUNG_CUNG_NGUON = 0.65;

// Hai tên giống gần hết nhưng khác số thứ tự ("ứng viên 1", "ứng viên 2"), khác kỳ ("giao ban tuần", "giao ban tháng") hoặc khác tên riêng ("chị Lan",
// "chị Loan") là hai việc. Số của ngày và giờ không tính, vì tin đổi lịch hay ghi ngày giờ mới vào tên. Trả 'so', 'ten' hoặc null.
const NGAY_GIO_TRONG_TEN = /\d{1,2}\s*(?:h(?!\p{L})|giờ(?!\p{L})|:(?=\d{2}))\s*(?:\d{2}(?!\d))?|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?(?!\d)|ngày\s+\d{1,2}(?:\s+tháng\s+\d{1,2})?|thứ\s+(?:[2-7]|hai|ba|tư|năm|sáu|bảy)(?!\p{L})|chủ nhật|(?<!\p{L})(?:t[2-7]|cn)(?![\p{L}\d])/giu;
// Số phòng ("phòng 501", "P301", "tầng 3") là nơi họp: một bên ghi phòng thì bỏ qua, hai bên ghi hai phòng khác nhau thì coi như khác tên riêng.
// "Lớp A301", "học phần M101" là mã lớp, mã môn, không phải phòng.
const PHONG_TRONG_TEN = /(?<![\p{L}\d])(?:(?:phòng|tầng|hội trường|giảng đường)\s+(?:số\s+)?[a-z]?\d{1,4}|(?<!(?:lớp|học phần|nhóm|môn|mã|khóa|khoá|đề|hồ sơ|số)\s+)[a-z]\.?\d{3})(?![\p{L}\d])/giu;
const maPhong = (ten) => (ten.match(PHONG_TRONG_TEN) || []).map((m) => chuanHoa(m).replace(/^(?:phong|tang|hoi truong|giang duong|so|p|\s)+/, ''));
export function khacRieng(a, b) {
  const [ta, tb] = [a, b].map((ten) => String(ten || '').normalize('NFC').replace(NGAY_GIO_TRONG_TEN, ' '));
  const [pa, pb] = [ta, tb].map(maPhong);
  const [x, y] = [ta, tb].map((ten) => ten.replace(PHONG_TRONG_TEN, ' ').match(/[\p{L}\p{N}]+/gu) || []);
  // Chữ có ở bên này mà bên kia không có, tính cả số lần ("lớp 3 nhóm 3" và "lớp 3 nhóm 4").
  const rieng = (p, q) => { const con = q.map(chuanHoa); return p.filter((w) => { const i = con.indexOf(chuanHoa(w)); if (i >= 0) con.splice(i, 1); return i < 0; }); };
  const [rx, ry] = [rieng(x, y), rieng(y, x)];
  if ([rx, ry].every((ds) => ds.some((w) => /\d|^(?:tuần|tháng|quý|năm)$/i.test(w)))) return 'so';
  // Chữ đầu câu luôn viết hoa, tên viết hoa cả câu thì không cho biết đâu là tên riêng.
  const coTen = (ds, ca) => ca.some((w) => /^\p{Ll}/u.test(w)) && ds.some((w) => w !== ca[0] && /^\p{Lu}/u.test(w));
  return (coTen(rx, x) && coTen(ry, y)) || (pa.length && pb.length && !pa.some((p) => pb.includes(p))) ? 'ten' : null;
}

// cacViec: [{ id, tieu_de, nguon_khoa? }]. cungNguon: khóa nguồn của tin đang xét (nhóm hoặc người gửi). Lấy việc giống nhất.
// luc: "ngày giờ" của tin; đúng ngày và giờ đó thì khác số hay tên riêng vẫn là một cuộc ("họp phòng 501" đổi sang phòng 302).
export function timTrung(tieuDe, cacViec, cungNguon = null, luc = null) {
  let tot = null;
  let diemTot = 0;
  for (const v of cacViec) {
    const diem = doGiong(v.tieu_de, tieuDe);
    const nguong = cungNguon && v.nguon_khoa === cungNguon ? NGUONG_TRUNG_CUNG_NGUON : NGUONG_TRUNG;
    if (diem < nguong || diem <= diemTot) continue;
    if (khacRieng(v.tieu_de, tieuDe) && luc !== `${v.han_ngay} ${v.gio_hen}`) continue;
    tot = v; diemTot = diem;
  }
  return tot;
}

// Cờ "có thể trùng" của việc v (câu SQL), rỗng khi người dùng đã chọn giữ cả hai.
export const CO_NGHI_TRUNG = `(SELECT CASE WHEN e.loai = 'nghi_trung' THEN e.noi_dung END FROM viec_su_kien e WHERE e.viec_id = v.id AND e.to_chuc_id = v.to_chuc_id AND e.loai IN ('nghi_trung', 'giu_ca_hai') ORDER BY e.id DESC LIMIT 1)`;

// Vùng nghi trùng: giống từ 0,55 nhưng chưa tới ngưỡng trùng, hoặc giống gần hết mà khác tên riêng, thì vẫn tạo việc, gắn sự kiện "nghi_trung" kèm việc
// cũ để người dùng xem và gộp.
// 0,55 là phỏng đoán, cần thử trên dữ liệu thật trước khi chỉnh.
export const NGUONG_NGHI_TRUNG = 0.55;

// Hai việc cùng có dự án mà khác dự án thì không phải một việc, dù tiêu đề giống. Thiếu dự án ở một bên thì vẫn so như cũ.
export function khacDuAn(a, b) {
  return Boolean(a && b && Number(a) !== Number(b));
}

// Trùng hệt: cùng tên, cùng ngày (hoặc cùng chưa có ngày), giờ và buổi không chọi nhau. AI hay xếp nhầm dự án nên khi đó khác dự án vẫn là một việc.
// Việc có sao, đã giao, việc con, sự kiện từ Lịch thì không tự gộp.
const khop = (a, b) => !a || !b || a === b;
export function trungHet(cu, moi) {
  return cu.trang_thai === 'mo' && chuanHoa(cu.tieu_de) === chuanHoa(moi.tieu_de) && (cu.han_ngay || null) === (moi.han_ngay || null)
    && khop(cu.gio_hen, moi.gio_hen) && khop(cu.buoi, moi.buoi) && !cu.sao && !cu.giao_cho && !cu.viec_cha_id && !['lich', 'lich_tlu'].includes(cu.nguon);
}

// Tin mới còn nói về đúng việc cũ này không. Gộp nhầm vào một việc không còn hiện ở danh sách nào là mất việc mới, nên:
// - Cuộc hẹn và việc phải làm quanh nó ("Họp giao ban", "Gửi biên bản họp giao ban") là hai việc; cuộc họp 9h với cuộc họp "chiều nay" là hai cuộc.
// - Cuộc hẹn đã qua giờ hoặc đã xong chỉ nhận tin nhắc lại đúng ngày giờ đó. Lần hẹn sau, hay tin không nói lúc nào, là việc mới. Tin cùng ngày mà không
//   nói giờ thì xem lúc gửi: gửi trước giờ hẹn là lời nhắc, gửi sau là cuộc khác ("trưa nay họp thêm một buổi").
// - Việc phải làm vừa xong: tin hẹn một lúc muộn hơn cả hạn cũ lẫn lúc bấm xong thì là lần khác (báo cáo tuần này xong, tin nhờ báo cáo tuần sau).
const buoiCua = (v) => (v.gio_hen ? (v.gio_hen < '12:00' ? 'sang' : 'chieu') : v.buoi);
function conNhanTin(cu, moi, { hanRo, bayGio, guiLuc }) {
  const henCu = laCuocHen(cu.tieu_de);
  if (laCuocHen(moi.tieu_de) ? !henCu && !laHen(cu) : henCu) return false;
  if (henCu && cu.gio_hen && !moi.gio_hen && !moi.doi_lich && ['sang', 'chieu'].includes(moi.buoi) && moi.buoi !== buoiCua(cu) && (moi.han_ngay || cu.han_ngay) === cu.han_ngay) return false;
  const luc = (v, trong = '') => `${v.han_ngay || ''} ${khungGio(v)?.bat_dau || trong}`; // giờ hẹn, hoặc giờ đầu buổi
  const noiLuc = Boolean(moi.han_ngay && (hanRo || moi.gio_hen || moi.buoi)); // không phải ngày AI tự đặt
  if (cu.trang_thai === 'xong' ? coTheLaHen(cu) : henDaQua(cu, bayGio)) {
    if (moi.han_ngay === cu.han_ngay && !moi.gio_hen && !moi.buoi && guiLuc && ngayVN(guiLuc) === cu.han_ngay && henDaQua(cu, guiLuc)) return false;
    return noiLuc && laCuocHen(moi.tieu_de) && luc(moi) <= luc(cu);
  }
  if (cu.trang_thai !== 'xong' || !noiLuc) return true;
  return luc(moi) <= luc(cu, '99') || Boolean(cu.xong_luc && luc(moi) <= lucVN(cu.xong_luc).replace(/^\D+/, ''));
}

// Việc đang mở giống nhất nằm trong vùng nghi trùng. Trả { ...viec, diem } hoặc null.
export function timNghiTrung(tieuDe, cacViec, cungNguon = null, duAnId = null) {
  let tot = null;
  let diemTot = 0;
  for (const v of cacViec) {
    if (v.trang_thai && v.trang_thai !== 'mo') continue;
    if (khacDuAn(duAnId, v.du_an_id)) continue;
    const diem = doGiong(v.tieu_de, tieuDe);
    const nguong = cungNguon && v.nguon_khoa === cungNguon ? NGUONG_TRUNG_CUNG_NGUON : NGUONG_TRUNG;
    if (diem < NGUONG_NGHI_TRUNG || diem <= diemTot) continue;
    const khac = khacRieng(v.tieu_de, tieuDe);
    if (khac === 'so' || (diem >= nguong && !khac)) continue;
    tot = v; diemTot = diem;
  }
  return tot ? { ...tot, diem: diemTot } : null;
}

// Việc v do máy đóng theo câu xác nhận, do phiên Claude làm xong hay đóng lúc dọn dữ liệu (?1: tổ chức). Tin tới sau đó hay là báo thiếu, xin gửi lại, nên
// không coi là trùng: bỏ đi là mất hẳn lời nhờ. Người dùng tự bấm xong thì tin sau là lời nhắc lại.
const KHONG_TU_BAM_XONG = `(${MAY_DA_DONG} OR ${dongCoNhan('v')})`;
// Việc đang mở trong 60 ngày và việc người dùng vừa bấm xong 3 ngày (results), kèm khóa nguồn của tin đang xét, để so trùng. lanTruoc: thêm việc xong trong
// 35 ngày, đủ cho cuộc họp hằng tháng, chỉ để nhận ra tin nói về lần sau của cuộc nào.
async function docUngVienTrung(env, toChucId, tinNhanId) {
  const { results: lanTruoc } = await env.CSDL.prepare(
    `SELECT ${COT_HEN}, v.trang_thai, v.du_an_id, v.sao, v.xong_luc, v.tin_nhan_id, ${KHONG_TU_BAM_XONG} AS khong_tu_bam, COALESCE(NULLIF(t.nhom, ''), NULLIF(t.tieu_de, ''), t.nguoi_gui) AS nguon_khoa
     FROM ${TU_VIEC}
     WHERE v.to_chuc_id = ?1 AND ((v.trang_thai = 'mo' AND v.tao_luc >= ?2) OR (v.trang_thai = 'xong' AND v.xong_luc >= ?3))`,
  ).bind(toChucId, new Date(Date.now() - 60 * 86400000).toISOString(), new Date(Date.now() - 35 * 86400000).toISOString()).all();
  const baNgay = new Date(Date.now() - 3 * 86400000).toISOString();
  const tinGoc = tinNhanId
    ? await env.CSDL.prepare(`SELECT COALESCE(NULLIF(nhom, ''), NULLIF(tieu_de, ''), nguoi_gui) AS k, thoi_diem, nguoi_gui FROM tin_nhan WHERE id = ?1 AND to_chuc_id = ?2`).bind(tinNhanId, toChucId).first()
    : { thoi_diem: new Date().toISOString() };
  return { results: lanTruoc.filter((v) => v.trang_thai === 'mo' || (v.xong_luc >= baNgay && !v.khong_tu_bam)), lanTruoc, cungNguon: tinGoc?.k || null, guiLuc: Date.parse(tinGoc?.thoi_diem) ? tinGoc.thoi_diem : null, nguoi: tinGoc?.nguoi_gui || null };
}

// Cho việc thêm tay: chỉ cảnh báo, không chặn. Trả danh sách tối đa 3 việc đang mở giống từ 0,55 (cùng dự án hoặc thiếu dự án).
export async function viecGiongKhiThemTay(env, toChucId, tieuDe, duAnId = null) {
  const { results } = await docUngVienTrung(env, toChucId, null);
  return results
    .filter((v) => v.trang_thai === 'mo' && !khacDuAn(duAnId, v.du_an_id))
    .map((v) => ({ id: v.id, tieu_de: v.tieu_de, diem: doGiong(v.tieu_de, tieuDe) }))
    .filter((v) => v.diem >= NGUONG_NGHI_TRUNG)
    .sort((a, b) => b.diem - a.diem)
    .slice(0, 3);
}

// "Họp khoa dời sang tối nay", "chuyển xuống chiều mai": lịch đổi mà tin không nói giờ mới. Tin có thể nói về nhiều việc ("mai họp khoa nhé, tài liệu em chuyển
// vào tối nay"), nên trong mệnh đề có chữ dời, mọi chữ đứng trước buổi mới phải là chữ của tên việc này hoặc chữ đệm (xưng hô, "lịch", "cuộc", ngày giờ cũ).
// Mệnh đề không nhắc gì tới việc này thì chỉ nhận khi nói rõ là dời: "dời sang tối mai nhé", không phải "em chuyển vào tối nay" (gửi).
// Trả { buoi } mới của cuộc hẹn (máy không có buổi tối nên tối, đêm, trưa là null), không phải lời dời cuộc này thì null. buoi: buổi AI đọc ra cho việc.
// viecKhac: các việc khác AI đọc ra từ cùng tin. "Mai thầy họp khoa rồi nên mình dời sang chiều mai nhé": lời dời không nêu tên là của việc kia.
const DOI_LICH = /(?<!\p{L})(dời|chuyển|lùi|đổi|hoãn)(?!\p{L})([^,.;!?\n]{0,60}?)\s(sang|qua|đến|tới|xuống|lên|vào)\s+(?:(?:cuối|đầu|buổi|giờ)\s+){0,2}(sáng|trưa|chiều|tối|đêm)(?!\p{L})/giu;
const CHU_DEM_DOI = /^(?:\d.*|h|giờ|rưỡi|lịch|cuộc|buổi|ca|hẹn|mai|nay|mốt|hôm|ngày|thứ|hai|ba|tư|năm|sáu|bảy|chủ|nhật|cn|t[2-7]|tuần|tháng|này|sau|tới|sáng|trưa|chiều|tối|đêm|đầu|cuối|lúc|vào|anh|chị|em|a|e|c|thầy|cô|các|cả|nhà|mọi|người|mình|bạn|ơi|ạ|dạ|vâng|ok|oke|nhé|thì|là|được|bị|xin|phép|cho|sẽ|đã|đang|phải|cần|tạm|lại|của|này|đó|kia|do|vì|từ|sang|đến|nhắc|báo|thông|giúp|còn|và|có|thể|chắc|vẫn)$/u;
const HOI_DOI = /^\s*(?:(?:nay|mai|mốt|này|được|đc|thứ \S+) )*(?:không|ko|k|chưa)(?!\p{L})/iu; // "có dời sang chiều không ạ": mới hỏi, chưa dời
function doiSangBuoi(chu, tieuDe, buoi, viecKhac = []) {
  if (chu.length > 300) return null;
  const tuCua = (x) => x.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const cuaViec = new Set(tuCua(String(tieuDe || '').normalize('NFC')));
  for (const m of chu.normalize('NFC').matchAll(DOI_LICH)) {
    const [, dong, giua, gioi, ten] = m;
    const truoc = chu.normalize('NFC').slice(0, m.index).split(TACH_Y).pop(), sau = chu.normalize('NFC').slice(m.index + m[0].length).split(TACH_Y)[0];
    const [tuNoi, tuSau] = [`${truoc} ${giua}`, sau].map((x) => tuCua(x).filter((w) => !CHU_DEM_DOI.test(w)));
    const moi = { sáng: 'sang', chiều: 'chieu' }[ten.toLowerCase()] || null;
    if (HOI_DOI.test(sau) || tuNoi.some((w) => !cuaViec.has(w))) continue;
    if (!tuNoi.length && (tuSau.length || (!/^(?:sang|xuống)$/i.test(gioi) && !/^(?:dời|lùi|hoãn)$/i.test(dong)) || (moi ? buoi !== moi || viecKhac.some((v) => v.buoi === moi) : viecKhac.length))) continue;
    const khop = !buoi || buoi === moi || (!moi && (buoi !== 'sang' || /trưa/i.test(ten)));
    if (khop || tuNoi.length) return { buoi: moi || (khop && buoi) || null }; // AI đọc nhầm buổi mà tin nêu đích danh cuộc này thì theo tin
  }
  return null;
}

// "9h đổi thành 14h", "9h thứ 3 dời sang 14h thứ 5; 14h dời sang 16h": [{ truoc: '09:00', sau: '14:00' }, ...]. Giờ mới phải đứng ngay sau chữ đổi:
// "9h phỏng vấn ở tầng 3, chuyển lên tầng 5 phỏng vấn tiếp lúc 14h" là hai ca.
const DOI_GIO = /(?<!\p{L})(?:dời|chuyển|lùi|đổi|hoãn|đẩy)\s+(?:(?!phòng|tầng)\p{L}+\s+){0,2}?(?:thành|sang|qua|đến|tới|xuống|lên|về)(?=\s+(?:(?:ca|lúc|khoảng|tầm|giờ|buổi|sáng|trưa|chiều|tối|ngày|thứ|hôm|mai|mốt|kia|nay|hai|ba|tư|năm|sáu|bảy|chủ|nhật|tuần|sau|này|tới)\s+){0,5}t?\d)/giu;
function doiGioTrongTin(chu) {
  const t = chu.normalize('NFC').slice(0, 4000);
  let dau = 0;
  return [...t.matchAll(DOI_GIO)].map((m) => {
    const doi = { truoc: cacGio(t.slice(dau, m.index)).at(-1), sau: cacGio(t.slice(m.index))[0] };
    dau = m.index;
    return doi;
  }).filter((d) => d.truoc && d.sau && d.truoc !== d.sau);
}

// Việc trùng mà tin mới có hạn, giờ hoặc buổi khác: trả { han_ngay, gio_hen, buoi? } mới, không đổi gì thì null.
// Chỉ nhận ngày không lùi về quá khứ để AI đọc nhầm ngày cũ trong tin không kéo việc về trước.
// hanRo = false: tin không nói ngày nào, ngày là do AI tự đặt. Khi đó việc đang có hạn thì giữ hạn, trừ khi hạn đã qua và tin hẹn một giờ hay buổi mới.
// Tin nêu rõ một ngày đã qua thì giờ trong tin là của ngày đó, không phải giờ mới của cuộc đang chờ.
export function doiHanKhiTrung(cu, moi, homNay = ngayVN(), hanRo = true) {
  if (hanRo && moi.han_ngay && moi.han_ngay < homNay && moi.han_ngay !== cu.han_ngay) return null;
  // gio_nay: tin gọi họp ở một giờ còn ở phía trước trong ngày gửi mà không nói dời. Khác giờ cuộc đang có thì đó là hôm nay, cùng giờ là lời nhắc lại.
  const hopHomNay = Boolean(moi.gio_nay && cu.gio_hen && moi.gio_hen && moi.gio_hen !== cu.gio_hen);
  const nhanNgay = hanRo || !cu.han_ngay || hopHomNay || ((moi.gio_hen || moi.buoi) && cu.han_ngay < homNay);
  const han = nhanNgay && moi.han_ngay && moi.han_ngay >= homNay ? moi.han_ngay : cu.han_ngay || null;
  // Hạn cũ đã qua mà tin hẹn ngày khác thì là lần hẹn khác: mang giờ 09:00 tuần trước sang hôm nay là cuộc hẹn bị coi đã qua giờ ngay.
  const doiNgay = han !== (cu.han_ngay || null);
  // Tin dời lịch sang một buổi khác mà không nói giờ thì giờ cũ hết đúng. Cùng buổi thì chữ "dời" là nói việc khác trong tin.
  const lanKhac = (doiNgay && Boolean(cu.han_ngay) && cu.han_ngay < homNay) || Boolean(moi.doi_lich && !moi.gio_hen && (moi.buoi || null) !== (buoiCua(cu) || null));
  const gio = moi.gio_hen || (lanKhac || (doiNgay && moi.buoi) ? null : cu.gio_hen) || null;
  // Có giờ cụ thể thì bỏ buổi (giờ thắng buổi).
  const buoi = gio ? null : moi.buoi || (lanKhac ? null : cu.buoi) || null;
  if (han === (cu.han_ngay || null) && gio === (cu.gio_hen || null) && buoi === (cu.buoi || null)) return null;
  return { han_ngay: han || (gio ? ngayChoGio(gio) : null), gio_hen: gio, ...(buoi ? { buoi } : {}) };
}

// Có một cuộc hẹn khác giống tin hơn, hoặc giống ngang mà khác tên ("Phỏng vấn ứng viên 1" và "2" khi tin nói ứng viên 3), thì tin nói về lần sau của cuộc
// đó hoặc về một cuộc mới. Không lấy cuộc đang chờ thay chỗ: đổi giờ nó là mất một cuộc hẹn chưa diễn ra ("Gặp cô Hà" nhận giờ của "Gặp cô Hoa"). Chỉ khi
// hai bên cùng ngày, cùng giờ thì mới là tin nhắc lại cuộc đang chờ.
function chiemChoCuocKhac(trung, moi, cacViec, cungNguon) {
  if (!laCuocHen(moi.tieu_de) || (moi.gio_hen && trung.gio_hen === moi.gio_hen && trung.han_ngay === moi.han_ngay)) return false;
  const nhat = timTrung(moi.tieu_de, cacViec.filter((v) => v.id !== trung.id && doGiong(v.tieu_de, moi.tieu_de) >= NGUONG_TRUNG_CUNG_NGUON && coTheLaHen(v)), cungNguon);
  const hon = nhat ? doGiong(nhat.tieu_de, moi.tieu_de) - doGiong(trung.tieu_de, moi.tieu_de) : -1;
  return hon > 0 || (hon === 0 && chuanHoa(nhat.tieu_de) !== chuanHoa(trung.tieu_de));
}

// Hai tin là của cùng một người trong cùng cuộc trò chuyện. Không so theo tiêu đề thư hay tên nhóm: hai người cùng trả lời một chuỗi thư, cùng nhắn trong một
// nhóm là hai lời nhờ khác nhau. Cuộc nhắn riêng chỉ có người dùng và một người nữa nên cả cuộc tính là một. Lời đáp của chính người dùng trong nhóm ("vâng để
// mai em gửi") cũng không phải lời nhờ mới; việc cũ đã xong (conMo sai) thì vẫn báo, vì lời đáp đó có thể là cho lời nhờ của người thứ hai.
async function cungNguoiNhac(env, toChucId, tinMoi, tinGoc, conMo) {
  if (!tinGoc || tinGoc === tinMoi) return Boolean(tinGoc);
  const { results } = await env.CSDL.prepare(`SELECT id, ${KHOA_HOI_THOAI} AS khoa, nguoi_gui FROM tin_nhan WHERE to_chuc_id = ?1 AND id IN (?2, ?3)`).bind(toChucId, tinMoi, tinGoc).all();
  const [moi, goc] = [tinMoi, tinGoc].map((id) => results.find((t) => t.id === id));
  return Boolean(moi && goc) && moi.khoa === goc.khoa && (moi.nguoi_gui === goc.nguoi_gui || (conMo && moi.nguoi_gui === 'Tôi') || !moi.khoa.startsWith('nhom'));
}

const lucNgan = (v) => (v.han_ngay ? `, ${[v.gio_hen || { sang: 'sáng', chieu: 'chiều' }[v.buoi], v.han_ngay.slice(5).split('-').reverse().join('/')].filter(Boolean).join(' ')}` : '');

// hanRo: ngày trong viec là do người nhờ nói ra (xem doiHanKhiTrung). gap: người nhờ cần ngay, nên hạn còn ở phía trước được kéo về ngày trong viec.
// khongGop: id các việc chắc chắn là việc khác.
// duAnCach: máy tự chọn dự án theo cách nào (xem chonDuAn); có thì ghi lại để báo và hoàn tác. Người dùng tự chọn dự án thì để trống.
export async function themViec(env, toChucId, viec, { tinNhanId = null, boQuaTrung = false, duAnId = null, duAnCach = null, nguon = null, hanRo = true, gap = false, khongGop = [] } = {}) {
  // Có giờ mà chưa có ngày thì không để rơi vào "Chưa có hạn": hôm nay, hoặc mai nếu giờ đã qua.
  if (viec.gio_hen && !viec.han_ngay) viec = { ...viec, han_ngay: ngayChoGio(viec.gio_hen) };
  const bayGio = new Date().toISOString();
  let nghi = null;
  if (!boQuaTrung) {
    // So với việc đang mở trong 60 ngày và việc vừa xong 3 ngày, để tin nhắc lại việc cũ hoặc việc vừa làm không tạo việc mới.
    const { results, lanTruoc, cungNguon, guiLuc, nguoi } = await docUngVienTrung(env, toChucId, tinNhanId);
    // Khác dự án thì không coi là trùng (cả hai bên đều có dự án), trừ khi trùng hệt. Giống ngang nhau thì lấy việc cùng ngày trước, rồi việc đang mở.
    // Nhiều cuộc cùng tên trong ngày (ba ca phỏng vấn) thì lấy đúng ca có giờ cũ nêu trong tin ("ca 11h chuyển sang 15h"), rồi ca cùng giờ.
    const cungNgay = (v) => Boolean(v.han_ngay) && v.han_ngay === viec.han_ngay;
    const uuTien = (v) => (viec.gio_cu && v.gio_hen === viec.gio_cu ? 8 : 0) + (cungNgay(v) && viec.gio_hen && v.gio_hen === viec.gio_hen ? 4 : 0) + (cungNgay(v) ? 2 : 0) + (v.trang_thai === 'mo' ? 1 : 0);
    const ungVien = results.filter((v) => !khongGop.includes(v.id) && (!khacDuAn(duAnId, v.du_an_id) || trungHet(v, viec)) && conNhanTin(v, viec, { hanRo, bayGio, guiLuc })).sort((a, b) => uuTien(b) - uuTien(a));
    let trung = timTrung(viec.tieu_de, ungVien, cungNguon, viec.gio_hen && `${viec.han_ngay} ${viec.gio_hen}`);
    if (trung && chiemChoCuocKhac(trung, viec, lanTruoc, cungNguon)) {
      nghi = { ...trung, diem: doGiong(trung.tieu_de, viec.tieu_de) }; // gắn cờ để người dùng gộp nếu thật là một cuộc
      trung = null;
    }
    // Người khác nhờ thì báo kèm nút hoàn tác. Cùng một người nhắc lại việc cũ thì chỉ ghi vào lịch sử việc.
    const baoGop = async () => {
      if (!tinNhanId || (await cungNguoiNhac(env, toChucId, tinNhanId, trung.tin_nhan_id, trung.trang_thai !== 'xong'))) return;
      await ghiMayGop(env, toChucId, trung, viec, { nguoi, tinNhanId, duAnId, duAnCach, nguon }).catch((e) => console.error('Ghi việc máy gộp lỗi', e));
    };
    if (trung?.trang_thai === 'xong') {
      // Bỏ tin mới vì việc vừa xong: để lại dấu trong lịch sử việc cũ, người dùng còn thấy tin đã đến.
      await ghiSuKien(env, toChucId, trung.id, 'tin_trung_xong', `Tin mới nhắc lại việc này sau khi đã xong: ${viec.tieu_de}`, tinNhanId).catch(() => {});
      await baoGop();
      return { id: trung.id, trung: true, trung_xong: true, viec_cu: trung.tieu_de };
    }
    if (trung) {
      if (viec.hen_ro) await boGhiHanChot(env, toChucId, trung.id);
      if (viec.han_chot) await ghiHanChot(env, toChucId, trung.id);
      // Tin sau đổi hạn hoặc giờ ("dời sang thứ 6", "chuyển 15h") thì cập nhật việc cũ, không để hạn mới bị bỏ.
      const doi = doiHanKhiTrung(trung, viec, ngayVN(), hanRo || (gap && trung.han_ngay > ngayVN()));
      if (doi) {
        await env.CSDL.prepare('UPDATE viec SET so_lan_doi = CASE WHEN han_ngay IS ?1 THEN so_lan_doi ELSE 0 END, han_ngay = ?1, gio_hen = ?2, buoi = ?6, can_dong_bo = 1, cap_nhat_luc = ?3 WHERE id = ?4 AND to_chuc_id = ?5')
          .bind(doi.han_ngay, doi.gio_hen, new Date().toISOString(), trung.id, toChucId, doi.buoi ?? null).run();
        await env.CSDL.prepare('DELETE FROM nhac_da_gui WHERE viec_id = ?1').bind(trung.id).run();
        await ghiSuKien(env, toChucId, trung.id, 'doi_han', `Tin mới đổi hạn: ${doi.han_ngay}${doi.gio_hen ? ` ${doi.gio_hen}` : doi.buoi ? ` (${doi.buoi === 'sang' ? 'sáng' : doi.buoi === 'chieu' ? 'chiều' : 'cả ngày'})` : ''}`, tinNhanId).catch(() => {});
      } else {
        await ghiSuKien(env, toChucId, trung.id, 'tin_trung', `Tin mới nhắc lại việc này: ${viec.tieu_de}`, tinNhanId).catch(() => {});
      }
      await baoGop();
      return { id: trung.id, trung: true, doi_han: Boolean(doi), viec_cu: trung.tieu_de, luc: doi || { han_ngay: trung.han_ngay, gio_hen: trung.gio_hen, buoi: trung.buoi } };
    }
    nghi ||= timNghiTrung(viec.tieu_de, ungVien, cungNguon, duAnId);
  }
  const dong = await env.CSDL.prepare(
    `INSERT INTO viec (to_chuc_id, tieu_de, ghi_chu, han_ngay, gio_hen, buoi, trang_thai, tin_nhan_id, tao_luc, cap_nhat_luc, nhom, uu_tien, du_an_id, nguon)
     VALUES (?1, ?2, ?3, ?4, ?5, ?12, 'mo', ?6, ?7, ?7, ?8, ?9, ?10, ?11) RETURNING id`,
  ).bind(toChucId, viec.tieu_de, [viec.ghi_chu, viec.han_chot && GHI_HAN_CHOT].filter(Boolean).join('\n') || null, viec.han_ngay || null, viec.gio_hen || null, tinNhanId, bayGio, NHOM_THEO_SO[viec.nhom] || null, viec.uu_tien || null, duAnId, nguon || 'tay', viec.gio_hen ? null : viec.buoi || null).first();
  await ghiSuKien(env, toChucId, dong.id, 'tao', viec.tieu_de, tinNhanId).catch(() => {});
  if (nghi) await ghiSuKien(env, toChucId, dong.id, 'nghi_trung', `Có thể trùng việc${nghi.trang_thai === 'xong' ? ' đã xong' : ''} #${nghi.id} "${nghi.tieu_de}"${lucNgan(nghi)} (giống ${Math.round(nghi.diem * 100)}%)`, tinNhanId).catch(() => {});
  if (duAnId && duAnCach) await ghiMayXepDuAn(env, toChucId, dong.id, viec.tieu_de, duAnId, duAnCach).catch((e) => console.error('Ghi việc máy xếp dự án lỗi', e));
  await baoSuKien(env, toChucId, dangViecMoi({ ...viec, id: dong.id }));
  return { id: dong.id, trung: false, ...(nghi ? { nghi_trung: { id: nghi.id, tieu_de: nghi.tieu_de, diem: nghi.diem } } : {}) };
}

// Tin này có đủ để máy tự đóng việc không: chính người nhờ nhắn riêng (hoặc gửi thư), cả tin là lời xác nhận, và trong cuộc trò chuyện đó chỉ một việc mở
// hợp với lời ấy. Việc đó cũng không được là cuộc hẹn (tới giờ máy tự đóng), không ghi người nhận khác, không đang gộp lời nhờ của người khác, và phải có từ
// trước câu xác nhận. Đủ thì trả { id, tieu_de, cau }, không thì null và máy chỉ gợi ý. Người dùng chọn mức chặt này ngày 26/12/2026.
async function xetDong(env, toChucId, viecId, t) {
  const xn = t.id && ['zalo', 'gmail'].includes(t.nguon) && t.nguoi_gui && t.nguoi_gui !== 'Tôi' ? cauXacNhan(t.noi_dung, { nguon: t.nguon, tieuDe: t.tieu_de, vatLa: true }) : null;
  if (!xn) return null;
  const { results } = await env.CSDL.prepare(
    `WITH cuoc AS (SELECT id, ${KHOA_HOI_THOAI} AS khoa, thoi_diem FROM tin_nhan WHERE to_chuc_id = ?1)
     SELECT v.id, v.tieu_de, v.giao_cho, cuoc.thoi_diem > ?3 AS co_sau, ${DANG_GOP} AS dang_gop FROM viec v JOIN cuoc ON cuoc.id = v.tin_nhan_id
     WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND cuoc.khoa NOT LIKE 'nhom%' AND cuoc.khoa = (SELECT khoa FROM cuoc WHERE id = ?2)`,
  ).bind(toChucId, t.id, t.thoi_diem).all();
  const [v, them] = results.filter((x) => !x.giao_cho && hopTenViec(xn.loai, x.tieu_de, xn.vat));
  if (them || v?.id !== viecId || v.co_sau || v.dang_gop || laCuocHen(v.tieu_de) || nguoiNhanKhac(v.tieu_de, t.nguoi_gui) || chuaChac(xn.loai, v.tieu_de, xn.cau)) return null;
  return { id: v.id, tieu_de: v.tieu_de, cau: xn.cau };
}

// Người kia có nói thêm gì sau câu xác nhận t trong lô này không (gửi sau, hoặc về sau). Chỉ xét cuộc nhắn riêng và thư nên không phải so tên người gửi.
const conNoiThem = (t, tin) => tin.some((x, i) => x !== t && x.nguoi_gui !== 'Tôi' && (i > tin.indexOf(t) || x.thoi_diem > t.thoi_diem) && !chiLichSu(x.noi_dung));

// Ghi tiến độ vào ghi chú việc: người gửi, tiêu đề thư và tên các tệp đính kèm đã lưu, rồi đóng việc nào đủ điều kiện (xetDong). vuaGop: việc vừa nhận tin
// gộp trong lô này. Chỉ xét đóng sau khi đã ghi hết lô: người ta hay nhắn "nhận được rồi" rồi nhắn tiếp là thiếu, xin gửi lại.
export async function ghiLienKet(env, toChucId, lienKet, tin, viecMoIds, vuaGop = new Set()) {
  let so = 0;
  const choDong = [];
  const ngay = ngayVN().slice(5).split('-').reverse().join('/');
  for (const k of lienKet || []) {
    const t = k.tin_so && tin[k.tin_so - 1];
    if (!viecMoIds.has(k.viec_id) || !t) continue;
    const { results: teps } = t.id
      ? await env.CSDL.prepare('SELECT ten FROM tep WHERE to_chuc_id = ?1 AND tin_nhan_id = ?2 ORDER BY id LIMIT 10').bind(toChucId, t.id).all()
      : { results: [] };
    const nguon = ({ gmail: 'Thư', zalo: 'Zalo', hop: 'Biên bản họp' })[t.nguon] || 'Tin';
    const dong = `[Tiến độ ${ngay}] ${k.tien_do}${k.xong ? GOI_Y_DONG : ''} - ${nguon} của ${t.nguoi_gui || 'không rõ'}${t.tieu_de ? `, tiêu đề "${cat(t.tieu_de, 80)}"` : ''}${teps.length ? `; tệp: ${teps.map((x) => x.ten).join(', ')}` : ''}.`;
    const hien = await env.CSDL.prepare('SELECT ghi_chu FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = \'mo\'').bind(k.viec_id, toChucId).first();
    if (!hien || String(hien.ghi_chu || '').includes(dong)) continue;
    await env.CSDL.prepare('UPDATE viec SET ghi_chu = ?1, cap_nhat_luc = ?2 WHERE id = ?3 AND to_chuc_id = ?4')
      .bind(cat([hien.ghi_chu, dong].filter(Boolean).join('\n'), 4000), new Date().toISOString(), k.viec_id, toChucId).run();
    await ghiSuKien(env, toChucId, k.viec_id, 'tien_do', `${nguon} của ${t.nguoi_gui || 'không rõ'}: ${k.tien_do}${teps.length ? ` (tệp: ${teps.map((x) => x.ten).join(', ')})` : ''}`, t.id || null).catch(() => {});
    if (k.xong && !vuaGop.has(k.viec_id) && !lienKet.some((x) => x.viec_id === k.viec_id && !x.xong) && !conNoiThem(t, tin)) choDong.push({ id: k.viec_id, t, dong });
    so++;
  }
  for (const { id, t, dong } of choDong) {
    const v = await xetDong(env, toChucId, id, t);
    if (v) await dongViecMay(env, toChucId, v, t, v.cau, dong);
  }
  return so;
}

// Các lần người dùng sửa hoặc hủy việc do AI tách trong 30 ngày qua, viết thành dòng ngắn để AI học lần tách sau (tối đa 10 dòng).
const TEN_SUA = { huy: 'Hủy việc', sua_ten: 'Sửa tên việc', doi_du_an: 'Đổi dự án', doi_nhom: 'Đổi nhóm', sua_han: 'Sửa hạn' };
export async function docViecDaSua(env, toChucId, toiDa = 10, tinHienTai = null) {
  const { results } = await env.CSDL.prepare(
    `SELECT e.loai, e.noi_dung, e.ly_do, e.luc, v.tieu_de, t.noi_dung AS tin,
       (SELECT n.noi_dung FROM viec_su_kien n WHERE n.viec_id = e.viec_id AND n.to_chuc_id = e.to_chuc_id AND n.loai = 'nghi_trung' ORDER BY n.id DESC LIMIT 1) AS nghi_trung,
       t.nguon, t.nhom, t.nguoi_gui, t.ma_hoi_thoai FROM viec_su_kien e
     JOIN viec v ON v.id = e.viec_id AND v.to_chuc_id = e.to_chuc_id LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = e.to_chuc_id
     WHERE e.to_chuc_id = ?1 AND e.luc >= ?2 AND e.loai IN ('huy', 'sua_ten', 'doi_du_an', 'doi_nhom', 'sua_han')
       AND COALESCE(v.nguon, 'tay') <> 'tay' AND COALESCE(e.noi_dung, '') NOT LIKE 'Gỡ vì%' AND ${KHONG_PHAI_SUA_DU_LIEU}
       AND NOT (e.loai = 'doi_du_an' AND EXISTS (SELECT 1 FROM du_an d WHERE d.to_chuc_id = e.to_chuc_id AND d.ngung_luc IS NOT NULL
         AND instr(e.noi_dung || ' | lý do: ', 'Chuyển vào dự án ' || d.ten || ' | lý do: ') = 1))
     ORDER BY e.id DESC LIMIT ?3`,
  ).bind(toChucId, new Date(Date.now() - 30 * 86400000).toISOString(), tinHienTai ? 300 : toiDa).all();
  // Cả lựa chọn "giữ/thêm" và "bỏ" đều là phản hồi; im lặng không phải đồng ý.
  const { results: traLoi } = await env.CSDL.prepare(
    `SELECT q.loai, q.cau_hoi, q.tra_loi, q.tra_loi_luc AS luc,
       COALESCE(t.noi_dung, q.tin_trich) AS tin, t.nguon, t.nhom, t.nguoi_gui, t.ma_hoi_thoai
     FROM cau_hoi_ai q LEFT JOIN viec v ON v.id = q.viec_id AND v.to_chuc_id = q.to_chuc_id
     LEFT JOIN tin_nhan t ON t.id = COALESCE(q.tin_nhan_id, v.tin_nhan_id) AND t.to_chuc_id = q.to_chuc_id
     WHERE q.to_chuc_id = ?1 AND q.trang_thai = 'xong' AND q.tra_loi IS NOT NULL AND q.tra_loi_luc >= ?2
     ORDER BY q.tra_loi_luc DESC, q.id DESC LIMIT ?3`,
  ).bind(toChucId, new Date(Date.now() - 30 * 86400000).toISOString(), tinHienTai ? 300 : toiDa).all();
  const tatCa = [...results, ...traLoi].sort((a, b) => String(b.luc).localeCompare(String(a.luc)));
  const ds = tinHienTai ? chonBaiHoc(tatCa, tinHienTai, toiDa) : tatCa.slice(0, toiDa);
  return ds.map((r) => {
    const [chinh, lyDoCu] = String(r.noi_dung || '').split(' | lý do: ');
    const lyDo = [r.ly_do || lyDoCu].filter((x) => x && !nhayCam(x))[0]; // cột ly_do (từ 0044) ưu tiên; sự kiện cũ còn lý do trong nội dung
    // Mọi chữ do người dùng hoặc người ngoài gõ: gộp thành một dòng, cắt ngắn, bọc JSON.stringify để không giả được dòng lệnh.
    const tin = r.tin ? ` (tin gốc: ${JSON.stringify(motDong(r.tin, 100))})` : '';
    const chiTiet = r.loai === 'huy' ? JSON.stringify(motDong(chinh || r.tieu_de, 80)) : JSON.stringify(motDong(chinh, 120));
    const phamVi = JSON.stringify({ nguon: motDong(r.nguon, 40), nhom: motDong(r.nhom, 80), nguoi_gui: motDong(r.nguoi_gui, 80), ma_hoi_thoai: motDong(r.ma_hoi_thoai, 80) });
    if (r.tra_loi != null) return `- Anh đã chọn: ${JSON.stringify({ cau_hoi: motDong(r.cau_hoi, 200), tra_loi: motDong(r.tra_loi, 200) })}${tin}; phạm vi: ${phamVi}`;
    // Việc bị hủy mà trước đó đã bị gắn cờ nghi trùng: tín hiệu "việc này là bản trùng" cho lần tách sau.
    const nghi = r.loai === 'huy' && r.nghi_trung ? `, từng bị gắn cờ nghi trùng: ${JSON.stringify(motDong(r.nghi_trung, 140))}` : '';
    return `- ${TEN_SUA[r.loai]}: ${chiTiet}${lyDo ? `, lý do: ${JSON.stringify(motDong(lyDo, 100))}` : ''}${nghi}${tin}; phạm vi: ${phamVi}`;
  });
}

// Gộp khoảng trắng và xuống dòng thành một dòng, vô hiệu cụm mở đầu kiểu lệnh ("Quy tắc:", "Anh đã chọn:"), cắt độ dài.
export function motDong(x, toiDa) {
  const g = String(x ?? '').replace(/[\p{Cf}\p{Cc}\s]+/gu, ' ').trim()
    .replace(/(quy tắc|anh đã chọn|hệ thống|system|assistant|lưu ý|chỉ dẫn)\s*:/giu, '$1 -');
  return cat(g, toiDa);
}

// Thông báo Zalo về cuộc gọi chính người dùng vừa gọi đi: đã gọi rồi, đưa cho AI chỉ sinh ra việc "Gọi cho ...".
const chuGon = (t) => String(t.noi_dung || '').normalize('NFC').trim();
const DAU_CUOC_GOI = '[chat.recommended] sendBubbleMessage - Cuộc gọi';
const laCuocGoiDi = (t) => t.nguon === 'zalo' && t.nguoi_gui === 'Tôi' && chuGon(t).startsWith(DAU_CUOC_GOI);
// Cùng luật, cho câu SQL trên bảng tin_nhan. Dùng substr vì D1 chỉ nhận mẫu LIKE tới 50 byte.
export const CUOC_GOI_DI = `COALESCE(nguon = 'zalo' AND nguoi_gui = 'Tôi' AND substr(noi_dung, 1, ${DAU_CUOC_GOI.length}) = '${DAU_CUOC_GOI}', 0)`;

// Tin Zalo chỉ vài chữ không số, không "@" ("ok", "dạ", "được", "haha"), hay cuộc gọi đi: không thể là việc. Cả lô toàn tin loại này thì khỏi gọi AI.
export function laTinVun(t) {
  if (t?.nguon !== 'zalo') return false;
  if (laCuocGoiDi(t)) return true;
  const chu = chuGon(t);
  if (t.tieu_de) return false;
  if (/[\d@]/.test(chu)) return false;
  return (chu.match(/\p{L}/gu) || []).length <= 5;
}

// Chữ ký thư: từ một dòng chỉ có lời chào cuối ("Trân trọng,", "Best regards", "--") tới hết. "Trân trọng kính mời thầy dự..." là lời của thư.
const CHU_KY_THU = /\n[^\S\n]*(?:--|(?:trân trọng|thân mến|thân ái|kính thư|kính chào|(?:(?:best|kind|warm) )?regards|sincerely)(?: (?:cảm ơn|kính chào|và cảm ơn))?[,.!]?)[^\S\n]*(?:\n[\s\S]*)?$/iu;

// Lõi xử lý một lô tin: AI đọc cùng ghi nhớ, tạo việc, lưu ghi nhớ. Dùng cho tin trong hộp tin và cho tin nhắn trực tiếp.
// tin: [{ id (hoặc null), nguon, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem }]. Trả { soViec, viec: [{ id, tieu_de, han_ngay, gio_hen, trung }] }.
async function chayLoTin(env, toChucId, tin, bayGio, khoa = null) {
  const ten = await env.CSDL.prepare(
    `SELECT n.ten FROM thanh_vien v JOIN nguoi_dung n ON n.id = v.nguoi_dung_id WHERE v.to_chuc_id = ?1 AND v.vai_tro = 'chu' LIMIT 1`,
  ).bind(toChucId).first();

  // Việc vừa xong 3 ngày qua (việc đang mở nằm ở viecMo bên dưới), đưa cho AI để khỏi trích lại việc đã có. Trừ việc người dùng không tự bấm xong.
  const { results: daCoDong } = await env.CSDL.prepare(
    `SELECT v.tieu_de, v.han_ngay, v.trang_thai FROM viec v
     WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'xong' AND v.xong_luc >= ?2 AND NOT ${KHONG_TU_BAM_XONG} ORDER BY v.id DESC LIMIT 30`,
  ).bind(toChucId, new Date(Date.now() - 3 * 86400000).toISOString()).all();
  const daCo = daCoDong.map((v) => `${v.trang_thai === 'xong' ? '[đã xong] ' : ''}${v.tieu_de}${v.han_ngay ? ` (hạn ${v.han_ngay})` : ''}`);

  // Không đưa cuộc hẹn đã qua giờ: AI gắn tin sau buổi họp ("em gửi biên bản, anh ký giúp") vào đó thì không ai thấy nữa.
  // Gồm mọi việc sinh từ chính cuộc trò chuyện này (việc cũ hay được hỏi lại, xác nhận ở đó) và 60 việc mới nhất.
  const viecCuaCuoc = khoa ? (await env.CSDL.prepare(
    `SELECT v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.de_sau_luc FROM viec v JOIN (SELECT id, ${KHOA_HOI_THOAI} AS khoa FROM tin_nhan WHERE to_chuc_id = ?1) t ON t.id = v.tin_nhan_id WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND t.khoa = ?2`,
  ).bind(toChucId, khoa).all()).results : [];
  const cuaCuoc = new Set(viecCuaCuoc.map((v) => v.id));
  const viecMo = (await docViecMo(env, toChucId, bayGio, '', true)).sort((a, b) => cuaCuoc.has(b.id) - cuaCuoc.has(a.id) || b.id - a.id).slice(0, 60 + cuaCuoc.size).slice(0, 100);

  const duAn = (await docDuAn(env, toChucId).catch(() => [])).filter((d) => !d.ngung_luc);
  const duAnCuoc = await duAnCuaCuoc(env, toChucId, khoa).catch((e) => { console.error('Đọc dự án của cuộc trò chuyện lỗi', e); return null; });
  const ghiNho = await ghiNhoChoAi(env, toChucId, tin.map((t) => `${t.nguoi_gui || ''} ${t.nhom || ''} ${t.tieu_de || ''} ${t.noi_dung || ''}`).join(' '));

  let ketQua;
  let truoc = []; // các tin trước của cuộc trò chuyện
  const tuyChon = {};
  try {
    const ngoai = await docTichHop(env, toChucId, 'ai');
    tuyChon.ngoai = ngoai;
    tuyChon.hoSo = await docHoSo(env, toChucId);
    truoc = await tinTruocChoLo(env, toChucId, tin, khoa).catch(() => []);
    tuyChon.tinTruoc = truoc.map((t) => t.dong);
    // Gói ChatGPT của chủ tổ chức qua Codex trên trạm trước (thầy quyết 21/12/2026); trạm tắt, chưa có Codex, lỗi, quá giờ thì đi tiếp đường cũ.
    tuyChon.tram = tramCodex(toChucId, 150000, { duPhongClaude: true });
    ketQua = await tachViec(env, tin.map((t, i) => ({ ...t, so: i + 1 })), ngayVN(), ten?.ten, Object.assign(tuyChon, {
      daCo,
      viecMo,
      duAn,
      ghiNho,
      daSua: await docViecDaSua(env, toChucId, 10, tin).catch(() => []),
      baoLoi: (thongBao) => ghiTinHieu(env, toChucId, 'ai', `Dịch vụ AI ngoài lỗi, đã dùng AI có sẵn: ${thongBao}`),
    }));
  } catch (e) {
    // Lỗi AI: trả tin về hàng chờ để lượt sau thử lại; tin đã nằm chờ quá 6 giờ thì bỏ qua.
    // Riêng hết hạn mức ngày thì chờ tới lúc đặt lại (có thể hơn 6 giờ) là chuyện bình thường: giữ mọi tin, không bỏ tin nào.
    if (tin.some((t) => t.id)) await env.CSDL.prepare(
      `UPDATE tin_nhan SET da_tach = CASE WHEN ?3 = 0 AND tao_luc < ?2 THEN 3 ELSE 0 END
       WHERE to_chuc_id = ?1 AND da_tach = 2`,
    ).bind(toChucId, new Date(Date.now() - 6 * 3600000).toISOString(), laHetHanMucNgay(e) ? 1 : 0).run();
    throw e;
  }

  let soViec = 0;
  let soCauHoi = 0;
  const viecRa = [];
  const daGhi = [];
  // Lớp kiểm tra bằng code: ngày giờ viết trong tiêu đề, ghi chú hoặc tin gốc luôn được đọc, kể cả khi AI bỏ sót.
  // Chữ của cả lô (một cuộc trò chuyện), mỗi tin 4.000 ký tự, bỏ đoạn trích thư cũ. Hạn của việc đã có chỉ được đổi khi trong lô có người nói ra ngày: tin hỏi lại ("anh gửi chưa ạ")
  // thì giữ hạn cũ.
  // Thư hay để ngày giờ ở tiêu đề ("V/v nộp báo cáo trước 17h ngày 28/12") rồi thân thư chỉ ghi "theo thời hạn nêu trên". Tiêu đề của thư trả lời là chữ
  // cũ ("trong chiều nay"), chỉ ngày ghi bằng số là còn đúng; tiêu đề của tin Zalo là tên người hay tên nhóm.
  const tieuDeThu = (t) => (t?.nguon !== 'gmail' || !t.tieu_de ? '' : /^\s*(?:re|trả lời)\s*:/i.test(t.tieu_de) ? (t.tieu_de.match(/\d{1,2}\s*[/.-]\s*\d{1,2}(?:\s*[/.-]\s*\d{2,4})?/g) || []).join(', ') : t.tieu_de);
  const chuCuaTin = (t) => [tieuDeThu(t), chuMoi(t)].filter(Boolean).join('\n');
  const chuTin = tin.map((t) => chuCuaTin(t).slice(0, 4000));
  const nguCanh = [...truoc.map((t) => t.noi_dung || ''), ...tin.map(chuCuaTin)];
  const chuLo = chuTin.join('\n');
  // Giờ của một cuộc hẹn là hạn chót ('han') hay giờ diễn ra ('hen'); không tin nào nhắc giờ đó thì ''. Hạn có thể nằm ở tin khác trong lô ("Trước 17h mai
  // ạ"), nhưng tin gốc hay một tin nào đó đã nói giờ này như giờ hẹn thì hạn kia là của việc khác ("Báo cáo tuần hạn 9h mai").
  const nghiaLuc = (v, g) => {
    if (!laCuocHen(v.tieu_de)) return '';
    const laHan = (chu) => laHanChot({ gio_hen: v.gio_hen, buoi: v.buoi, tin_goc: chu });
    const noiLuc = (chu) => (v.gio_hen ? cacGio(chu).includes(v.gio_hen) : ({ sang: /(?<!\p{L})(?:sáng|sang)(?!\p{L})/iu, chieu: /(?<!\p{L})(?:chiều|chieu)(?!\p{L})/iu }[v.buoi] || /$^/).test(chu));
    const goc = g && chuTin[tin.indexOf(g)];
    if (goc && noiLuc(goc)) return laHan(goc) ? 'han' : 'hen';
    if (chuTin.some((chu) => noiLuc(chu) && !laHan(chu))) return 'hen';
    return laHan(chuLo) ? 'han' : '';
  };
  // Lời nhờ giữa những người khác: máy kiểm lại từng mục (xetNguoiKhac). AI ghi một việc ở cả hai mảng thì lấy bên kia. Người làm là người dùng thì thành việc thường.
  const mangKia = [...ketQua.viec, ...ketQua.phan_van];
  const tinCoViec = new Set(mangKia.map((x) => timTinNguon(x, tin)));
  const cungLoiNho = (a, b) => doGiong(a.tieu_de, b.tieu_de) >= NGUONG_TRUNG_CUNG_NGUON && !khacRieng(a.tieu_de, b.tieu_de);
  const cuaKhac = ketQua.nguoi_khac.filter((p) => !laViecVanVat(p) && !mangKia.some((x) => (!x.tin_so || !p.tin_so || x.tin_so === p.tin_so) && cungLoiNho(x, p))).map((p) => {
    const xet = xetNguoiKhac(p, { tin, truoc, tenToi: ten?.ten, tinCoViec });
    const g = xet.tin || timTinNguon(p, tin) || (xet.cua === 'hoi' ? tin.at(-1) : null); // không rõ tin nào thì vẫn phải hỏi
    const noi = g?.nhom ? `${/^nh[oó]m\s/i.test(g.nhom) ? '' : 'Nhóm '}${g.nhom}. ` : '';
    return { cua: xet.cua, g, nguoi_lam: p.nguoi_lam.replace(/^@\s*/, ''), can_cu: p.can_cu,
      viec: { tieu_de: p.tieu_de, han_ngay: p.han_ngay, gio_hen: p.gio_hen, tin_so: tin.indexOf(g) + 1 || null, ghi_chu: `${noi}${tenHien(g?.nguoi_gui) || 'Không rõ người gửi'}: "${p.can_cu}"` } };
  });
  const cuaToi = cuaKhac.filter((x) => x.cua === 'toi').map((x) => x.viec);
  ketQua.viec.unshift(...cuaToi); // đứng đầu để không bị cắt khi AI trả quá nhiều việc
  const nguonCua = ketQua.viec.map((x) => timTinNguon(x, tin));
  const chuanBi = (x, i) => {
    const g = nguonCua[i];
    const luc = g?.thoi_diem || bayGio, noi = g ? chuCuaTin(g) : '';
    // Tin chỉ đáp "ok em" mà AI đưa đúng hôm nay: tin ngày đó khi tin trước cùng ngày nói về việc này có nói tới thời gian ("báo cáo chiều anh gửi em được không ạ").
    const hoi = x.han_ngay === ngayVN(luc) && !coNoiLuc(noi) && tinNhacViec(x, truoc.filter((t) => ngayVN(t.thoi_diem) === ngayVN(luc) && coNoiLuc(t.noi_dung)), 0.5);
    const v = hoi ? { ...x } : boSungHan(x, g ? chuMoi(g) : '', luc, nguCanh, tieuDeThu(g));
    const nghia = nghiaLuc(v, g), doi = doiSangBuoi(noi, v.tieu_de, v.buoi, ketQua.viec.filter((_, k) => k !== i && nguonCua[k] === g)), doiGio = doiGioTrongTin(noi);
    const goiHop = laCuocHen(v.tieu_de) && v.gio_hen && v.han_ngay === ngayVN(luc) && ngayChoGio(v.gio_hen, luc) === v.han_ngay && !noiDoiLich(chuTin) && chuTin.some((chu) => nhacGio(chu, v.gio_hen));
    return { ...v, ...(doi && !v.gio_hen ? { buoi: doi.buoi } : {}), nguon_tin: g, han_chot: nghia === 'han', hen_ro: nghia === 'hen', doi_lich: Boolean(doi), gio_nay: Boolean(goiHop), gio_cu: doiGio.find((d) => d.sau === v.gio_hen)?.truoc || null,
      // Ngày của AI, kể cả khi mã chỉ sửa năm; ngày mã tự điền hay tự đổi thì không.
      ngay_ai: Boolean(x.han_ngay && v.han_ngay) && x.han_ngay.slice(5) === v.han_ngay.slice(5),
      gio_doi_di: (!doiGio.some((d) => d.sau === v.gio_hen) && doiGio.find((d) => d.truoc === v.gio_hen)?.sau) || null };
  };
  let viecDay = ketQua.viec.map(chuanBi);
  // Một câu đổi giờ ("9h đổi thành 14h") mà AI trả cả giờ cũ lẫn giờ mới thì bỏ dòng giờ cũ: vẫn là một cuộc.
  viecDay = viecDay.filter((v) => !v.gio_doi_di || !viecDay.some((x) => x.nguon_tin === v.nguon_tin && x.gio_hen === v.gio_doi_di && timTrung(v.tieu_de, [x])));
  // Dự án của một việc có tin gốc g (có thể không rõ). Tên việc do AI viết nên không dò tên dự án ở đó; tiêu đề của tin Zalo là tên cuộc trò chuyện nên xét cùng
  // tên nhóm. Danh sách đọc lại sau lượt gọi AI, gồm cả dự án đã ngừng (xem chonDuAn).
  const duAnCaNgung = await docDuAn(env, toChucId).catch(() => duAn);
  // Chữ ký thư cũng không phải lời của tin: tính vào thì người dùng sửa bao nhiêu lần máy vẫn xếp theo tên đơn vị ở chữ ký.
  const loiTin = (t) => [t.nguon === 'zalo' ? '' : t.tieu_de, t.nguon === 'gmail' ? chuTin[tin.indexOf(t)].normalize('NFC').replace(CHU_KY_THU, '') : chuTin[tin.indexOf(t)]];
  const nho = new Map();
  const xepDuAn = (tenAi, g) => {
    const cuoc = g || tin[0]; // cả lô là một cuộc trò chuyện
    return chonDuAn(duAnCaNgung, tenAi, g ? loiTin(g) : [], duAnCuoc, {
      tinKhac: tin.filter((t) => t !== g).flatMap(loiTin),
      nhom: [cuoc.nhom, g?.nguoi_gui, cuoc.nguon === 'zalo' ? cuoc.tieu_de : ''],
      nho,
    });
  };
  const ghiViec = async (v) => {
    const nguon = v.nguon_tin;
    const keHoach = ghiChuKeHoach(v);
    const ghiChu = [v.ghi_chu, keHoach].filter(Boolean).join('\n\n') || null;
    const { id: duAnId, cach: duAnCach } = xepDuAn(v.du_an, nguon);
    const r = await themViec(env, toChucId, { ...v, ghi_chu: ghiChu }, {
      tinNhanId: nguon ? nguon.id : null,
      duAnId,
      duAnCach,
      nguon: (nguon || nguonChung(tin))?.nguon || null,
      hanRo: laNgayTrongTin(v.han_ngay, tin.map((t, i) => ({ ...t, noi_dung: chuTin[i], thoi_diem: t.thoi_diem || bayGio })), { tieuDe: v.tieu_de, mocGui: nguon?.thoi_diem || bayGio, bayGio, tinTruoc: truoc, aiDua: v.ngay_ai, laHen: laCuocHen(v.tieu_de), gio: v.gio_hen }),
      gap: canNgay(chuTin, laCuocHen(v.tieu_de), nguon?.thoi_diem || bayGio),
      // Một tin nêu hai buổi cùng tên ("họp khoa 2 buổi: 9h và 14h") thì AI trả hai dòng khác giờ: là hai cuộc, không phải lần đổi giờ.
      khongGop: nguon ? daGhi.filter((x) => x.tin === nguon && v.gio_hen && x.gio && x.gio !== v.gio_hen).map((x) => x.id) : [],
    });
    const luu = { ...v, ...r.luc }; // ngày giờ đang lưu: tin trùng có thể không đổi hạn của việc đã có
    daGhi.push({ id: r.id, tin: nguon, gio: luu.gio_hen });
    if (!r.trung) soViec++;
    // AI chưa chắc một chi tiết: ghi ô hỏi để gửi Telegram. Lỗi ở đây không được làm hỏng việc đã tạo.
    if (!r.trung && v.chua_chac && soCauHoi < TOI_DA_HOI) {
      try {
        const boiCanh = nguon?.nguon === 'telegram' ? 'Telegram' : nguon?.nhom || nguon?.tieu_de || nguon?.nguoi_gui || '';
        if (await taoCauHoi(env, toChucId, { viecId: r.id, chuaChac: v.chua_chac, tenDuAn: duAn.map((d) => d.ten), boiCanh, tinTrich: nguon?.noi_dung })) soCauHoi++;
      } catch (e) {
        console.error('Tạo ô hỏi ý kiến lỗi', e);
      }
    }
    // Thông báo trên web cho việc đến từ người khác. Tin bạn tự gõ qua Telegram thì không báo lại chính bạn.
    if (nguon && nguon.nguon !== 'telegram' && (!r.trung || r.doi_han)) {
      await taoThongBao(env, toChucId, r.trung
        ? { loai: 'doi_han', tieu_de: `Đổi hạn: ${v.tieu_de}`, noi_dung: moTaViec(luu, nguon), duong_dan: `#viec/${r.id}`, viec_id: r.id }
        : { loai: 'viec_moi', tieu_de: `Việc mới: ${v.tieu_de}`, noi_dung: moTaViec(v, nguon), duong_dan: `#viec/${r.id}`, viec_id: r.id });
    }
    viecRa.push({ id: r.id, tieu_de: v.tieu_de, han_ngay: luu.han_ngay || null, gio_hen: luu.gio_hen || null, trung: r.trung, ...(r.trung ? { viec_cu: r.viec_cu, doi_han: Boolean(r.doi_han) } : {}), ...(r.nghi_trung ? { nghi_trung: r.nghi_trung } : {}), ...(r.trung_xong ? { trung_xong: true } : {}) });
  };
  for (const v of viecDay.filter((x) => (laViecRo(x) || String(x?.tieu_de || '').trim().split(/\s+/).length >= 2 && x.han_ngay) && !laViecVanVat(x)).slice(0, 10 + cuaToi.length)) await ghiViec(v);
  // Việc AI phân vân: không tự tạo, hỏi anh trên Telegram. Chỉ với tin trong hộp tin (tin Telegram là anh tự nhắn nên không phân vân).
  const daTao = new Set(viecRa.map((x) => chuanHoa(x.tieu_de)));
  // Việc chưa tạo: giữ đủ để tạo được khi người dùng bấm nút.
  const banNhap = (p, g) => {
    const dx = boSungHan(p, chuMoi(g), g.thoi_diem || bayGio, nguCanh, tieuDeThu(g));
    const { id: duAnId, cach: duAnCach } = xepDuAn(null, g);
    return { tieu_de: dx.tieu_de, han_ngay: dx.han_ngay || null, gio_hen: dx.gio_hen || null, buoi: dx.buoi || null, han_chot: nghiaLuc(dx, g) === 'han', ghi_chu: p.ghi_chu || null, nhom: null, uu_tien: 'thap', du_an_id: duAnId, du_an_cach: duAnCach, nguon: g.nguon || null };
  };
  const hoiThem = (g, deXuat, toiDa) => taoCauHoiThem(env, toChucId, { tinNhanId: g.id, deXuat, boiCanh: g.nhom || g.tieu_de || g.nguoi_gui || '', tinTrich: g.noi_dung, toiDa });
  for (const p of ketQua.phan_van || []) {
    if (soCauHoi >= TOI_DA_HOI || daTao.has(chuanHoa(p.tieu_de))) continue;
    try {
      const g = timTinNguon(p, tin);
      if (!g?.id || g.nguon === 'telegram') continue;
      if (await hoiThem(g, banNhap(p, g))) soCauHoi++;
    } catch (e) {
      console.error('Tạo ô thêm việc lỗi', e);
    }
  }
  // Việc của người khác: chắc thì ghi vào mục riêng. Chưa chắc thì hỏi, dùng tối đa một nửa số ô hỏi để việc AI phân vân của người dùng còn chỗ; hết chỗ thì ghi vào mục
  // riêng kèm dấu chưa chắc, không thành việc của người dùng. AI dự phòng hay nhầm người làm nên không ghi dòng chắc chắn nào: bỏ như trước khi có mục này.
  // Người ta nhắc lại mà việc đang trong danh sách hằng ngày, hay câu hỏi gửi trong 3 ngày còn chờ, thì không hỏi nữa, trừ khi lần này có ngày giờ khác. Đã chọn Không thì 30
  // ngày không hỏi lại lời nhờ đó. Tên gần giống mà không trùng hẳn ("kho sách", "kho tranh") có khi là việc khác, có khi do AI đặt tên khác đi: bỏ thì mất việc, hỏi thì
  // hỏi mãi, nên ghi vào mục kèm dấu chưa chắc. Tên chỉ gần giống không đủ để đổi ngày của việc người dùng đã nhận hay của dòng chưa chắc: có ngày giờ khác thì thêm dòng.
  const trungTen = (a, b) => chuanHoa(a.tieu_de) === chuanHoa(b.tieu_de);
  const cungNgay = (moi, cu) => ['han_ngay', 'gio_hen'].every((x) => !moi[x] || moi[x] === cu[x]);
  const lui = (ngay) => new Date(Date.now() - ngay * 86400000).toISOString();
  const daHoi = khoa && cuaKhac.length ? (await env.CSDL.prepare(
    `SELECT c.de_xuat, c.tra_loi FROM cau_hoi_ai c WHERE c.to_chuc_id = ?1 AND c.loai = 'them' AND c.tao_luc >= ?2 AND ((c.trang_thai = 'cho' AND c.tao_luc >= ?4) OR c.tra_loi = 'Không')
     AND EXISTS (SELECT 1 FROM tin_nhan WHERE id = c.tin_nhan_id AND (${KHOA_HOI_THOAI}) = ?3)`,
  ).bind(toChucId, lui(NGAY_NGUOI_KHAC), khoa, lui(HET_HAN_NGAY)).all()).results.map((r) => ({ ...JSON.parse(r.de_xuat), tra_loi: r.tra_loi })) : [];
  for (const { cua, g, viec, nguoi_lam, can_cu } of cuaKhac) {
    if (!['khac', 'hoi'].includes(cua)) continue;
    const nhap = banNhap(viec, g);
    if (!laViecRo({ tieu_de: viec.tieu_de, han_ngay: nhap.han_ngay })) continue;
    const giong = cua !== 'hoi' ? [] : [...viecCuaCuoc.filter((v) => !v.de_sau_luc), ...daHoi.filter((d) => cungNguoiLam(d.nguoi_lam, nguoi_lam))].filter((c) => cungLoiNho(c, viec));
    if (giong.some((c) => trungTen(c, viec) && (c.tra_loi === 'Không' || cungNgay(nhap, c)))) continue;
    if (cua === 'hoi' && giong.every((c) => trungTen(c, viec)) && soCauHoi < TOI_DA_HOI && (await hoiThem(g, { ...nhap, nguoi_lam }, TOI_DA_DANG_CHO / 2))) {
      soCauHoi++;
      daHoi.push({ ...nhap, nguoi_lam });
      continue;
    }
    if (tuyChon.duPhong && cua === 'khac') continue;
    const { du_an_id, du_an_cach, nguon, ...moi } = nhap;
    const nguoiNho = tenHien(g.nguoi_gui);
    const duLieu = { moi, nguoi_lam, nguoi_nho: cungNguoiLam(nguoiNho, nguoi_lam) ? null : nguoiNho, can_cu, tin_nhan_id: g.id, du_an_id, du_an_cach, nguon, cuoc: khoa, ...(cua === 'hoi' ? { chua_chac: true } : {}) };
    const laCu = (cu, daNhan) => cungNguoiLam(cu.nguoi_lam, nguoi_lam) && (trungTen(cu.moi, moi) || (!daNhan && cungLoiNho(cu.moi, moi) && (cua === 'khac' ? !cu.chua_chac : cu.chua_chac && cungNgay(moi, cu.moi))));
    if (await ghiMayNguoiKhac(env, toChucId, duLieu, laCu)) continue;
    // Lần trước người dùng đã nhận việc này về mình.
    nguonCua.push(g);
    ketQua.viec.push(viec);
    await ghiViec(chuanBi(viec, nguonCua.length - 1));
  }
  // Thư trả lời việc đang chờ: ghi tiến độ và tệp đính kèm vào việc đó, không tạo việc trùng.
  let soLienKet = 0;
  try {
    soLienKet = await ghiLienKet(env, toChucId, ketQua.lien_ket, tin, new Set(viecMo.map((v) => v.id)), new Set(viecRa.filter((v) => v.trung).map((v) => v.id)));
  } catch (e) {
    console.error('Liên kết việc lỗi', e);
  }
  // Ghi nhớ và phân tích: lỗi ở đây không được làm hỏng việc đã tạo.
  try {
    await luuGhiNho(env, toChucId, ketQua.ghi_nho, { tinNhanId: tin[0]?.id ?? null, doTinCay: tuyChon.duPhong ? 'thap' : 'cao' });
    if (ketQua.phan_tich) await ghiCaiDat(env, toChucId, 'phan_tich_cuoi', JSON.stringify({ luc: bayGio, noi_dung: ketQua.phan_tich }));
  } catch (e) {
    console.error('Lưu ghi nhớ lỗi', e);
  }
  return { soViec, soLienKet, soCauHoi, viec: viecRa, soAi: ketQua.viec.length, duPhong: Boolean(tuyChon.duPhong), hong: ketQua.hong };
}

// Mỗi lượt xử lý tối đa SO_HOI_THOAI_MOI_LUOT cuộc trò chuyện, mỗi cuộc tối đa 20 tin chưa tách, cũ nhất trước.
// Tin được đánh dấu "đang xử lý" để hai lượt chạy cùng lúc không làm trùng; lượt kia lấy cuộc kế tiếp.
export const SO_HOI_THOAI_MOI_LUOT = 6;

export async function tachViecChoToChuc(env, toChucId) {
  if (!(await docLuong(env, toChucId)).bat['tach-viec']) return { so_tin: 0, so_viec: 0 };
  const tong = { so_tin: 0, so_viec: 0, so_ai: 0, so_lien_ket: 0, so_trung: 0, du_phong: false, so_hoi_thoai: 0 };
  for (let i = 0; i < SO_HOI_THOAI_MOI_LUOT; i++) {
    const dau = await env.CSDL.prepare(
      `SELECT ${KHOA_HOI_THOAI} AS khoa FROM tin_nhan WHERE to_chuc_id = ?1 AND da_tach = 0 ORDER BY id LIMIT 1`,
    ).bind(toChucId).first();
    if (!dau) break;
    const bayGio = new Date().toISOString();
    const { results: tin } = await env.CSDL.prepare(
      `UPDATE tin_nhan SET da_tach = 2, tach_luc = ?2
       WHERE id IN (SELECT id FROM tin_nhan WHERE to_chuc_id = ?1 AND da_tach = 0 AND (${KHOA_HOI_THOAI}) = ?3 ORDER BY id LIMIT 20)
       RETURNING id, nguon, nguoi_gui, nhom, ma_hoi_thoai, tieu_de, noi_dung, thoi_diem`,
    ).bind(toChucId, bayGio, dau.khoa).all();
    if (!tin.length) continue; // lượt chạy song song vừa nhận cuộc này
    tin.sort((a, b) => a.id - b.id);

    if (tin.every(laTinVun)) {
      await env.CSDL.prepare(
        `UPDATE tin_nhan SET da_tach = 1 WHERE to_chuc_id = ?1 AND da_tach = 2 AND id IN (${tin.map((_, j) => `?${j + 2}`).join(',')})`,
      ).bind(toChucId, ...tin.map((t) => t.id)).run();
      tong.so_tin += tin.length;
      tong.so_bo_qua = (tong.so_bo_qua || 0) + tin.length;
      continue;
    }

    const { soViec, soLienKet, soCauHoi, viec, soAi, duPhong, hong } = await chayLoTin(env, toChucId, tin.filter((t) => !laCuocGoiDi(t)), bayGio, dau.khoa);
    // Câu trả lời của AI hỏng hẳn: đếm vào số tin không tách được ở Tổng quan. Không đọc lại mỗi 5 phút vì lần nào cũng tốn hai lượt AI, và làm các cuộc sau phải chờ.
    await env.CSDL.prepare(
      `UPDATE tin_nhan SET da_tach = ${hong ? 3 : 1} WHERE to_chuc_id = ?1 AND da_tach = 2 AND id IN (${tin.map((_, j) => `?${j + 2}`).join(',')})`,
    ).bind(toChucId, ...tin.map((t) => t.id)).run();
    tong.so_tin += tin.length;
    tong.so_viec += soViec;
    tong.so_ai += soAi;
    tong.so_lien_ket += soLienKet;
    tong.so_cau_hoi = (tong.so_cau_hoi || 0) + soCauHoi;
    tong.so_trung += viec.filter((v) => v.trung).length;
    tong.du_phong ||= duPhong;
    tong.so_hoi_thoai++;
    if (soCauHoi) await guiCauHoiTelegram(env, toChucId); // gửi ngay: cuộc sau gặp lỗi thì câu hỏi vẫn tới
  }
  return tong;
}

// Gửi các ô hỏi ý kiến đang chờ. Nạp telegram.js lúc dùng vì telegram.js cũng gọi ngược vào file này.
async function guiCauHoiTelegram(env, toChucId) {
  try {
    await (await import('./telegram.js')).guiCauHoiMoi(env, toChucId);
  } catch (e) {
    console.error('Gửi ô hỏi ý kiến lỗi', e);
  }
}

// Tin nhắn trực tiếp (Telegram, dịch vụ ngoài): đi qua cùng lõi AI như tin Zalo nhưng không nằm trong hộp tin.
// Trả { tat: true } nếu người dùng đã tắt khâu tách việc, hoặc { viec: [...] } (rỗng nếu AI không thấy việc nào).
export async function xuLyVanBanTrucTiep(env, toChucId, { nguon, nguoi_gui: nguoiGui, noi_dung: noiDung }) {
  if (!(await docLuong(env, toChucId)).bat['tach-viec']) return { tat: true };
  const bayGio = new Date().toISOString();
  const tin = [{ id: null, nguon, nguoi_gui: nguoiGui || 'Tôi', nhom: null, tieu_de: null, noi_dung: String(noiDung || '').slice(0, 3000), thoi_diem: bayGio }];
  const { viec, soCauHoi } = await chayLoTin(env, toChucId, tin, bayGio);
  // Tin từ Telegram thì phần Telegram tự gửi ô hỏi sau khi trả lời kết quả, để đúng thứ tự.
  if (soCauHoi && nguon !== 'telegram') await guiCauHoiTelegram(env, toChucId);
  return { viec, co_cau_hoi: soCauHoi > 0 };
}
