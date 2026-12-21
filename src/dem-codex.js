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

// Gói ChatGPT hết credits hoặc chạm hạn mức thì Codex báo lỗi ngay ở mọi lượt. Ghi mốc để 30 phút tới đi thẳng đường cũ,
// khỏi gọi trạm vô ích (thầy chọn 21/12/2026; sự cố cùng ngày: 05:10-06:00 UTC lỗi "Your workspace is out of credits" mỗi 5 phút).
// Chỉ tin lỗi do chính Codex báo khi thoát (trạm ghép "Codex thoát mã <số>:"), không tin chữ nằm ở chỗ khác: phần cuối stderr có thể là
// lời nhắc chứa tin người ngoài viết. Không tính lỗi 429 gọi dồn dập (tạm thời), chỉ tính hết credits hoặc hết hạn mức của gói.
const DAU_HET_CREDITS = /^Codex thoát mã \d+:.*(out of credits|usage[ _]limit|insufficient[ _]quota|hit your limit)/is;
const KHOA_TAM_DUNG = 'codex_tam_dung_den';
export const PHUT_TAM_DUNG_CODEX = 30;

export function laHetCreditsCodex(loi) {
  return DAU_HET_CREDITS.test(String(loi || ''));
}

export async function ghiTamDungCodex(env, tc, bayGio = new Date()) {
  const den = new Date(new Date(bayGio).getTime() + PHUT_TAM_DUNG_CODEX * 60000).toISOString();
  if (!env?.CSDL || !tc) return den;
  try {
    await env.CSDL.prepare(
      `INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?1, ?2, ?3)
       ON CONFLICT (to_chuc_id, khoa) DO UPDATE SET gia_tri = excluded.gia_tri`,
    ).bind(tc, KHOA_TAM_DUNG, den).run();
  } catch (e) {
    console.error('Ghi tạm dừng Codex lỗi', e);
  }
  return den;
}

// Mốc hết tạm dừng nếu còn hiệu lực, không thì null. Đọc lỗi thì coi như không tạm dừng.
export async function docTamDungCodex(env, tc, bayGio = new Date()) {
  if (!env?.CSDL || !tc) return null;
  try {
    const dong = await env.CSDL.prepare('SELECT gia_tri FROM cai_dat WHERE to_chuc_id = ?1 AND khoa = ?2').bind(tc, KHOA_TAM_DUNG).first();
    return dong?.gia_tri && Date.parse(dong.gia_tri) > new Date(bayGio).getTime() ? dong.gia_tri : null;
  } catch {
    return null;
  }
}
