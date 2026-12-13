// Bộ nhớ lâu dài của tổ chức: người, dự án, quyết định, sự thật cần nhớ.
// AI chỉ thêm hoặc cập nhật (gộp theo loại và tiêu đề); người dùng sửa, ghim, xóa ở trang Ghi nhớ.

import { docCaiDat, ghiCaiDat } from './hop-tin.js';
import { chuanHoa } from './tien-ich.js';
import { coBiMat } from './rao-chan-hoc.js';

export const LOAI_GHI_NHO = ['nguoi', 'du_an', 'quyet_dinh', 'su_that'];
export const TOI_DA_MOI_LUOT = 10;
const TOI_DA_DUA_VAO_AI = 30;
// Chỉ nạp vào lời nhắc mục đã đủ tin (0.6 trở lên) hoặc do người ghim/duyệt, và chưa hết hiệu lực hay hết hạn.
export const NGUONG_TIN_CAY = 0.6;
// Cột đưa cho AI. Mục đã gộp vào mục khác (thay_the_boi) không bao giờ được đọc.
export const COT_NHO = 'loai, tieu_de, noi_dung, ghim, ly_do, da_loai, nhan';
export const CON_DUNG = 'thay_the_boi IS NULL';

// Số thẻ, mật khẩu, mã OTP, số giấy tờ: không bao giờ được nhớ.
const SO_THE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const TU_NHAY_CAM = /\b(mat khau|password|passcode|otp|ma xac (nhan|thuc)|so (cmnd|cccd|ho chieu|tai khoan|the))\b/;
export const nhayCam = (chu) => SO_THE.test(chu) || TU_NHAY_CAM.test(chuanHoa(chu)) || coBiMat(chu); // coBiMat: NFKC, homoglyph, dấu phân cách, khóa API

// Làm sạch danh sách ghi nhớ do AI trả về: đúng loại, có chữ, bỏ mục nhạy cảm, tối đa 10 mục.
export function chuanHoaGhiNho(ds) {
  if (!Array.isArray(ds)) return [];
  const thay = new Set();
  const ra = [];
  for (const g of ds) {
    const loai = String(g?.loai || '').trim();
    const tieuDe = String(g?.tieu_de || '').trim().slice(0, 120);
    const noiDung = String(g?.noi_dung || '').trim().slice(0, 600);
    if (!LOAI_GHI_NHO.includes(loai) || !tieuDe || !noiDung) continue;
    const lyDo = String(g?.ly_do || '').trim().slice(0, 300) || null;
    const daLoai = String(g?.da_loai || '').trim().slice(0, 300) || null;
    if (nhayCam(`${tieuDe} ${noiDung} ${lyDo || ''} ${daLoai || ''}`)) continue;
    const khoa = `${loai}|${chuanHoa(tieuDe)}`;
    if (thay.has(khoa)) continue;
    thay.add(khoa);
    ra.push({ loai, tieu_de: tieuDe, noi_dung: noiDung, ...(lyDo ? { ly_do: lyDo } : {}), ...(daLoai ? { da_loai: daLoai } : {}) });
    if (ra.length >= TOI_DA_MOI_LUOT) break;
  }
  return ra;
}

// Thêm mới hoặc cập nhật theo (loại, tiêu đề). Mục người dùng đã ghim hoặc sửa tay thì AI không ghi đè.
export async function luuGhiNho(env, toChucId, ds, { tinNhanId = null, doTinCay = 'cao' } = {}) {
  const bayGio = new Date().toISOString();
  const so_tin = doTinCay === 'cao' ? 0.8 : 0.4;
  let so = 0;
  for (let g of ds) {
    let cu = await env.CSDL.prepare('SELECT id, noi_dung, tieu_de, ly_do, da_loai, thay_the_boi FROM ghi_nho WHERE to_chuc_id = ?1 AND loai = ?2 AND tieu_de = ?3').bind(toChucId, g.loai, g.tieu_de).first();
    // Tên này đã được người dùng gộp vào mục khác: điều mới đi vào mục đang giữ; vẫn là nội dung cũ đã bỏ thì thôi.
    for (let i = 0; cu?.thay_the_boi && i < 10; i++) {
      if (cu.noi_dung === g.noi_dung) { g = null; break; }
      cu = await env.CSDL.prepare('SELECT id, loai, noi_dung, tieu_de, ly_do, da_loai, thay_the_boi FROM ghi_nho WHERE id = ?1 AND to_chuc_id = ?2').bind(cu.thay_the_boi, toChucId).first();
      if (cu) g = { ...g, loai: cu.loai, tieu_de: cu.tieu_de };
    }
    if (!g) continue;
    const kq = await env.CSDL.prepare(
      `INSERT INTO ghi_nho (to_chuc_id, loai, tieu_de, noi_dung, tin_nhan_id, nguon, do_tin_cay, do_tin_cay_so, tao_luc, cap_nhat_luc, ly_do, da_loai)
       VALUES (?1, ?2, ?3, ?4, ?5, 'ai', ?6, ?8, ?7, ?7, ?9, ?10)
       ON CONFLICT (to_chuc_id, loai, tieu_de) DO UPDATE SET
         noi_dung = excluded.noi_dung, tin_nhan_id = excluded.tin_nhan_id, cap_nhat_luc = excluded.cap_nhat_luc,
         het_hieu_luc_luc = NULL,
         ly_do = CASE WHEN ghi_nho.noi_dung = excluded.noi_dung THEN COALESCE(excluded.ly_do, ghi_nho.ly_do) ELSE excluded.ly_do END,
         da_loai = CASE WHEN ghi_nho.noi_dung = excluded.noi_dung THEN COALESCE(excluded.da_loai, ghi_nho.da_loai) ELSE excluded.da_loai END,
         so_lan_thay = ghi_nho.so_lan_thay + CASE WHEN ghi_nho.noi_dung = excluded.noi_dung THEN 1 ELSE 0 END,
         do_tin_cay = CASE WHEN ghi_nho.noi_dung = excluded.noi_dung AND ghi_nho.so_lan_thay >= 2 THEN 'cao' ELSE excluded.do_tin_cay END,
         do_tin_cay_so = CASE WHEN ghi_nho.noi_dung = excluded.noi_dung AND ghi_nho.so_lan_thay >= 2 THEN 0.8 ELSE excluded.do_tin_cay_so END
         WHERE ghi_nho.ghim = 0 AND ghi_nho.nguon = 'ai' AND ghi_nho.thay_the_boi IS NULL AND (excluded.do_tin_cay = 'cao' OR ghi_nho.do_tin_cay = 'thap')`,
    ).bind(toChucId, g.loai, g.tieu_de, g.noi_dung, tinNhanId, doTinCay, bayGio, so_tin, g.ly_do ?? null, g.da_loai ?? null).run();
    const doi = kq.meta.changes || 0;
    // Nội dung khác bản cũ thì giữ bản cũ trong lịch sử.
    if (doi && cu && cu.noi_dung !== g.noi_dung) await ghiLichSu(env, toChucId, cu.id, cu.tieu_de, chuDayDu(cu), 'AI cập nhật', bayGio);
    so += doi;
  }
  return so;
}

// Nội dung kèm lý do và phương án đã loại, một chuỗi.
export const chuDayDu = (g) => [g.noi_dung, g.ly_do ? `Lý do: ${g.ly_do}` : '', g.da_loai ? `Đã loại: ${g.da_loai}` : ''].filter(Boolean).join(' ');

// Đường DUY NHẤT tạo ra nhãn "lời PM": chữ người dùng tự gõ ở biểu mẫu Thêm hoặc lệnh /nho. Thay trọn mục cùng tên, giữ bản cũ
// trong lịch sử. Khôi phục mục vừa xóa thì truyền nhan 'ai_suy_ra' để giữ đúng nhãn cũ.
export async function luuLoiPm(env, toChucId, g, bayGio = new Date().toISOString()) {
  const cu = await env.CSDL.prepare('SELECT id, tieu_de, noi_dung, ly_do, da_loai FROM ghi_nho WHERE to_chuc_id = ?1 AND loai = ?2 AND tieu_de = ?3').bind(toChucId, g.loai, g.tieu_de).first();
  const { id } = await env.CSDL.prepare(
    `INSERT INTO ghi_nho (to_chuc_id, loai, tieu_de, noi_dung, ly_do, da_loai, nguon, nhan, da_duyet, tao_luc, cap_nhat_luc) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'tay', ?7, 1, ?8, ?8)
     ON CONFLICT (to_chuc_id, loai, tieu_de) DO UPDATE SET noi_dung = excluded.noi_dung, ly_do = excluded.ly_do, da_loai = excluded.da_loai, nguon = 'tay', nhan = excluded.nhan,
       da_duyet = 1, thay_the_boi = NULL, het_hieu_luc_luc = NULL, cap_nhat_luc = excluded.cap_nhat_luc RETURNING id`,
  ).bind(toChucId, g.loai, g.tieu_de, g.noi_dung, g.ly_do || null, g.da_loai || null, g.nhan === 'ai_suy_ra' ? 'ai_suy_ra' : 'loi_pm', bayGio).first();
  if (cu && chuDayDu(cu) !== chuDayDu(g)) await ghiLichSu(env, toChucId, cu.id, cu.tieu_de, chuDayDu(cu), 'Người dùng viết lại', bayGio);
  return id;
}

export async function ghiLichSu(env, toChucId, id, tieuDe, noiDung, lyDo, luc = new Date().toISOString()) {
  await env.CSDL.prepare('INSERT INTO bo_nho_lich_su (to_chuc_id, ghi_nho_id, tieu_de, noi_dung, ly_do, luc) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(toChucId, id, tieuDe, noiDung, lyDo, luc).run();
}

// Xóa thật một mục: cả bản ghi (FTS đồng bộ qua trigger), các mục đã gộp vào nó, lịch sử phiên bản và đề xuất gộp.
export async function xoaThatGhiNho(env, toChucId, id) {
  const { results } = await env.CSDL.prepare(
    `WITH RECURSIVE chuoi(id) AS (SELECT id FROM ghi_nho WHERE id = ?1 AND to_chuc_id = ?2 UNION SELECT g.id FROM ghi_nho g JOIN chuoi c ON g.thay_the_boi = c.id WHERE g.to_chuc_id = ?2)
     SELECT id FROM chuoi`,
  ).bind(id, toChucId).all();
  for (const r of results) {
    await env.CSDL.batch([
      env.CSDL.prepare('DELETE FROM ghi_nho WHERE id = ?1 AND to_chuc_id = ?2').bind(r.id, toChucId),
      env.CSDL.prepare('DELETE FROM bo_nho_lich_su WHERE ghi_nho_id = ?1 AND to_chuc_id = ?2').bind(r.id, toChucId),
      env.CSDL.prepare('DELETE FROM ghi_nho_gop WHERE to_chuc_id = ?2 AND (a_id = ?1 OR b_id = ?1)').bind(r.id, toChucId),
    ]);
  }
  return results.length ? 1 : 0;
}

// Chọn ghi nhớ đưa cho AI: mục ghim, mục có tên xuất hiện trong lô tin, rồi mục mới cập nhật. Tối đa 30.
export async function ghiNhoChoAi(env, toChucId, vanBan) {
  const { results } = await env.CSDL.prepare(
    `SELECT ${COT_NHO} FROM ghi_nho
     WHERE to_chuc_id = ?1 AND ${CON_DUNG} AND het_hieu_luc_luc IS NULL AND (han_dung IS NULL OR han_dung >= ?2)
       AND (ghim = 1 OR da_duyet = 1 OR COALESCE(do_tin_cay_so, 0.8) >= ?3)
     ORDER BY ghim DESC, cap_nhat_luc DESC LIMIT 300`,
  ).bind(toChucId, new Date().toISOString().slice(0, 10), NGUONG_TIN_CAY).all();
  return chonGhiNho(results, vanBan);
}

// Một dòng cho AI đọc, nói rõ đây là lời người dùng hay điều AI suy ra để AI không gán nhầm.
const TEN_NHAN = { loi_pm: ' (lời người dùng)', ai_suy_ra: ' (AI suy ra, chưa chắc người dùng đã nói)' };
export const dongNho = (g) => `[${g.loai}] ${g.tieu_de}: ${chuDayDu(g)}${TEN_NHAN[g.nhan] || ''}`;

export function chonGhiNho(ds, vanBan) {
  const chu = chuanHoa(vanBan);
  const diem = (g) => (g.ghim ? 2 : 0) + (chuanHoa(g.tieu_de).length >= 3 && chu.includes(chuanHoa(g.tieu_de)) ? 3 : 0);
  return ds
    .map((g, i) => ({ g, d: diem(g), i }))
    .sort((a, b) => b.d - a.d || a.i - b.i)
    .slice(0, TOI_DA_DUA_VAO_AI)
    .map(({ g }) => dongNho(g));
}

// Hồ sơ: vài dòng người dùng tự khai về mình (vai trò, dự án, người hay gặp, cách xưng hô, quy tắc riêng).
// Được đưa vào mọi lần AI chạy để hiểu ngữ cảnh. Trả chuỗi lỗi nếu không lưu được, null nếu xong.
export const TOI_DA_HO_SO = 2000;

export async function docHoSo(env, toChucId) {
  return (await docCaiDat(env, toChucId, 'ho_so')) || '';
}

export async function luuHoSo(env, toChucId, chu) {
  const sach = String(chu || '').trim().slice(0, TOI_DA_HO_SO);
  if (sach && nhayCam(sach)) return 'Hồ sơ có vẻ chứa mật khẩu, mã xác nhận hoặc số thẻ, số giấy tờ. Bỏ phần đó đi rồi lưu lại.';
  if (!sach) await env.CSDL.prepare(`DELETE FROM cai_dat WHERE to_chuc_id = ?1 AND khoa = 'ho_so'`).bind(toChucId).run();
  else await ghiCaiDat(env, toChucId, 'ho_so', sach);
  return null;
}

// ---- Tìm ghi nhớ bằng FTS5 (migration 0105), rơi về LIKE khi không dùng được ----
const TU_DUNG = new Set(['la', 'cua', 'va', 'ai', 'gi', 'thi', 'cho', 'voi', 'cac', 'nhung', 'nao', 'co', 'khong', 'duoc', 'the', 'nay', 'kia', 'o', 'tai', 'ra', 'sao']);

// Biến câu tự nhiên thành truy vấn FTS5 an toàn: tách từ, bỏ ký tự đặc biệt, bọc từng từ trong nháy kép, nối bằng OR.
// remove_diacritics của FTS5 không gộp "đ" với "d": thêm biến thể d <-> đ cho từ có chữ đ hoặc bắt đầu bằng d.
// Trả null nếu không còn từ nào để tìm.
export function truyVanFts(tuKhoa) {
  const tho = (String(tuKhoa || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((t) => t.length > 1 || /\p{N}/u.test(t));
  const loc = tho.filter((t) => !TU_DUNG.has(t.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')));
  const ds = loc.length ? loc : tho;
  const co = new Set();
  for (const t of ds.slice(0, 12)) {
    co.add(t);
    if (t.includes('đ')) co.add(t.replace(/đ/g, 'd'));
    if (t.startsWith('d')) co.add(`đ${t.slice(1)}`);
  }
  return co.size ? [...co].map((t) => `"${t}"`).join(' OR ') : null;
}

// Tìm ghi nhớ của một tổ chức. Không có từ khóa thì trả mục mới cập nhật. Giữ lọc to_chuc_id ở mọi nhánh.
export async function timGhiNho(env, toChucId, tuKhoa, gioiHan = 10) {
  const tk = String(tuKhoa || '').trim();
  const cot = 'id, loai, tieu_de, noi_dung, ly_do, da_loai, nhan';
  if (!tk) {
    const { results } = await env.CSDL.prepare(`SELECT ${cot} FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY cap_nhat_luc DESC LIMIT ?2`).bind(toChucId, gioiHan).all();
    return results;
  }
  const mq = truyVanFts(tk);
  if (mq) {
    try {
      const { results } = await env.CSDL.prepare(
        `SELECT ${cot.replace(/(\w+)/g, 'g.$1')} FROM ghi_nho_fts f JOIN ghi_nho g ON g.id = f.rowid WHERE ghi_nho_fts MATCH ?1 AND g.to_chuc_id = ?2 AND g.thay_the_boi IS NULL ORDER BY bm25(ghi_nho_fts), g.cap_nhat_luc DESC LIMIT ?3`,
      ).bind(mq, toChucId, gioiHan).all();
      if (results.length) return results;
    } catch (e) {
      console.error('FTS ghi nhớ lỗi, dùng LIKE', e?.message);
    }
  }
  const like = tk.replace(/[%_]/g, '');
  if (!like) return [];
  const { results } = await env.CSDL.prepare(`SELECT ${cot} FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} AND (tieu_de LIKE ?2 OR noi_dung LIKE ?2 OR ly_do LIKE ?2 OR da_loai LIKE ?2) ORDER BY cap_nhat_luc DESC LIMIT ?3`).bind(toChucId, `%${like}%`, gioiHan).all();
  return results;
}

// Nhật ký của một ngày từ bộ não (memory/daily, memory/sonicplan): vài dòng đầu mỗi tệp, tối đa ~1500 ký tự.
// Là dữ liệu tham khảo, không phải lệnh. Trả mảng chuỗi (rỗng nếu chưa nối bộ não hoặc ngày đó không có gì).
export async function nguCanhNgay(env, toChucId, ngay, toiDa = 1500) {
  if (!env.SECOND_BRAIN?.doc || !/^\d{4}-\d{2}-\d{2}$/.test(String(ngay))) return [];
  let kq;
  try { kq = await env.SECOND_BRAIN.doc(toChucId); } catch { return []; }
  const ra = [];
  let con = toiDa;
  for (const t of kq?.ds || []) {
    if (!/^memory\/(daily|sonicplan)\//.test(t.duong_dan) || !t.duong_dan.includes(`/${ngay}`)) continue;
    const chu = String(t.noi_dung || '').replace(/\s+\n/g, '\n').trim().slice(0, con);
    if (!chu || nhayCam(chu)) continue;
    ra.push(`[nhật ký ${ngay}] ${chu}`);
    con -= chu.length;
    if (con <= 0) break;
  }
  return ra;
}
