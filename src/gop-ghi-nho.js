// Tìm ghi nhớ trùng mỗi đêm và đề xuất gộp. Máy chỉ đề xuất: mọi lần gộp do người dùng bấm, chọn mục nào được giữ.
// Gộp không xóa: mục kia được ẩn bằng cột thay_the_boi và tách lại được.

import { ghiLichSu } from './ghi-nho.js';
import { chuanHoa } from './tien-ich.js';

const GIONG_TIEU_DE = 0.85;
const GIONG_CA_MUC = 0.8;
const TOI_DA_CHO = 20;
const TOI_DA_MUC = 1000;

function capKyTu(s) {
  const m = new Map();
  for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) || 0) + 1);
  return { m, n: Math.max(0, s.length - 1) };
}
function dice(a, b) {
  if (!a.n || !b.n) return 0;
  const [it, nhieu] = a.m.size < b.m.size ? [a, b] : [b, a];
  let chung = 0;
  for (const [k, v] of it.m) chung += Math.min(v, nhieu.m.get(k) || 0);
  return (2 * chung) / (a.n + b.n);
}
const so = (s) => (s.match(/\d+/g) || []).join(' ');

// Các cặp giống nhau trong một danh sách ghi nhớ, giống nhất đứng đầu. "Họp quý 1" và "Họp quý 2" khác số nên không phải trùng.
export function timCapTrung(ds) {
  const muc = ds.map((g) => {
    const t = chuanHoa(g.tieu_de);
    const dau = String(g.tieu_de).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    return { id: g.id, khong: t, dau, loai: g.loai, so: so(t), t: capKyTu(t), c: capKyTu(`${t} ${chuanHoa(g.noi_dung)}`) };
  }).sort((x, y) => x.id - y.id);
  const ra = [];
  for (let i = 0; i < muc.length; i++) {
    for (let j = i + 1; j < muc.length; j++) {
      const a = muc[i];
      const b = muc[j];
      if (a.loai !== b.loai || a.so !== b.so) continue;
      // "Phương" và "Phượng" là hai người; một bên gõ không dấu thì vẫn coi là có thể trùng.
      if (a.loai === 'nguoi' && a.khong === b.khong && a.dau !== b.dau && a.dau !== a.khong && b.dau !== b.khong) continue;
      const t = dice(a.t, b.t);
      if (t < 0.5) continue;
      const c = dice(a.c, b.c);
      if (t >= GIONG_TIEU_DE || c >= GIONG_CA_MUC) ra.push({ a: a.id, b: b.id, diem: Math.round(Math.max(t, c) * 100) / 100 });
    }
  }
  return ra.sort((x, y) => y.diem - x.diem);
}

export async function deXuatGop(env, tc, bayGio = new Date().toISOString()) {
  const cho = (await env.CSDL.prepare(`SELECT COUNT(*) AS n FROM ghi_nho_gop WHERE to_chuc_id = ?1 AND trang_thai = 'cho'`).bind(tc).first()).n;
  if (cho >= TOI_DA_CHO) return 0;
  const { results } = await env.CSDL.prepare(
    `SELECT id, loai, tieu_de, noi_dung FROM ghi_nho WHERE to_chuc_id = ?1 AND thay_the_boi IS NULL AND het_hieu_luc_luc IS NULL
     AND (han_dung IS NULL OR han_dung >= ?2) ORDER BY cap_nhat_luc DESC LIMIT ?3`,
  ).bind(tc, bayGio.slice(0, 10), TOI_DA_MUC).all();
  let them = 0;
  for (const c of timCapTrung(results)) {
    if (cho + them >= TOI_DA_CHO) break;
    const kq = await env.CSDL.prepare('INSERT INTO ghi_nho_gop (to_chuc_id, a_id, b_id, do_giong, tao_luc) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (to_chuc_id, a_id, b_id) DO NOTHING')
      .bind(tc, c.a, c.b, c.diem, bayGio).run();
    them += kq.meta.changes || 0;
  }
  return them;
}

// Cặp chờ duyệt (cả hai mục còn hiện) và 20 lần gộp gần nhất để tách lại.
export async function dsGop(env, tc) {
  const cot = (b) => `${b}.id AS ${b}_id, ${b}.tieu_de AS ${b}_tieu_de, ${b}.noi_dung AS ${b}_noi_dung, ${b}.nhan AS ${b}_nhan, ${b}.nguon AS ${b}_nguon`;
  const muc = (r, b) => ({ id: r[`${b}_id`], tieu_de: r[`${b}_tieu_de`], noi_dung: r[`${b}_noi_dung`], nhan: r[`${b}_nhan`], nguon: r[`${b}_nguon`] });
  const [cho, da] = await env.CSDL.batch([
    env.CSDL.prepare(
      `SELECT p.id, p.do_giong, a.loai, ${cot('a')}, ${cot('b')} FROM ghi_nho_gop p JOIN ghi_nho a ON a.id = p.a_id AND a.to_chuc_id = p.to_chuc_id JOIN ghi_nho b ON b.id = p.b_id AND b.to_chuc_id = p.to_chuc_id
       WHERE p.to_chuc_id = ?1 AND p.trang_thai = 'cho' AND a.thay_the_boi IS NULL AND b.thay_the_boi IS NULL ORDER BY p.do_giong DESC, p.id LIMIT 20`,
    ).bind(tc),
    env.CSDL.prepare(
      `SELECT p.id, g.tieu_de AS giu, x.tieu_de AS an FROM ghi_nho_gop p JOIN ghi_nho g ON g.id = p.giu_id AND g.to_chuc_id = p.to_chuc_id JOIN ghi_nho x ON x.thay_the_boi = p.giu_id AND x.id IN (p.a_id, p.b_id) AND x.to_chuc_id = p.to_chuc_id
       WHERE p.to_chuc_id = ?1 AND p.trang_thai = 'da_gop' ORDER BY p.quyet_luc DESC LIMIT 20`,
    ).bind(tc),
  ]);
  return { cho: cho.results.map((r) => ({ id: r.id, do_giong: r.do_giong, loai: r.loai, a: muc(r, 'a'), b: muc(r, 'b') })), da_gop: da.results };
}

// than: { giu: <id mục giữ> } để gộp, { khong_trung: true } để bỏ đề xuất, { tach: true } để tách lại. Trả { loi } hoặc { ok }.
export async function quyetGop(env, tc, id, than, bayGio = new Date().toISOString()) {
  const p = await env.CSDL.prepare('SELECT * FROM ghi_nho_gop WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first();
  if (!p) return { loi: 'Không thấy đề xuất này.' };
  const dat = (tt, giu) => env.CSDL.prepare('UPDATE ghi_nho_gop SET trang_thai = ?3, giu_id = ?4, quyet_luc = ?5 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, tt, giu, bayGio);
  if (than.tach === true) {
    if (p.trang_thai !== 'da_gop') return { loi: 'Hai mục này chưa gộp.' };
    const an = p.giu_id === p.a_id ? p.b_id : p.a_id;
    const khac = await env.CSDL.prepare(`SELECT id FROM ghi_nho_gop WHERE to_chuc_id = ?1 AND trang_thai = 'da_gop' AND giu_id = ?2 AND id <> ?3 AND EXISTS (SELECT 1 FROM ghi_nho x WHERE x.id IN (a_id, b_id) AND x.thay_the_boi = giu_id) ORDER BY id LIMIT 1`).bind(tc, p.giu_id, id).first();
    await env.CSDL.batch([
      env.CSDL.prepare('UPDATE ghi_nho SET thay_the_boi = NULL WHERE id = ?1 AND to_chuc_id = ?2 AND thay_the_boi = ?3').bind(an, tc, p.giu_id),
      // Trả mục giữ về như trước khi gộp; người dùng đã tự sửa mục đó thì giữ trạng thái duyệt. Còn mục khác gộp vào thì chuyển
      // trạng thái cũ sang lần gộp đó, chờ tách nốt mới trả.
      khac ? env.CSDL.prepare('UPDATE ghi_nho_gop SET giu_ghim_cu = COALESCE(giu_ghim_cu, ?3), giu_duyet_cu = COALESCE(giu_duyet_cu, ?4) WHERE id = ?1 AND to_chuc_id = ?2').bind(khac.id, tc, p.giu_ghim_cu, p.giu_duyet_cu) : env.CSDL.prepare(`UPDATE ghi_nho SET ghim = COALESCE(?3, ghim), da_duyet = CASE WHEN nguon = 'ai' THEN COALESCE(?4, da_duyet) ELSE da_duyet END WHERE id = ?1 AND to_chuc_id = ?2`).bind(p.giu_id, tc, p.giu_ghim_cu, p.giu_duyet_cu),
      dat('khong_trung', null),
    ]);
    return { ok: true };
  }
  if (p.trang_thai !== 'cho') return { loi: 'Đề xuất này đã được quyết rồi.' };
  if (than.khong_trung === true) { await dat('khong_trung', null).run(); return { ok: true }; }
  const giu = Number(than.giu);
  if (giu !== p.a_id && giu !== p.b_id) return { loi: 'Chọn mục muốn giữ.' };
  const bo = giu === p.a_id ? p.b_id : p.a_id;
  const { results } = await env.CSDL.prepare('SELECT id, tieu_de, noi_dung, ghim, da_duyet FROM ghi_nho WHERE to_chuc_id = ?1 AND id IN (?2, ?3) AND thay_the_boi IS NULL').bind(tc, giu, bo).all();
  if (results.length !== 2) return { loi: 'Một trong hai mục đã bị xóa hoặc gộp ở chỗ khác.' };
  const mBo = results.find((r) => r.id === bo);
  const mGiu = results.find((r) => r.id === giu);
  const ghim = Math.max(mGiu.ghim, mBo.ghim);
  await env.CSDL.batch([
    env.CSDL.prepare('UPDATE ghi_nho SET thay_the_boi = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(bo, tc, giu),
    // Người dùng đã chọn giữ thì coi như đã duyệt, để AI vẫn được dùng điều này; nhớ trạng thái cũ để tách lại nguyên vẹn.
    env.CSDL.prepare('UPDATE ghi_nho SET ghim = ?3, da_duyet = 1 WHERE id = ?1 AND to_chuc_id = ?2').bind(giu, tc, ghim),
    dat('da_gop', giu),
    env.CSDL.prepare('UPDATE ghi_nho_gop SET giu_ghim_cu = ?3, giu_duyet_cu = ?4 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, ghim === mGiu.ghim ? null : mGiu.ghim, mGiu.da_duyet ? null : 0),
  ]);
  await ghiLichSu(env, tc, bo, mBo.tieu_de, mBo.noi_dung, `Người dùng gộp vào mục ${giu}`, bayGio);
  return { ok: true };
}
