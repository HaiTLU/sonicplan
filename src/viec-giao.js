// Việc giao người khác: kiểm dữ liệu, soạn sẵn câu hỏi tiến độ và nhắc người dùng khi tới ngày hẹn hỏi lại.
// Tệp này KHÔNG gửi gì cho người được giao. Lời nhắc chỉ đi tới Telegram của chính người dùng; câu hỏi tiến độ chỉ nằm
// sẵn trong khung soạn, người dùng bấm mới gửi (PM dặn 13/12/2026: giữ, chỉ soạn nháp).

import { baoToChuc, baoToChucNut } from './telegram.js';
import { cat, congNgay, ngayCoThat, ngayVN } from './tien-ich.js';

const KHOA_ZALO = /^(nhom|ca-nhan):\d{1,30}$/;
const TOI_DA_MOI_SANG = 8;
const CHUA_TOI_NOI = new Set(['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN']);
// Điều kiện SQL: việc đã giao còn được chờ, máy không tự đóng: ngày hỏi lại ở phía trước, tới ngày mà chưa nhắc được,
// hoặc mới nhắc đúng ngày hẹn. Nhắc thêm hôm sau mà vẫn không bấm gì thì hết chờ, theo quy tắc chung.
export const CON_HEN_HOI = "(giao_cho IS NOT NULL AND hoi_lai_ngay IS NOT NULL AND COALESCE(hoi_lai_nhac, '') <= hoi_lai_ngay)";
// Chỉ coi là chưa gửi khi Telegram từ chối hẳn hoặc chưa nối được tới nơi. Hết giờ, đứt giữa chừng, lỗi 5xx thì có thể tin đã tới.
const chacChuaGui = (e) => (e.trangThai >= 400 && e.trangThai < 500) || CHUA_TOI_NOI.has(e.cause?.code || e.code);
const ngayNgan = (ngay) => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;

// Kiểm các cột giao việc trong dữ liệu gửi lên. Trả { loi } hoặc { cot }. Bỏ người được giao thì bỏ luôn cuộc trò chuyện và ngày hẹn.
export function kiemGiao(than) {
  const cot = {};
  if ('giao_cho' in than) cot.giao_cho = cat(String(than.giao_cho || '').replace(/\s+/g, ' ').trim(), 120) || null;
  if ('giao_khoa' in than) {
    if (than.giao_khoa && !KHOA_ZALO.test(String(than.giao_khoa))) return { loi: 'Cuộc trò chuyện Zalo của người được giao không hợp lệ.' };
    cot.giao_khoa = than.giao_khoa ? String(than.giao_khoa) : null;
  }
  if ('hoi_lai_ngay' in than) {
    if (than.hoi_lai_ngay && !ngayCoThat(than.hoi_lai_ngay)) return { loi: 'Ngày hỏi lại không hợp lệ.' };
    cot.hoi_lai_ngay = than.hoi_lai_ngay || null;
  }
  if ('giao_cho' in cot && !cot.giao_cho) {
    if (cot.hoi_lai_ngay) return { loi: 'Nhập người được giao trước khi đặt ngày hỏi lại.' };
    Object.assign(cot, { giao_khoa: null, hoi_lai_ngay: null });
  }
  return { cot };
}

// Hạn từng bị máy tự dời mỗi đêm (cách làm trước 26/12/2026) không phải hạn đã hẹn với người được giao, nên không nêu ra.
const hanThat = (v) => v.han_ngay && !(v.so_lan_doi > 0);

// Câu hỏi tiến độ để sẵn trong khung soạn. Dựng bằng khuôn, không gọi AI, nên không thể chứa điều không có trong việc.
export function nhapHoiTienDo(v) {
  const han = hanThat(v) ? ` (hạn ${ngayNgan(v.han_ngay)})` : '';
  return `Cho mình hỏi việc "${String(v.tieu_de || '').trim()}"${han} đến đâu rồi, có vướng gì cần hỗ trợ không?`;
}

export function nutHoiLai(v, goc) {
  const hang = [];
  if (goc && v.giao_khoa) hang.push([{ text: 'Mở khung soạn Zalo', url: `${goc}/#hoi-viec/${v.id}` }]);
  hang.push([
    { text: 'Đã xong', callback_data: `v:${v.id}:xong` },
    { text: 'Hỏi lại mai', callback_data: `g:${v.id}:1` },
    { text: 'Sau 3 ngày', callback_data: `g:${v.id}:3` },
    { text: 'Sau 1 tuần', callback_data: `g:${v.id}:7` },
  ]);
  return hang;
}

export function phanTichNutGiao(du) {
  const m = String(du || '').match(/^g:(\d+):(1|3|7)$/);
  return m ? { viec_id: Number(m[1]), so_ngay: Number(m[2]) } : null;
}

export async function henHoiLai(env, tc, { viec_id: id, so_ngay: soNgay }, bayGio = new Date().toISOString()) {
  const ngay = congNgay(ngayVN(bayGio), soNgay);
  const d = await env.CSDL.prepare(
    `UPDATE viec SET hoi_lai_ngay = ?3, cap_nhat_luc = ?4 WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo' AND giao_cho IS NOT NULL RETURNING id`,
  ).bind(id, tc, ngay, bayGio).first();
  return d ? `Sẽ nhắc hỏi lại ngày ${ngayNgan(ngay)}.` : null;
}

// Nhắc các việc đã giao tới ngày hỏi lại. Mỗi việc mỗi ngày một lần: giữ chỗ bằng hoi_lai_nhac trước khi gửi,
// nên hai lượt chạy trùng giờ cũng chỉ một lượt gửi; chỉ trả chỗ khi chắc chắn tin chưa tới, không chắc thì để mai nhắc.
// Nhắc đúng ngày hẹn và một lần hôm sau rồi thôi. Lỡ cả hai ngày (máy tắt, Telegram hỏng) thì vẫn nhắc một lần.
export async function nhacViecGiao(env, tc, bayGio, goc = null) {
  const homNay = ngayVN(bayGio);
  const { results } = await env.CSDL.prepare(
    `SELECT id, tieu_de, han_ngay, giao_cho, giao_khoa, hoi_lai_ngay, so_lan_doi FROM viec
     WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND giao_cho IS NOT NULL AND hoi_lai_ngay <= ?2 AND hoi_lai_nhac IS NOT ?2
       AND (hoi_lai_ngay >= ?3 OR COALESCE(hoi_lai_nhac, '') < hoi_lai_ngay)
     ORDER BY hoi_lai_nhac, hoi_lai_ngay, id LIMIT 50`,
  ).bind(tc, homNay, congNgay(homNay, -1)).all();
  let so = 0;
  for (const v of results.slice(0, TOI_DA_MOI_SANG)) {
    const giu = await env.CSDL.prepare('UPDATE viec SET hoi_lai_nhac = ?3 WHERE id = ?1 AND to_chuc_id = ?2 AND hoi_lai_nhac IS NOT ?3').bind(v.id, tc, homNay).run();
    if (!giu.meta.changes) continue;
    const chu = `Đến ngày hỏi lại ${v.giao_cho}: ${v.tieu_de}${hanThat(v) ? ` (hạn ${ngayNgan(v.han_ngay)})` : ''}${v.hoi_lai_ngay < homNay ? '\nĐây là lần nhắc cuối cho ngày hẹn này. Cần nhắc tiếp thì bấm nút hẹn ngày khác.' : ''}\n\nNháp tin hỏi:\n${nhapHoiTienDo(v)}`;
    const gui = await baoToChucNut(env, tc, chu, nutHoiLai(v, goc), { thuLai: false }).catch((e) => { console.error('Nhắc việc đã giao lỗi', e); return chacChuaGui(e) ? false : null; });
    if (gui) so++;
    else if (gui === false) await env.CSDL.prepare('UPDATE viec SET hoi_lai_nhac = NULL WHERE id = ?1 AND to_chuc_id = ?2').bind(v.id, tc).run();
  }
  if (so && results.length > TOI_DA_MOI_SANG) await baoToChuc(env, tc, `Còn ${results.length - TOI_DA_MOI_SANG} việc đã giao cũng tới ngày hỏi lại, xem trang Việc, bộ lọc "Đã giao".`).catch(() => {});
  return so;
}
