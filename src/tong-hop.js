// Tổng hợp một lần: gom hồ sơ, ghi nhớ, việc, tin gần đây đưa AI viết bản tổng hợp, lưu bản cuối để xem lại.

import { tongHopAi, tramCodex } from './ai.js';
import { COT_NHO, CON_DUNG, chonGhiNho, docHoSo, nguCanhNgay } from './ghi-nho.js';
import { docCaiDat, ghiCaiDat } from './hop-tin.js';
import { docTichHop } from './tich-hop.js';
import { ngayVN } from './tien-ich.js';
import { catChoAi, docViecMo, dongDoDon } from './viec-qua-gio.js';

const CAT = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

export async function docTongHopCuoi(env, tc) {
  try { return JSON.parse((await docCaiDat(env, tc, 'tong_hop_cuoi')) || 'null'); } catch { return null; }
}

export async function tongHopChoToChuc(env, tc, bayGio = new Date().toISOString()) {
  const cu = await docTongHopCuoi(env, tc);
  if (cu && Date.parse(bayGio) - Date.parse(cu.luc) < 20000) return { ...cu, tu_bo_nho: true };
  const homNay = ngayVN(bayGio);
  const tuan = new Date(Date.parse(bayGio) - 7 * 86400000).toISOString();
  const hai48 = new Date(Date.parse(bayGio) - 48 * 3600000).toISOString();
  const mo = catChoAi(await docViecMo(env, tc, bayGio, 'v.uu_tien, substr(v.ghi_chu, 1, 200) AS ghi_chu'), homNay, 60);
  const [xong, tin, nho] = await env.CSDL.batch([
    env.CSDL.prepare(`SELECT tieu_de FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'xong' AND xong_luc >= ?2 AND NOT ${dongDoDon('viec')} ORDER BY xong_luc DESC LIMIT 15`).bind(tc, tuan),
    env.CSDL.prepare(`SELECT nguon, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem FROM tin_nhan WHERE to_chuc_id = ?1 AND an = 0 AND tao_luc >= ?2 ORDER BY id DESC LIMIT 40`).bind(tc, hai48),
    env.CSDL.prepare(`SELECT ${COT_NHO} FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY ghim DESC, cap_nhat_luc DESC LIMIT 300`).bind(tc),
  ]);
  const viecMo = mo.map((v) => ({ tieu_de: v.tieu_de, han_ngay: v.han_ngay, gio_hen: v.gio_hen, uu_tien: v.uu_tien, nhom: v.nhom, ghi_chu: CAT(v.ghi_chu, 160) || undefined }));
  const du = {
    homNay,
    viecMo,
    viecQuaHan: viecMo.filter((v) => v.han_ngay && v.han_ngay < homNay).map((v) => v.tieu_de),
    viecXongTuan: xong.results.map((v) => v.tieu_de),
    tin: tin.results.reverse().map((t) => ({ nguon: t.nguon, tu: t.nguoi_gui, nhom: t.nhom || undefined, luc: t.thoi_diem, noi_dung: CAT(`${t.tieu_de ? `${t.tieu_de}: ` : ''}${t.noi_dung}`, 350) })),
    nhatKy: await nguCanhNgay(env, tc, homNay, 1200),
    ghiNho: chonGhiNho(nho.results, `${viecMo.map((v) => v.tieu_de).join(' ')} ${tin.results.map((t) => `${t.nguoi_gui} ${t.nhom || ''}`).join(' ')}`),
  };
  if (!du.viecMo.length && !du.tin.length) return { luc: bayGio, noi_dung: 'Chưa có việc đang mở hay tin gần đây để tổng hợp.', trong: true };
  const noiDung = await tongHopAi(env, du, { ngoai: await docTichHop(env, tc, 'ai'), tram: tramCodex(tc), hoSo: await docHoSo(env, tc) });
  if (!noiDung) throw new Error('AI không trả nội dung, thử lại sau.');
  const ket = { luc: bayGio, noi_dung: noiDung };
  await ghiCaiDat(env, tc, 'tong_hop_cuoi', JSON.stringify(ket));
  return ket;
}
