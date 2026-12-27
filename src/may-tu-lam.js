// Ba bước máy tự làm rồi báo (người dùng quyết 26/12/2026): xếp dự án khi tạo việc, gộp tin vào việc đã có, đóng việc khi chính người nhờ xác nhận.
// Mỗi lần làm là một dòng của de_xuat_tro_ly: khóa mở đầu "may:", trạng thái "duyet", xu_ly_qua "may", giá trị cũ nằm trong du_lieu.
// Báo ở tin mỗi giờ (tác vụ bao-viec-moi) và trang Trợ lý. Nút Hoàn tác chạy ở src/de-xuat-tro-ly.js, khi đó dòng thành "bo".
// Tệp này không import viec.js và de-xuat-tro-ly.js, vì hai tệp đó dùng nó.
import { chuMoi } from './ngay-viet.js';
import { tenHien } from './nguoi.js';
import { chuanHoa } from './tien-ich.js';
import { ngayNgan } from './viec-tre.js';

// --- Câu xác nhận của người nhờ -------------------------------------------
// Chỉ tính khi cả tin là lời xác nhận kèm lời chào, cảm ơn, chữ ký: thêm một ý khác ("còn danh sách K35 anh gửi nốt") là chưa rõ.
// "Xong rồi" một mình thì không tính, vì người ta hay nói về phần việc của chính họ ("em xong rồi ạ, anh xem giúp em").
const AI_DO = '(?:em|e|anh|a|chị|c|cô|thầy|bác|chú|cháu|mình|tôi|tớ)';
// Người nói "ạ" gọi người nghe là "anh", "chị", "thầy": "Anh nhận được file rồi ạ" không phải lời của người đã nhận. "Cô nhận được rồi em ạ" vẫn là lời của cô.
const NGUOI_NOI = `(?!(?:anh|a|chị|c|cô|thầy|bác|chú) .*(?<! (?:em|cháu)) (?:ạ|a)$)(?:bên |phòng |team )?${AI_DO} `;
const CHU_NGU = `(?:${NGUOI_NOI})?`;
const DUOC = '(?: (?:được|đc|dc)(?: đủ| đầy đủ)?| đủ| đầy đủ)';
const VAT_CHUNG = 'file|tệp|tài liệu|link|đường dẫn'; // gọi chung, không cho biết là món nào
const DANG_BAN = 'bản (?:cứng|mềm|scan|ký|in|word|pdf)';
const VAT = `${VAT_CHUNG}|danh sách|báo cáo|hồ sơ|công văn|hợp đồng|quyết định|giấy tờ|tiền|chứng nhận|chứng chỉ|ảnh|số liệu|dữ liệu|tài khoản|mật khẩu|${DANG_BAN}`;
const VAT_LA = '\\S+(?: \\S+){1,9}?'; // cụm bất kỳ từ hai chữ, chữ đơn dễ nằm lọt trong tên một món khác ("sách" trong "danh mục sách")
const DUOI = `(?: (?:ạ|nhé|nha|nhá|rồi|${AI_DO}))*`; // không lặp chữ đã có trong AI_DO, nếu không chuỗi "a a a" chạy rất lâu
const XONG = '(?:(?:việc|vụ|cái) (?:này|đó|đấy|ấy) (?:đã |là |coi như )?|(?:thế|vậy|như vậy|như thế) là )xong(?: rồi)?'; // "việc kia" là việc khác
const coVat = (ds) => ` (${ds})(?: của ${AI_DO}| ${AI_DO} gửi)?`;
const nhanVat = (vat) => `(?:đã nhận${DUOC}${vat}(?: rồi)?|nhận${DUOC}${vat} rồi)`;
const KIEU = [
  ['nhan', `${CHU_NGU}${nhanVat(`(?:${coVat(VAT)})?`)}`],
  ['nhan', '(?:(?:thế|vậy|như vậy) là )?(?:đã |có )?(?:đủ|đầy đủ) rồi'],
  ['thay', `${CHU_NGU}(?:đã )?(?:thấy|(?:xem|mở|vào|tải|dùng|đăng nhập|truy cập)(?: được| đc| dc))(?:${coVat(VAT)})? rồi`],
  ['xong', XONG],
  ['nhan', `${CHU_NGU}${nhanVat(coVat(VAT_LA))}`, 'la'],
  ['nhan', `(${VAT_LA}) ${NGUOI_NOI}${nhanVat('')}`, 'la'],
].map(([loai, mau, la]) => ({ loai, mau: new RegExp(`^${mau}${DUOI}$`, 'u'), la }));
const CAM_ON_CUOI = new RegExp(` (?:${AI_DO} )?(?:xin )?(?:cảm ơn|cám ơn|thanks|thank you|tks)(?: (?:${AI_DO}|nhiều|ạ|nhé|nha))*$`, 'u');
const tapChu = (chu) => new Set(chu.split(' '));
const TU_LICH_SU = tapChu('dạ vâng ok oke okie okay à ạ nhé nha em e anh a chị c cô thầy bác chú cháu mình tôi tớ xin rất nhiều cảm cám ơn thanks thank you tks chào được đc rồi');
const TU_CHAO = tapChu('dear hi hello kính gửi thưa quý các bạn cả nhà mọi người thân mến ơi');
const LOI_CHAO = /^(?:dear|hi|hello|kính gửi|kính thưa|thưa|chào|em chào)(?: \S+){1,6}$|^\S+(?: \S+){0,3} (?:thân|thân mến|mến|ơi)$/iu;
const NOI_THEM = /(?<!\p{L})(?:thiếu|chưa|cần|gửi|sửa|lỗi|giúp|bổ sung|còn|lại|thêm|nốt|không|ko|sai|hỏng|mất|nhầm|mờ)(?!\p{L})/iu;
const VIET_HOA = /^\p{Lu}/u;
// Lời chào mở đầu chỉ gồm chữ chào, xưng hô và tên: một chữ, các chữ viết hoa, hoặc tên đơn vị sau "Kính gửi". Ngoài ra là đã nói sang việc ("Thưa thầy còn
// thiếu chữ ký ạ").
function laLoiChao(doan) {
  if (!LOI_CHAO.test(doan)) return false;
  const ten = doan.split(' ').filter((t) => !TU_LICH_SU.has(t.toLowerCase()) && !TU_CHAO.has(t.toLowerCase()));
  return !NOI_THEM.test(ten.join(' ')) && (ten.length < 2 || ten.every((t) => VIET_HOA.test(t)) || /^kính gửi/i.test(doan));
}
// Từ lời kết thư trở xuống chỉ được là chữ ký: tên, số, địa chỉ thư, hoặc dòng mở đầu bằng đơn vị, chức danh. Dòng khác là lời nói thêm ("TB: hợp đồng thiếu
// trang 3").
const KET_THU = /(?:(?:^|[.!;,\n])[ \t]*(?:thân|thân mến|thân ái|trân trọng|trân trọng cảm ơn|trân trọng và cảm ơn|trân trọng kính chào|kính thư|best regards|kind regards|regards)|\n--)[ \t]*(?=[.!;,\n]|$)/iu;
const DON_VI = /^(?:Phòng|Ban|Khoa|Tổ|Bộ môn|Trung tâm|Trường|Viện|Thư viện|Công ty|Chi nhánh|Giám đốc|Phó|Trưởng|Chuyên viên|Giảng viên|Nhân viên|Kế toán|Điện thoại|Di động|Địa chỉ)(?:$|:| (?:phòng |khoa |ban )?[\p{Lu}\d])/u;
const GUI_TU_MAY = /^(?:sent from my|(?:đã|được) gửi từ (?:iphone|ipad|điện thoại|samsung|outlook|yahoo))(?!\p{L})/iu;
function laChuKy(dong) {
  const tu = dong.trim().split(/\s+/);
  const toanTen = tu.every((t) => !/^\p{Ll}+[^\p{L}\p{N}]*$/u.test(t)); // không có chữ thường nào: "Trần Thị Lan", "ĐT: 0900 000 000", "Lan - lan@vidu.vn"
  return GUI_TU_MAY.test(dong.trim()) || (!NOI_THEM.test(dong) && (toanTen || (DON_VI.test(dong.trim()) && !tu.some((t) => TU_LICH_SU.has(t)))));
}

// Trả { cau, loai } và vat khi câu nêu một món cụ thể. vatLa: nhận cả món ngoài danh sách VAT, chỉ dùng khi sau đó đối chiếu vat với tên việc (hopTenViec),
// vì "phần đầu", "yêu cầu của anh" cũng lọt. tieuDe: tiêu đề thư, vì phần được chuyển tiếp trong thư "Fwd:" cũng là lời nhắn.
export function cauXacNhan(noiDung, { nguon = 'gmail', tieuDe = '', vatLa = false } = {}) {
  const chu = chuMoi({ nguon, tieu_de: tieuDe, noi_dung: String(noiDung || '').slice(0, 4000).normalize('NFC').replace(/\r/g, '') }).split('\n').filter((d) => !/^\s*(?:>|[_-]{5,})/.test(d)).join('\n');
  if (chu.length > 500 || chu.includes('?')) return null;
  const [than, ...ky] = chu.split(KET_THU);
  if (!ky.join('\n').split('\n').every(laChuKy)) return null;
  let ra = null;
  for (const [i, doan] of than.split(/[.!;,\n]+/).map((x) => x.trim()).filter(Boolean).entries()) {
    const goc = doan.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    const c = goc.toLowerCase();
    if (c.split(' ').every((t) => !t || TU_LICH_SU.has(t)) || (i === 0 && laLoiChao(goc))) continue;
    const cau = c.replace(/^(?:(?:dạ|vâng|ok|oke|okie|à|\S+ ơi) )+/u, '').replace(CAM_ON_CUOI, '');
    const k = KIEU.find((x) => (vatLa || !x.la) && x.mau.test(cau));
    if (!k || ra) return null;
    const vat = k.mau.exec(cau).slice(1).find((x) => x && !VAT_CHUNG.split('|').includes(x));
    ra = { cau: doan, loai: k.loai, ...(vat && { vat }) };
  }
  return ra;
}

// Tin chỉ có lời chào, cảm ơn, "ok" hoặc là nhãn dán: đứng sau câu xác nhận thì không nói thêm việc gì.
export const chiLichSu = (chu) => /^\[chat\.sticker\]/.test(String(chu)) || String(chu ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}?]+/u).every((t) => !t || TU_LICH_SU.has(t));

// "Nhận được rồi" chỉ nói về việc gửi, trả, báo; "vào được rồi", "thấy rồi" nói thêm về việc mở quyền, sửa lỗi. Việc rà soát, kiểm tra, cập nhật, theo dõi thì
// không: mới mở được tệp chưa phải là việc đã làm. Gửi xong còn bước nữa ("Gửi danh mục cho cô Hoa duyệt rồi đặt mua") cũng không.
const GUI = 'gửi|gởi|chuyển|cấp|cung cấp|đưa|trả|nộp|bàn giao|chia sẻ|phản hồi|báo|thông báo|nhắn';
const MO = 'mở|tạo|sửa|xử lý|khắc phục|hỗ trợ|đổi|thêm|cài|khôi phục|bật|phân quyền';
const GUI_SAU = '(?:gửi|chuyển|trả|báo(?! (?:cáo|giá)))(?!\\p{L})'; // "và báo cô Hoa" là gửi đi, "và báo cáo", "và báo giá" là thêm một món
const VIEC_GUI = new RegExp(`^(?:${GUI}|(?!(?:${GUI})(?!\\p{L})).*(?<!\\p{L})(?:rồi|và) ${GUI_SAU})(?!\\p{L}|.*(?<!\\p{L})(?:rồi|sau đó)(?!\\p{L}))`, 'u');
const VIEC_MO = new RegExp(`^(?:${MO})(?!\\p{L})`, 'u');
const NHIEU_MON = new RegExp(`[,;&+]|(?<!\\p{L})(?:và(?! ${GUI_SAU})|kèm|cùng)(?!\\p{L})`, 'u');
// Câu có nêu món đồ thì đó phải là món việc ấy gửi, và là món duy nhất. Món được gửi đứng đầu cụm sau động từ, trước nó chỉ có "lại", người nhận, "file", "bản
// sửa": "Gửi góp ý báo cáo" là gửi góp ý, "Nhắn cô Hoa gửi báo cáo" là cô Hoa gửi. Riêng "bản cứng", "bản scan" là dạng của món đứng trước nó.
const XUNG_HO = tapChu('anh chị em cô thầy bác chú cháu ông bà bạn sếp mình tôi');
const TRUOC_MON = new RegExp(`^ (?:.* (?:rồi|và) )?(?:${GUI}|${MO}|soạn|làm|lập|viết|in|photo|ký|hoàn thiện|chuẩn bị|tổng hợp|rà soát|kiểm tra)`
  + `(?: (?:lại|nốt|thêm|gấp|ngay|giúp|cho|${[...XUNG_HO].join('|')}|bộ|file|tệp|bản(?: (?:sửa|mới|cuối|nháp|cứng|mềm|scan|ký|in))?|\\p{Lu}\\S*))* $`, 'u');
const LA_DANG_BAN = new RegExp(`^${DANG_BAN}$`, 'u');
// Chỉ còn chữ và số để tìm cụm từ, và một kiểu đặt dấu: "khóa", "khoá" là hai kiểu gõ của một chữ.
const gonChu = (chu) => ` ${chu.normalize('NFD').replace(/([ou])([\u0300\u0301\u0303\u0309\u0323])([aey])/giu, '$1$3$2').normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;
function laMonGui(tieuDe, vat) {
  const ten = gonChu(tieuDe);
  const dau = ten.toLowerCase().indexOf(gonChu(vat));
  return dau >= 0 && (LA_DANG_BAN.test(vat) || TRUOC_MON.test(ten.slice(0, dau + 1)));
}
const tenGon = (tieuDe) => String(tieuDe || '').normalize('NFC').replace(/^(?:\s*\[[^\]]*\])+/, '').trim().replace(/^./u, (x) => x.toLowerCase());
// Câu xác nhận có thể đang nói về việc này. Xét rộng, vì còn dùng để đếm: từ hai việc cùng hợp thì máy không đoán. Chỗ nào chưa chắc thì để chuaChac chặn,
// không bớt ở đây: bớt một việc là việc còn lại thành duy nhất và bị đóng nhầm.
export function hopTenViec(loai, tieuDe, vat = '') {
  const goc = tenGon(tieuDe);
  const ten = goc.toLowerCase();
  if (vat && (!laMonGui(goc, vat) || NHIEU_MON.test(ten.replace(vat, '')))) return false;
  return loai === 'xong' || VIEC_GUI.test(ten) || (loai === 'thay' && VIEC_MO.test(ten));
}

// Hợp tên nhưng chưa đủ chắc để đóng: người ta mới có bản mềm ("nhận được file", "xem được rồi") mà việc là gửi bản giấy; hoặc mới mở được tệp mà việc là sửa,
// xử lý chính tài liệu đó ("Sửa hợp đồng" khác "Sửa lỗi đăng nhập").
const BAN_MEM = /(?<!\p{L})(?:file|tệp|link|đường dẫn|(?:xem|mở|tải|vào|truy cập) (?:được|đc|dc))(?!\p{L})/iu;
const BAN_GIAY = /bản (?:cứng|giấy|gốc)(?!\p{L})|(?<!văn )bản (?:in|chính)(?!\p{L})|hồ sơ giấy|dấu đỏ/u; // "văn bản chính thức" không phải bản chính
const SUA_TAI_LIEU = /^(?:tạo|sửa|xử lý|hỗ trợ|đổi|thêm)(?!\p{L})(?!.*(?<!\p{L})(?:lỗi|quyền|truy cập|đăng nhập|tài khoản|mật khẩu|link|đường dẫn|web|website|drive|phần mềm|ứng dụng|vào (?:nhóm|thư mục|hệ thống))(?!\p{L}))/u;
export function chuaChac(loai, tieuDe, cau) {
  const ten = tenGon(tieuDe).toLowerCase();
  return (BAN_MEM.test(cau) && BAN_GIAY.test(ten)) || (loai === 'thay' && !VIEC_GUI.test(ten) && SUA_TAI_LIEU.test(ten));
}

// Tên việc ghi người nhận không phải người đang nhắn: "Gửi hợp đồng cho chị Mai" mà Hoa nhắn "em nhận được rồi" thì Hoa chỉ nói được phần của mình.
// Sau "cho" phải là tên người nhắn, hoặc một chữ xưng hô đứng cuối ("gửi lại cho chị"); "cho cả lớp", "cho cô giáo chủ nhiệm" là người khác. Sau động từ gửi,
// báo thì chỉ xét khi có xưng hô kèm tên. "của chị Lan" là chủ món đồ, không phải người nhận. Sau tên người nhận còn "và", "rồi" thì còn người khác ("và các
// tổ") hoặc còn bước khác ("và đặt lịch họp").
const TRUOC_TEN = tapChu('cho giúp hộ gửi gởi báo nhắn lời hồi chuyển trả đưa nộp và'); // "lời", "hồi": trả lời, phản hồi
export function nguoiNhanKhac(tieuDe, nguoiGui) {
  const gui = (tenHien(nguoiGui) || String(nguoiGui || '')).toLowerCase();
  const tenGui = new Set(gui.split(/[^\p{L}\p{N}]+/u));
  const laNguoiGui = (ten) => tenGui.has(/^[\x20-\x7e]*$/.test(gui) ? chuanHoa(ten) : ten.toLowerCase()); // người nhắn để tên không dấu thì so không dấu
  const tu = String(tieuDe || '').normalize('NFC').replace(/[,;&+]|(?<!\p{L})(?:rồi|sau đó)(?!\p{L})/gu, ' và ').replace(/[^\p{L}\p{N}\s]+/gu, ' . ').trim().split(/\s+/);
  return tu.some((t, i) => {
    const noi = t.toLowerCase();
    if (!TRUOC_TEN.has(noi)) return false;
    const coXung = XUNG_HO.has(tu[i + 1]);
    const dau = i + 1 + Number(coXung);
    let het = dau;
    while (VIET_HOA.test(tu[het] || '')) het++;
    if (het > dau) return laNguoiGui(tu[het - 1]) ? tu.slice(het).includes('và') : coXung || noi === 'cho'; // tên gọi đứng cuối: "anh Nguyễn Văn Bình"
    return noi === 'cho' && !(coXung && [undefined, '.'].includes(tu[het]));
  });
}

// --- Ghi việc máy đã làm ---------------------------------------------------
export const LA_MAY = "khoa LIKE 'may:%'"; // điều kiện SQL trên de_xuat_tro_ly
// Việc v đang xong là do máy đóng (?1: tổ chức). Đã hoàn tác, hay người dùng mở lại rồi tự bấm xong, thì giờ xong đã khác.
export const MAY_DA_DONG = "(v.id, v.xong_luc) IN (SELECT json_extract(du_lieu, '$.viec_id'), json_extract(du_lieu, '$.xong_luc') FROM de_xuat_tro_ly WHERE to_chuc_id = ?1 AND khoa LIKE 'may:dong:%')";
// Việc v đang gộp lời nhờ của người khác, chưa hoàn tác.
export const DANG_GOP = "EXISTS (SELECT 1 FROM de_xuat_tro_ly g WHERE g.to_chuc_id = v.to_chuc_id AND g.khoa LIKE 'may:gop:' || v.id || ':%' AND g.trang_thai <> 'bo')";
// Dòng gộp g ghi đúng việc v: cùng tin, tên, ngày, giờ hay buổi. Một tin có thể nêu hai buổi cùng tên ("họp khoa 9h và 14h").
export const LA_VIEC_DA_GOP = "json_extract(g.du_lieu, '$.tin_nhan_id') = v.tin_nhan_id AND json_extract(g.du_lieu, '$.moi.tieu_de') = v.tieu_de AND json_extract(g.du_lieu, '$.moi.han_ngay') IS v.han_ngay"
  + " AND COALESCE(json_extract(g.du_lieu, '$.moi.gio_hen'), json_extract(g.du_lieu, '$.moi.buoi')) IS COALESCE(v.gio_hen, v.buoi)";
// Việc v do người dùng bấm Hoàn tác một lần gộp mà có.
export const TACH_TU_GOP = `EXISTS (SELECT 1 FROM de_xuat_tro_ly g WHERE g.to_chuc_id = v.to_chuc_id AND g.khoa LIKE 'may:gop:%' AND ${LA_VIEC_DA_GOP})`;
export const VI_SAO_DU_AN = { ten: 'tin nêu tên dự án', cuoc: 'theo cuộc trò chuyện', nhom: 'theo tên nhóm hoặc người gửi', ai: 'AI đoán, anh xem lại' };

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

// Việc chưa tạo: giữ đủ để tạo được sau này.
const gonViec = (v) => Object.fromEntries(['tieu_de', 'ghi_chu', 'han_ngay', 'gio_hen', 'buoi', 'nhom', 'uu_tien', 'han_chot'].filter((c) => v[c]).map((c) => [c, v[c]]));

// trung: việc giữ lại, đọc trước khi gộp. viec: việc đáng lẽ được tạo, giữ đủ để tạo lại khi hoàn tác. Tin này làm đổi hạn, giờ hay dòng hạn chót của việc
// giữ lại thì ghi cả giá trị trước (cu) và sau (da_doi) để hoàn tác, và nêu giờ cũ, giờ mới ở dòng báo để người dùng có căn cứ mà bấm.
export async function ghiMayGop(env, tc, trung, viec, { nguoi, tinNhanId, duAnId, duAnCach, nguon }) {
  const ten = nguoi === 'Tôi' ? 'anh' : tenHien(nguoi) || 'không rõ';
  const cu = [trung.han_ngay, trung.gio_hen, trung.buoi, trung.han_chot];
  const daDoi = await docLuc(env, tc, trung.id);
  const [tu, sang] = [chuLuc(cu), chuLuc(daDoi)];
  const doiLuc = !sang || tu === sang ? '' : tu ? `, đổi từ ${tu} sang ${sang}` : `, đặt hạn ${sang}`;
  await cauGhiMay(env, tc, {
    loai: 'may_gop', viecId: trung.id,
    tieuDe: trung.trang_thai === 'xong' ? `Không thêm việc từ tin của ${ten}, vì "${trung.tieu_de}" vừa xong` : `Gộp tin của ${ten} vào việc "${trung.tieu_de}"${doiLuc}`,
    duLieu: { viec: trung.tieu_de, moi: gonViec(viec), tin_nhan_id: tinNhanId, du_an_id: duAnId, du_an_cach: duAnCach, nguon, ...(cu.join() === daDoi.join() ? {} : { cu, da_doi: daDoi }) },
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

// Lời nhờ giữa những người khác: một dòng riêng, không thành việc của người dùng (mục "Của người khác", người dùng chọn 27/12/2026).
// duLieu: { moi, nguoi_lam, nguoi_nho, can_cu, tin_nhan_id, cuoc, chua_chac... }. moi đủ để tạo việc khi bấm "Của tôi"; chua_chac: có thể là việc của người dùng
// mà máy không hỏi (hết chỗ, hay tên gần giống việc đã hỏi, đang mở). laCu(duLieu, daNhan): dòng cũ của cùng cuộc trò chuyện nói về chính lời nhờ này; khi đó chỉ ghi ngày
// giờ mới vào dòng cũ, không báo lại, trừ khi nay mới thành chưa chắc. Trả false khi người dùng đã nhận dòng cũ về mình: lần nhắc này cũng là việc của họ.
export const NGAY_NGUOI_KHAC = 30;
export const LA_NGUOI_KHAC = "loai = 'may_nguoi_khac'";
export async function ghiMayNguoiKhac(env, tc, duLieu, laCu, luc = new Date().toISOString()) {
  const { results } = await env.CSDL.prepare(`SELECT id, trang_thai, du_lieu FROM de_xuat_tro_ly WHERE to_chuc_id = ?1 AND ${LA_NGUOI_KHAC} AND xu_ly_luc >= ?2 AND json_extract(du_lieu, '$.cuoc') = ?3 ORDER BY id DESC`)
    .bind(tc, new Date(Date.parse(luc) - NGAY_NGUOI_KHAC * 86400000).toISOString(), duLieu.cuoc).all();
  const moi = gonViec(duLieu.moi);
  const ds = results.map((r) => ({ ...r, du_lieu: JSON.parse(r.du_lieu) })).filter((r) => laCu(r.du_lieu, r.trang_thai !== 'duyet'));
  const cu = ds.find((r) => chuanHoa(r.du_lieu.moi.tieu_de) === chuanHoa(moi.tieu_de)) || ds[0];
  if (!cu) {
    await env.CSDL.prepare("INSERT INTO de_xuat_tro_ly (to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc, xu_ly_luc, xu_ly_qua) VALUES (?1, 'may_nguoi_khac', ?2, ?3, ?4, 'duyet', ?5, ?5, 'may')")
      .bind(tc, `${duLieu.nguoi_lam}: ${moi.tieu_de}`, JSON.stringify({ ...duLieu, moi }), `may:nguoi_khac:${duLieu.tin_nhan_id}:${crypto.randomUUID().slice(0, 8)}`, luc).run();
    return true;
  }
  if (cu.trang_thai !== 'duyet') {
    // Nhận rồi lại bỏ việc đó là bấm nhầm: dòng trở lại mục, không thì mỗi lần người ta nhắc lại có thêm một việc.
    const v = await env.CSDL.prepare('SELECT trang_thai FROM viec WHERE to_chuc_id = ?1 AND tin_nhan_id = ?2 AND tieu_de = ?3 ORDER BY id DESC LIMIT 1').bind(tc, cu.du_lieu.tin_nhan_id, cu.du_lieu.moi.tieu_de).first();
    if (v?.trang_thai !== 'huy') return false;
  }
  // Lời sau không nêu ngày giờ nào khác thì dòng giữ giờ và câu trích của chính nó.
  const doiLuc = ['han_ngay', 'gio_hen'].some((x) => moi[x] && moi[x] !== cu.du_lieu.moi[x]);
  const du = { ...cu.du_lieu, chua_chac: duLieu.chua_chac, ...(doiLuc ? { moi: { ...moi, tieu_de: cu.du_lieu.moi.tieu_de } } : {}) };
  await env.CSDL.prepare("UPDATE de_xuat_tro_ly SET du_lieu = ?3, xu_ly_luc = ?4, trang_thai = 'duyet', tao_luc = CASE WHEN ?5 THEN ?4 ELSE tao_luc END WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = ?6")
    .bind(cu.id, tc, JSON.stringify(du), luc, duLieu.chua_chac && !cu.du_lieu.chua_chac ? 1 : 0, cu.trang_thai).run();
  return true;
}
