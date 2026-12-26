// Ba bước máy tự làm rồi báo (người dùng quyết 26/12/2026): xếp dự án khi tạo việc, gộp tin vào việc đã có, đóng việc khi chính người nhờ xác nhận.
// Mỗi lần làm là một dòng của de_xuat_tro_ly: khóa mở đầu "may:", trạng thái "duyet", xu_ly_qua "may", giá trị cũ nằm trong du_lieu.
// Báo ở tin mỗi giờ (tác vụ bao-viec-moi) và trang Trợ lý. Nút Hoàn tác chạy ở src/de-xuat-tro-ly.js, khi đó dòng thành "bo".
// Tệp này không import viec.js và de-xuat-tro-ly.js, vì hai tệp đó dùng nó.
import { tenHien } from './nguoi.js';
import { ngayNgan } from './viec-tre.js';

// --- Câu xác nhận của người nhờ -------------------------------------------
// Chỉ tính khi cả tin là lời xác nhận kèm lời chào, cảm ơn, chữ ký: thêm một ý khác ("còn danh sách K35 anh gửi nốt") là chưa rõ.
// "Xong rồi" một mình thì không tính, vì người ta hay nói về phần việc của chính họ ("em xong rồi ạ, anh xem giúp em").
const AI_DO = '(?:em|e|anh|a|chị|c|cô|thầy|bác|chú|cháu|mình|tôi|tớ)';
const CHU_NGU = `(?:(?:bên |phòng |team )?${AI_DO} )?`;
const DUOC = '(?: (?:được|đc|dc)(?: đủ| đầy đủ)?| đủ| đầy đủ)';
const VAT = `(?: (?:file|tệp|tài liệu|danh sách|báo cáo|hồ sơ|link|đường dẫn|công văn|hợp đồng|quyết định|giấy tờ|tiền|chứng nhận|chứng chỉ|ảnh|số liệu|dữ liệu|tài khoản|mật khẩu|bản (?:cứng|mềm|scan|ký|in|word|pdf))(?: của ${AI_DO}| ${AI_DO} gửi)?)?`;
const DUOI = `(?: (?:ạ|nhé|nha|nhá|rồi|${AI_DO}))*`; // không lặp chữ đã có trong AI_DO, nếu không chuỗi "a a a" chạy rất lâu
const XONG = '(?:(?:việc|vụ|cái) (?:này|đó|đấy|ấy|kia) (?:đã |là |coi như )?|(?:thế|vậy|như vậy|như thế) là )xong(?: rồi)?';
const KIEU = [
  ['nhan', `${CHU_NGU}(?:đã nhận${DUOC}${VAT}(?: rồi)?|nhận${DUOC}${VAT} rồi)`],
  ['nhan', '(?:(?:thế|vậy|như vậy) là )?(?:đã |có )?(?:đủ|đầy đủ) rồi'],
  ['thay', `${CHU_NGU}(?:đã )?(?:thấy|(?:xem|mở|vào|tải|dùng|đăng nhập|truy cập)(?: được| đc| dc))${VAT} rồi`],
  ['xong', XONG],
].map(([loai, mau]) => [loai, new RegExp(`^${mau}${DUOI}$`, 'u')]);
const CAM_ON_CUOI = new RegExp(` (?:${AI_DO} )?(?:xin )?(?:cảm ơn|cám ơn|thanks|thank you|tks)(?: (?:${AI_DO}|nhiều|ạ|nhé|nha))*$`, 'u');
const TU_LICH_SU = new Set('dạ vâng ok oke okie okay à ạ nhé nha em e anh a chị c cô thầy bác chú cháu mình tôi tớ xin rất nhiều cảm cám ơn thanks thank you tks chào được đc rồi'.split(' '));
const LOI_CHAO = /^(?:dear|hi|hello|kính gửi|kính thưa|thưa|chào|em chào)(?: \S+){1,6}$|^\S+(?: \S+){0,3} (?:thân|thân mến|mến|ơi)$/u;
const HET_THU = /^(?:thân|thân mến|thân ái|trân trọng|trân trọng cảm ơn|trân trọng và cảm ơn|trân trọng kính chào|kính thư|best regards|kind regards|regards)$/u;
const TRICH_THU = /\n[ \t]*(?:-- ?\n|>|[_-]{5,}|(?:Vào|On|From|Từ)[ :][^\n]{0,200}(?:\n[^\n]{0,200}){0,2}?(?:đã viết|wrote|@))/u;

export function cauXacNhan(noiDung) {
  const chu = String(noiDung || '').slice(0, 4000).normalize('NFC').replace(/\r/g, '').split(TRICH_THU)[0];
  if (chu.length > 500 || chu.includes('?')) return null;
  let ra = null;
  for (const [i, doan] of chu.split(/[.!;,\n]+/).map((x) => x.trim()).filter(Boolean).entries()) {
    const c = doan.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (HET_THU.test(c)) break; // từ đây là chữ ký
    if (c.split(' ').every((t) => !t || TU_LICH_SU.has(t)) || (i === 0 && LOI_CHAO.test(c))) continue;
    const loai = KIEU.find(([, mau]) => mau.test(c.replace(/^(?:(?:dạ|vâng|ok|oke|okie|à|\S+ ơi) )+/u, '').replace(CAM_ON_CUOI, '')))?.[0];
    if (!loai || ra) return null;
    ra = { cau: doan, loai };
  }
  return ra;
}

// Tin chỉ có lời chào, cảm ơn, "ok" hoặc là nhãn dán: đứng sau câu xác nhận thì không nói thêm việc gì.
export const chiLichSu = (chu) => /^\[chat\.sticker\]/.test(String(chu)) || String(chu ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}?]+/u).every((t) => !t || TU_LICH_SU.has(t));

// "Nhận được rồi" chỉ nói về việc gửi, trả, báo; "vào được rồi", "thấy rồi" nói thêm về việc mở quyền, sửa lỗi. Việc rà soát, theo dõi thì không.
const VIEC_GUI = /^(?:gửi|gởi|chuyển|cấp|cung cấp|đưa|trả|nộp|bàn giao|chia sẻ|phản hồi|báo|thông báo|nhắn)(?!\p{L})|(?<!\p{L})(?:rồi|và) (?:gửi|chuyển|trả|báo)(?!\p{L})/u;
const VIEC_MO = /^(?:mở|tạo|sửa|xử lý|khắc phục|hỗ trợ|kiểm tra|đổi|thêm|cài|cập nhật|khôi phục|bật|phân quyền)(?!\p{L})/u;
export function hopTenViec(loai, tieuDe) {
  const ten = String(tieuDe || '').normalize('NFC').toLowerCase().replace(/^(?:\s*\[[^\]]*\])+/, '').trim();
  return loai === 'xong' || VIEC_GUI.test(ten) || (loai === 'thay' && VIEC_MO.test(ten));
}

// --- Ghi việc máy đã làm ---------------------------------------------------
export const LA_MAY = "khoa LIKE 'may:%'"; // điều kiện SQL trên de_xuat_tro_ly
// Việc v đang xong là do máy đóng, chưa hoàn tác (?1: tổ chức). Người dùng mở lại rồi tự bấm xong thì giờ xong đã khác.
export const MAY_DA_DONG = "(v.id, v.xong_luc) IN (SELECT json_extract(du_lieu, '$.viec_id'), json_extract(du_lieu, '$.xong_luc') FROM de_xuat_tro_ly WHERE to_chuc_id = ?1 AND khoa LIKE 'may:dong:%' AND trang_thai = 'duyet')";
// Việc v do người dùng bấm Hoàn tác một lần gộp mà có: cùng tin, cùng tên với việc đã gộp.
export const TACH_TU_GOP = "EXISTS (SELECT 1 FROM de_xuat_tro_ly g WHERE g.to_chuc_id = v.to_chuc_id AND g.khoa LIKE 'may:gop:%' AND json_extract(g.du_lieu, '$.tin_nhan_id') = v.tin_nhan_id AND json_extract(g.du_lieu, '$.moi.tieu_de') = v.tieu_de)";
export const VI_SAO_DU_AN = { ten: 'tin nêu tên dự án', cuoc: 'theo cuộc trò chuyện', ai: 'AI đoán, anh xem lại' };

// Một dòng cho mỗi lần làm (mã ngẫu nhiên trong khóa), nên đóng, hoàn tác rồi đóng lại vẫn có hai dòng. dieuKien: điều kiện SQL trên việc, sai thì không ghi.
function cauGhiMay(env, tc, { loai, viecId, tieuDe, duLieu }, luc, dieuKien = '1') {
  return env.CSDL.prepare(
    `INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc, xu_ly_luc, xu_ly_qua)
     SELECT ?1, ?2, ?3, ?4, ?5, 'duyet', ?6, ?6, 'may' FROM viec WHERE id = ?7 AND to_chuc_id = ?1 AND ${dieuKien}`,
  ).bind(tc, loai, tieuDe, JSON.stringify({ viec_id: viecId, ...duLieu }), `may:${loai.slice(4)}:${viecId}:${crypto.randomUUID().slice(0, 8)}`, luc, viecId);
}

export async function ghiMayXepDuAn(env, tc, viecId, tieuDe, duAnId, cach) {
  const da = await env.CSDL.prepare('SELECT ten FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(duAnId, tc).first();
  if (da) await cauGhiMay(env, tc, { loai: 'may_xep_du_an', viecId, tieuDe: `Xếp "${tieuDe}" vào dự án ${da.ten} (${VI_SAO_DU_AN[cach]})`, duLieu: { viec: tieuDe, du_an_id: duAnId, du_an: da.ten, cach } }, new Date().toISOString()).run();
}

// Hạn, giờ, buổi và dấu hạn chót của một việc: [hạn, giờ, buổi, có dòng "[Hạn chót]"].
export async function docLuc(env, tc, viecId) {
  const v = await env.CSDL.prepare("SELECT han_ngay, gio_hen, buoi, COALESCE(ghi_chu, '') LIKE '%[Hạn chót]%' AS han_chot FROM viec WHERE id = ?1 AND to_chuc_id = ?2").bind(viecId, tc).first();
  return v && [v.han_ngay, v.gio_hen, v.buoi, v.han_chot];
}
const chuLuc = ([han, gio, buoi]) => (han ? [gio || { sang: 'sáng', chieu: 'chiều', ca_ngay: 'cả ngày' }[buoi], ngayNgan(han)].filter(Boolean).join(' ') : '');

// trung: việc giữ lại, đọc trước khi gộp. viec: việc đáng lẽ được tạo, giữ đủ để tạo lại khi hoàn tác. Tin này làm đổi hạn, giờ hay dòng hạn chót của việc
// giữ lại thì ghi cả giá trị trước (cu) và sau (da_doi) để hoàn tác, và nêu giờ cũ, giờ mới ở dòng báo để người dùng có căn cứ mà bấm.
export async function ghiMayGop(env, tc, trung, viec, { nguoi, tinNhanId, duAnId, duAnCach, nguon }) {
  const ten = nguoi === 'Tôi' ? 'anh' : tenHien(nguoi) || 'không rõ';
  const cu = [trung.han_ngay, trung.gio_hen, trung.buoi, trung.han_chot];
  const daDoi = await docLuc(env, tc, trung.id);
  const [tu, sang] = [chuLuc(cu), chuLuc(daDoi)];
  const doiLuc = !sang || tu === sang ? '' : tu ? `, đổi từ ${tu} sang ${sang}` : `, đặt hạn ${sang}`;
  const moi = Object.fromEntries(['tieu_de', 'ghi_chu', 'han_ngay', 'gio_hen', 'buoi', 'nhom', 'uu_tien', 'han_chot'].filter((c) => viec[c]).map((c) => [c, viec[c]]));
  await cauGhiMay(env, tc, {
    loai: 'may_gop', viecId: trung.id,
    tieuDe: trung.trang_thai === 'xong' ? `Không thêm việc từ tin của ${ten}, vì "${trung.tieu_de}" vừa xong` : `Gộp tin của ${ten} vào việc "${trung.tieu_de}"${doiLuc}`,
    duLieu: { viec: trung.tieu_de, moi, tin_nhan_id: tinNhanId, du_an_id: duAnId, du_an_cach: duAnCach, nguon, ...(cu.join() === daDoi.join() ? {} : { cu, da_doi: daDoi }) },
  }, new Date().toISOString()).run();
}

// Đóng việc theo câu xác nhận. Ba lệnh cùng lô: dòng để báo và hoàn tác, lịch sử việc, rồi mới đổi trạng thái; việc đã đóng thì không lệnh nào ghi gì.
// dong: dòng tiến độ vừa ghi vào ghi chú, đổi câu gợi ý thành "máy đã đóng việc" cùng lúc đóng để ghi chú không nói sai khi đóng lỗi.
export const GOI_Y_DONG = ' (có vẻ đã đủ, anh xem rồi đóng việc)';
export const DA_DONG = ' (máy đã đóng việc)';
export async function dongViecMay(env, tc, viec, tin, cau, dong = '') {
  const luc = new Date().toISOString();
  const nguoi = tenHien(tin.nguoi_gui);
  const loiHo = `${nguoi} ${tin.nguon === 'gmail' ? 'viết' : 'nhắn'} "${cau}"`;
  await env.CSDL.batch([
    cauGhiMay(env, tc, { loai: 'may_dong', viecId: viec.id, tieuDe: `Đóng "${viec.tieu_de}": ${loiHo}`, duLieu: { viec: viec.tieu_de, cau, nguoi, tin_nhan_id: tin.id, xong_luc: luc } }, luc, "trang_thai = 'mo'"),
    env.CSDL.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, tin_nhan_id, luc) SELECT to_chuc_id, id, 'xong', ?3, ?4, ?5 FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'")
      .bind(viec.id, tc, `Máy đóng việc: ${loiHo}`, tin.id, luc),
    env.CSDL.prepare("UPDATE viec SET trang_thai = 'xong', xong_luc = ?3, cap_nhat_luc = ?3, ghi_chu = replace(ghi_chu, ?4, ?5) WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(viec.id, tc, luc, dong, dong.replace(GOI_Y_DONG, DA_DONG)),
  ]);
}
