// Hỏi người dùng về việc quá hạn (PM chốt 26/12/2026): máy không tự đổi hạn việc nào. Bản tin 8h nêu tối đa 5 việc trong một tin riêng,
// mỗi việc một ngày đề nghị và ba nút Đồng ý, Xong, Bỏ. Không bấm thì hạn giữ nguyên, sáng sau hỏi các việc khác trước.

import { cat, congNgay } from './tien-ich.js';
import { KHONG_PHAI_SUA_DU_LIEU } from './nhat-ky-hanh-dong.js';
import { KHONG_DE_SAU } from './viec-qua-gio.js';

export const TOI_DA_HOI_TRE = 5;
const DA_HOI = 'hoi_tre'; // dấu trong nhac_da_gui; đổi hạn thì dấu bị xóa cùng các dấu nhắc khác

export const ngayNgan = (ngay) => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
export const tenVaHan = (v) => `${v.tieu_de}${v.han_ngay ? ` (hạn ${ngayNgan(v.han_ngay)}${v.gio_hen ? ` ${v.gio_hen}` : ''})` : ''}`;
// Tên trong tin có nút thì cắt ngắn: tin quá dài bị bỏ phần cuối, còn nút mà không còn tên việc. Bỏ cả nửa ký tự ghép (biểu tượng cảm xúc) ở chỗ
// cắt, còn sót thì Telegram từ chối cả tin.
const tenNgan = (v) => tenVaHan({ ...v, tieu_de: cat(v.tieu_de, 200).replace(/\p{Cs}/gu, '') });

// Ngày đề nghị cho việc thứ i (từ 0): rải vào các ngày kế tiếp kể từ ngày mai, bỏ Chủ nhật và ngày nghỉ lễ dương lịch. Tết và Giỗ Tổ theo âm lịch thì chưa bỏ.
const NGHI_LE = ['01-01', '04-30', '05-01', '09-02'];
export function deNghiNgay(homNay, i = 0) {
  let ngay = homNay;
  for (let con = i + 1; con > 0;) {
    ngay = congNgay(ngay, 1);
    if (new Date(`${ngay}T00:00:00Z`).getUTCDay() !== 0 && !NGHI_LE.includes(ngay.slice(5))) con--;
  }
  return ngay;
}

// Nút Tuần sau: thứ Hai của tuần sau, gặp ngày nghỉ lễ thì lùi như trên. Bấm vào Chủ nhật thì thứ Hai ngay hôm sau đã là nút Mai, nên lấy thứ Hai kế tiếp.
export function dauTuanSau(homNay) {
  const thu = new Date(`${homNay}T00:00:00Z`).getUTCDay();
  return deNghiNgay(congNgay(homNay, 7 - thu));
}

// Ngày đang có ít việc mở nhất trong các ngày đề nghị kế tiếp, bằng nhau thì ngày sớm hơn. Bấm liền nhiều nút của một tin cũ thì việc rải ra như lúc
// đề nghị, không dồn vào một ngày.
export async function ngayItViec(env, tc, homNay) {
  const ngay = Array.from({ length: TOI_DA_HOI_TRE }, (_, i) => deNghiNgay(homNay, i));
  const { results } = await env.CSDL.prepare(`SELECT han_ngay, COUNT(*) AS so FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay BETWEEN ?2 AND ?3 GROUP BY han_ngay`)
    .bind(tc, ngay[0], ngay.at(-1)).all();
  const so = new Map(results.map((r) => [r.han_ngay, r.so]));
  return ngay.reduce((chon, n) => ((so.get(n) || 0) < (so.get(chon) || 0) ? n : chon));
}

// viec: đã xếp theo thứ tự đọc (việc trễ có sao trước, rồi mới trễ trước). daHoi: Map mã việc -> lần hỏi gần nhất.
// Việc chưa hỏi đứng trước, việc đã hỏi thì hỏi lâu nhất trước, nên sau vài sáng việc nào cũng được hỏi một lần.
export function chonViecTre(viec, daHoi, homNay) {
  const lan = (v) => daHoi.get(v.id) || '';
  return viec.filter((v) => v.han_ngay && v.han_ngay < homNay).sort((a, b) => lan(a).localeCompare(lan(b))).slice(0, TOI_DA_HOI_TRE);
}

export function tinViecTre(chon, tong, homNay) {
  const ngay = chon.map((_, i) => deNghiNgay(homNay, i));
  return {
    chu: `Việc quá hạn cần chọn (${chon.length < tong ? `${chon.length} trên ${tong}` : tong}). Đồng ý là đặt hạn theo ngày đề nghị; không bấm thì hạn giữ nguyên.\n\n${chon.map((v, i) => `${i + 1}. ${tenNgan(v)} - đề nghị ${ngayNgan(ngay[i])}`).join('\n')}`,
    nut: chon.map((v, i) => [
      { text: `${i + 1}. Đồng ý`, callback_data: `v:${v.id}:han:${ngay[i]}` },
      { text: `${i + 1}. Xong`, callback_data: `v:${v.id}:xong` },
      { text: `${i + 1}. Bỏ`, callback_data: `v:${v.id}:bo` },
    ]),
  };
}

export async function docDaHoi(env, tc) {
  const { results } = await env.CSDL.prepare('SELECT n.viec_id, n.luc FROM nhac_da_gui n JOIN viec v ON v.id = n.viec_id WHERE v.to_chuc_id = ?1 AND n.loai = ?2').bind(tc, DA_HOI).all();
  return new Map(results.map((r) => [r.viec_id, r.luc]));
}

const ghiDau = (env, viec, loai, bayGio) => env.CSDL.batch(viec.map((v) => env.CSDL.prepare(
  'INSERT INTO nhac_da_gui (viec_id, loai, luc) VALUES (?1, ?2, ?3) ON CONFLICT (viec_id, loai) DO UPDATE SET luc = excluded.luc',
).bind(v.id, loai, bayGio)));
export const ghiDaHoi = (env, viec, bayGio) => ghiDau(env, viec, DA_HOI, bayGio);

// ---- Danh sách Để sau, gửi sáng thứ Hai ----
const MOI_TIN = 10;
const TOI_DA_LIET_KE = 30; // một sáng; phần còn lại nêu ở thứ Hai sau
const DA_LIET_KE = 'de_sau'; // dấu trong nhac_da_gui: lúc liệt kê gần nhất

// Việc vào Để sau từ sau lần liệt kê gần nhất: việc của dự án đang chạy trước, rồi việc vào trước. Việc cất khi dọn dữ liệu thì người dùng đã duyệt danh sách.
export async function docDeSauMoi(env, tc) {
  const { results } = await env.CSDL.prepare(
    `SELECT v.id, v.tieu_de, v.han_ngay, v.gio_hen FROM viec v LEFT JOIN nhac_da_gui n ON n.viec_id = v.id AND n.loai = ?2
       LEFT JOIN du_an d ON d.id = v.du_an_id AND d.to_chuc_id = v.to_chuc_id AND d.ngung_luc IS NULL
     WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND v.de_sau_luc IS NOT NULL AND (n.luc IS NULL OR n.luc < v.de_sau_luc)
       AND COALESCE((SELECT ${KHONG_PHAI_SUA_DU_LIEU} FROM viec_su_kien e WHERE e.viec_id = v.id AND e.to_chuc_id = v.to_chuc_id AND e.loai = 'de_sau' ORDER BY e.id DESC LIMIT 1), 1)
     ORDER BY d.id IS NULL, v.de_sau_luc, v.han_ngay DESC, v.id`,
  ).bind(tc, DA_LIET_KE).all();
  return results;
}

// Chia danh sách thành từng tin 10 việc, số thứ tự chạy suốt. Giữ dùng chung nút đặt hạn, đặt hạn là việc trở lại danh sách hằng ngày.
// Việc cất bằng tay mà hạn còn ở phía trước thì giữ đúng hạn đó.
export function tinDeSau(tatCa, homNay) {
  const ds = tatCa.slice(0, TOI_DA_LIET_KE);
  const conLai = tatCa.length - ds.length;
  const soTin = Math.ceil(ds.length / MOI_TIN);
  const hanGiu = (v, i) => (v.han_ngay >= homNay ? v.han_ngay : deNghiNgay(homNay, i));
  return Array.from({ length: soTin }, (_, t) => {
    const viec = ds.slice(t * MOI_TIN, (t + 1) * MOI_TIN);
    const so = (i) => t * MOI_TIN + i + 1;
    return {
      viec,
      chu: `Mới vào Để sau: ${tatCa.length} việc${conLai ? `, hôm nay nêu ${ds.length}, còn ${conLai} việc để thứ Hai sau` : ''}${soTin > 1 ? ` (tin ${t + 1}/${soTin})` : ''}. Các việc này không còn trong danh sách hằng ngày. Giữ là đưa về với hạn ghi trên nút; không bấm thì việc nằm yên trong Để sau.\n\n${viec.map((v, i) => `${so(i)}. ${tenNgan(v)}`).join('\n')}`,
      nut: viec.map((v, i) => [
        { text: `${so(i)}. Giữ, hạn ${ngayNgan(hanGiu(v, i))}`, callback_data: `v:${v.id}:han:${hanGiu(v, i)}` },
        { text: `${so(i)}. Bỏ`, callback_data: `v:${v.id}:bo` },
      ]),
    };
  });
}

export const ghiDaLietKe = (env, viec, bayGio) => ghiDau(env, viec, DA_LIET_KE, bayGio);
