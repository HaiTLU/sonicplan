// "Trợ lý đang làm": những gì trợ lý đang theo dõi cho người dùng, đọc từ dữ liệu sẵn có. Chỉ đọc, không đổi gì.
import { choBaoLau } from './dang-cho.js';
import { docCaiDat } from './hop-tin.js';
import { dangYenLang, docLuong } from './luong.js';
import { goiPhong } from './tram-claude.js';
import { GIO_GIUA_LUOT, TOI_DA_LUOT_NGAY } from './de-xuat-tro-ly.js';
import { gioVN, ngayVN } from './tien-ich.js';
import { KHONG_DE_SAU } from './viec-qua-gio.js';

const GIO = 3600000;

// Lần quét đề xuất kế tiếp: tác vụ chạy đầu mỗi giờ, giãn 3 giờ (trừ 5 phút), bỏ giờ yên lặng và ngày đã đủ 6 lượt.
export function lanQuetTiep({ lanTruoc, bayGio, nguong, luotNgay = '', giua = GIO_GIUA_LUOT, toiDa = TOI_DA_LUOT_NGAY }) {
  const [ngayLuot, so] = String(luotNgay).split('|');
  // Đầu giờ sau bây giờ (tác vụ giờ này đã chạy hoặc đang chạy), và không sớm hơn lúc hết giãn cách.
  const sauBayGio = Math.floor(Date.parse(bayGio) / GIO) * GIO + GIO;
  const hetGian = lanTruoc ? Math.ceil((Date.parse(lanTruoc) + giua * GIO - 5 * 60000) / GIO) * GIO : 0;
  let t = Math.max(sauBayGio, hetGian);
  for (let i = 0; i < 72; i++, t += GIO) {
    const luc = new Date(t).toISOString();
    if (dangYenLang(gioVN(luc), nguong)) continue;
    if (ngayVN(luc) === ngayLuot && Number(so) >= toiDa) continue;
    return luc;
  }
  return null;
}

export async function dangLam(env, tc, bayGio = new Date().toISOString()) {
  const lg = await docLuong(env, tc);
  const [lanTruoc, luotNgay] = await Promise.all([docCaiDat(env, tc, 'de_xuat_quet_luc'), docCaiDat(env, tc, 'de_xuat_luot_ngay')]);
  const bat = Boolean(lg.bat['quet-de-xuat']);
  const [cho, giao] = await env.CSDL.batch([
    env.CSDL.prepare(`SELECT khoa, ten, moc FROM dang_cho WHERE to_chuc_id = ?1 AND trang_thai = 'cho' ORDER BY moc LIMIT 20`).bind(tc),
    env.CSDL.prepare(
      `SELECT id, tieu_de, giao_cho, han_ngay, hoi_lai_ngay FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND giao_cho IS NOT NULL AND giao_cho <> ''
       ORDER BY COALESCE(hoi_lai_ngay, han_ngay, '9999'), id LIMIT 20`,
    ).bind(tc),
  ]);
  // Phiên Claude: máy chủ chưa bật trang Claude thì bỏ qua, không làm hỏng cả trang.
  let claude = null;
  // Trạm treo thì không để cả trang chờ: quá 3 giây coi như chưa đọc được.
  const cho3s = new Promise((r) => { setTimeout(() => r({ loi: 'chậm' }), 3000).unref?.(); });
  const cv = await Promise.race([goiPhong(env, tc, 'cong-viec', { tu: new Date(Date.parse(bayGio) - 24 * GIO).toISOString() }), cho3s]).catch(() => ({ loi: 'lỗi' }));
  if (cv && !cv.loi) claude = { tram_mo: Boolean(cv.tram_mo), dang_chay: (cv.ds || []).filter((p) => ['dang_chay', 'cho_tram', 'cho_ban'].includes(p.trang_thai)).slice(0, 10).map((p) => ({ id: p.id, tieu_de: p.tieu_de, trang_thai: p.trang_thai })) };
  return {
    quet: { bat, lan_truoc: lanTruoc || null, lan_tiep: bat ? lanQuetTiep({ lanTruoc, bayGio, nguong: lg.nguong, luotNgay }) : null },
    cho: cho.results.map((c) => ({ khoa: c.khoa, kenh: c.khoa.split(':')[0], ma: c.khoa.split(':').slice(1).join(':'), ten: c.ten, cho_bao_lau: choBaoLau(c.moc, bayGio) })),
    giao: giao.results,
    claude,
  };
}
