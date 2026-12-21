// Đếm lượt gọi Codex (gói ChatGPT qua trạm) mỗi ngày theo giờ Việt Nam cho từng tổ chức, chia đạt và lỗi,
// để biết gói đang gánh bao nhiêu lượt và lỗi bao nhiêu (thầy yêu cầu 21/12/2026). Lưu ở bảng cai_dat,
// khóa codex_dat_YYYY-MM-DD và codex_loi_YYYY-MM-DD; cộng ngay trong câu SQL nên nhiều lượt cùng lúc không đè nhau.

import { ngayVN } from './tien-ich.js';

export { ngayVN };

const khoa = (loai, ngay) => `codex_${loai}_${ngay}`;

// Ghi đếm không bao giờ làm hỏng lượt AI: lỗi CSDL chỉ ghi nhật ký.
export async function demCodex(env, tc, dat, bayGio = new Date()) {
  if (!env?.CSDL || !tc) return;
  try {
    await env.CSDL.prepare(
      `INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?1, ?2, '1')
       ON CONFLICT (to_chuc_id, khoa) DO UPDATE SET gia_tri = CAST(CAST(gia_tri AS INTEGER) + 1 AS TEXT)`,
    ).bind(tc, khoa(dat ? 'dat' : 'loi', ngayVN(bayGio))).run();
  } catch (e) {
    console.error('Đếm lượt Codex lỗi', e);
  }
}

export async function docDemCodex(env, tc, bayGio = new Date()) {
  const ngay = ngayVN(bayGio);
  const { results } = await env.CSDL.prepare('SELECT khoa, gia_tri FROM cai_dat WHERE to_chuc_id = ?1 AND khoa IN (?2, ?3)')
    .bind(tc, khoa('dat', ngay), khoa('loi', ngay)).all();
  const so = (k) => Number(results.find((r) => r.khoa === k)?.gia_tri) || 0;
  return { dat: so(khoa('dat', ngay)), loi: so(khoa('loi', ngay)) };
}

export function moTaDemCodex({ dat, loi }) {
  if (!dat && !loi) return '';
  return `Codex hôm nay: ${dat} lượt đạt${loi ? `, ${loi} lượt lỗi` : ''}`;
}
