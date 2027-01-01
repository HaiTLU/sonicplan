// Việc từng tác vụ hẹn giờ làm. Tác vụ chạy cho mọi tổ chức một lượt, ghi một dòng nhật ký chung.

import { docLuong, dangYenLang, xetTinHieuZalo } from './luong.js';
import { hocHangNgay } from './hoc-hang-ngay.js';
import { deXuatGop } from './gop-ghi-nho.js';
import { chamViecMoi } from './hieu-suat.js';
import { moTaLucDatLai } from './han-muc-ai.js';
import { donTepDaXoa } from './xoa-to-chuc.js';
import { quetDeXuat } from './de-xuat-tro-ly.js';
import { banTinNgay, baoCaoTuan, cacToChuc, goiYMoi, gioDayDuVN } from './ban-tin.js';
import { taoIssue } from './github.js';
import { dongBoGoogle } from './google.js';
import { docCaiDat, ghiCaiDat, ghiTinHieu } from './hop-tin.js';
import { dongBoKho } from './kho.js';
import { quetHop } from './ghi-am-hop.js';
import { nhacViec } from './nhac-viec.js';
import { LA_MAY, LA_NGUOI_KHAC, NGAY_NGUOI_KHAC, TACH_TU_GOP, VI_SAO_DU_AN } from './may-tu-lam.js';
import { khongPhaiSuaDuLieu } from './nhat-ky-hanh-dong.js';
import { bamNutDuocChua, baoToChuc, baoToChucNut, nutChonNgay } from './telegram.js';
import { docTichHop } from './tich-hop.js';
import { bam, cat, congNgay, gioVN, ngayVN, thoiGianMat } from './tien-ich.js';
import { CO_NGHI_TRUNG, tachViecChoToChuc } from './viec.js';
import { COT_HEN, donViecQua, henDaQua, KHONG_DE_SAU, TU_VIEC } from './viec-qua-gio.js';


// Một dòng cho việc mới trong tin Telegram: tên, hạn, và bước đầu nếu AI đã soạn gợi ý. Đây là tin báo việc mới duy nhất.
const NHOM_NGAN = { 1: 'AI tự làm', 2: 'AI chuẩn bị, bạn quyết định', 3: 'bạn tự làm' };
const chuHan = (v) => (v.han_ngay ? ` (hạn ${v.han_ngay.slice(8, 10)}/${v.han_ngay.slice(5, 7)}${v.gio_hen ? ` ${v.gio_hen}` : ''})` : '');
export function dongViecMoi(v) {
  const han = chuHan(v);
  const nhom = /\[Gợi ý\] Nhóm ([123])/.exec(v.ghi_chu || '')?.[1];
  const buoc = nhom && /^1\. (.+)$/m.exec(v.ghi_chu || '')?.[1];
  return `- ${v.tieu_de}${han}${nhom ? `: ${NHOM_NGAN[nhom]}` : ''}${buoc ? `. Bước tiếp: ${cat(buoc, 120)}` : ''}`;
}

// Tin báo mỗi giờ: việc mới, rồi việc máy đã tự gộp, tự đóng. Dự án máy xếp nằm ngay ở dòng của việc mới. Việc mới chưa có ngày thì có một hàng nút chọn ngày
// (người dùng chọn 27/12/2026), trừ việc con: việc con theo việc cha. Mỗi việc máy làm có một nút Hoàn tác. Nút mang số của dòng; cả lượt không có nút nào
// thì dòng mở đầu bằng gạch. Tối đa 10 dòng một tin, số chạy liền sang tin sau. Trả [{ chu, nut, ma }], ma là mã các dòng
// trong tin, để lượt sau không gửi lại dòng đã tới nơi.
// Việc của người khác đứng cuối, tối đa 5 dòng, dòng máy chưa chắc rồi tới hạn gần, mỗi dòng một nút "Của tôi"; chỉ có loại này thì chưa gửi, chờ đi cùng tin sau.
const KHOI_KHAC = 'Của người khác:';
const TOI_DA_KHAC = 5;
function dongNguoiKhac(may) {
  const thuTu = ({ du_lieu: { moi, chua_chac } }) => `${chua_chac ? 0 : 1} ${moi.han_ngay || '9999'} ${moi.gio_hen || '99'}`;
  const ds = may.filter((m) => m.loai === 'may_nguoi_khac').sort((a, b) => thuTu(a).localeCompare(thuTu(b)));
  const con = ds.length - TOI_DA_KHAC;
  return ds.slice(0, TOI_DA_KHAC).map((m, i) => ({ khoi: KHOI_KHAC, ma: `m${m.id}`, m, nut: 'Của tôi',
    chu: `${m.tieu_de}${chuHan(m.du_lieu.moi)}${m.du_lieu.nguoi_nho ? `. ${m.du_lieu.nguoi_nho} nhờ` : ''}${m.du_lieu.chua_chac ? '. Có thể là việc của anh' : ''}${con > 0 && i === TOI_DA_KHAC - 1 ? `\nCòn ${con} việc nữa ở mục Của người khác, trang Việc.` : ''}` }));
}
const HOAN_TAC_LA = { may_xep_du_an: 'gỡ việc khỏi dự án', may_gop: 'tách thành việc riêng', may_dong: 'mở lại việc' };
export function tinViecMoi(dau, viec, may) {
  const xep = new Map(may.filter((m) => m.loai === 'may_xep_du_an').map((m) => [`${m.du_lieu.viec_id}:${m.du_lieu.du_an_id}`, m]));
  const dong = [
    ...viec.map((v) => {
      const m = xep.get(`${v.id}:${v.du_an_id}`);
      const co = v.nghi_trung?.replace(/ #\d+/, '').replace(/ \(giống \d+%\)$/, '');
      return { khoi: dau, ma: `v${v.id}`, m, hoiNgay: !v.han_ngay && !v.viec_cha_id && v.id, chu: [dongViecMoi(v).slice(2), m && `Dự án ${m.du_lieu.du_an} (${VI_SAO_DU_AN[m.du_lieu.cach]})`, co].filter(Boolean).join('. ') };
    }),
    ...may.filter((m) => m.loai !== 'may_xep_du_an' && m.loai !== 'may_nguoi_khac').map((m) => ({ khoi: 'Máy đã tự làm:', ma: `m${m.id}`, m, chu: m.tieu_de })),
    ...dongNguoiKhac(may),
  ].map((d, i) => ({ ...d, so: i + 1 }));
  if (dong.every((d) => d.khoi === KHOI_KHAC)) return [];
  const coNut = dong.some((d) => d.m || d.hoiNgay);
  const tin = [];
  for (const d of dong) {
    let t = tin.at(-1);
    if (!t || t.dong.length === 10 || t.chu.length > 3000) tin.push(t = { chu: '', dong: [] });
    const dauKhoi = t.dong.some((x) => x.khoi === d.khoi) ? '' : tin.some((x) => x.dong.some((y) => y.khoi === d.khoi)) ? d.khoi.replace(/:$/, ' (tiếp):') : d.khoi;
    if (dauKhoi) t.chu += `${t.chu ? '\n\n' : ''}${dauKhoi}`;
    t.chu += `\n${coNut ? `${d.so}.` : '-'} ${d.chu}`;
    t.dong.push(d);
  }
  return tin.map((t) => {
    const nut = t.dong.filter((d) => d.m).map((d) => ({ text: `${d.nut || 'Hoàn tác'} ${d.so}`, callback_data: `dx:${d.m.id}:ht` }));
    const la = Object.keys(HOAN_TAC_LA).filter((loai) => t.dong.some((d) => d.m?.loai === loai)).map((loai) => HOAN_TAC_LA[loai]);
    const chonNgay = t.dong.filter((d) => d.hoiNgay).map((d) => nutChonNgay(d.hoiNgay, d.so));
    const chuThich = [
      la.length && `Bấm Hoàn tác để ${la.join(', ').replace(/, (?=[^,]*$)/, ' hoặc ')}.`,
      t.dong.some((d) => d.khoi === KHOI_KHAC) && 'Bấm Của tôi để đưa việc vào danh sách của anh.',
      chonNgay.length && 'Việc chưa có ngày: bấm nút cùng số để chọn. Không bấm thì việc nằm lại.',
    ].filter(Boolean).join('\n');
    return {
      chu: chuThich ? `${t.chu}\n\n${chuThich}` : t.chu,
      nut: [...chonNgay, ...Array.from({ length: Math.ceil(nut.length / 3) }, (_, i) => nut.slice(i * 3, i * 3 + 3))],
      ma: t.dong.map((d) => d.ma),
    };
  });
}

// Tác vụ chạy mỗi 5 phút và lệch nhau vài phần nghìn giây: bớt 3 phút để lượt cùng giờ hôm sau tính là đủ một ngày, còn lượt trước đó thì chưa.
const NHAC_LAI_ZALO_MS = 24 * 3600000 - 3 * 60000;
// Sonicplan vừa chạy lại thì trình đọc Zalo (hỏi lệnh mỗi phút) có thể chưa kịp báo về: dưới 2 phút thì để lượt sau xét.
const CHO_SAU_KHOI_DONG_MS = 2 * 60000;

export const CAC_TAC_VU = {
  // Chỉ đề xuất; người dùng duyệt từng cặp ở trang Ghi nhớ.
  'gop-ghi-nho': async (env, bayGio) => {
    let so = 0;
    const loi = [];
    for (const tc of await cacToChuc(env)) {
      try { so += await deXuatGop(env, tc.id, bayGio); } catch (e) { loi.push(`${tc.id}: ${String(e.message).slice(0, 100)}`); }
    }
    if (loi.length) throw new Error(`Tìm ghi nhớ trùng: ${loi.join('; ')}`);
    return { so_muc: so, ghi_chu: `${so} cặp ghi nhớ mới có thể trùng, chờ duyệt` };
  },
  'hoc-hang-ngay': async (env, bayGio) => {
    let so = 0;
    const loi = [];
    for (const tc of await cacToChuc(env)) {
      if (!(await docLuong(env, tc.id)).bat['hoc-hang-ngay']) continue;
      try {
        const kq = await hocHangNgay(env, tc.id, bayGio);
        if (!kq.bo_qua) so++;
      } catch (e) { loi.push(`${tc.id}: ${String(e.message).slice(0, 100)}`); }
    }
    if (loi.length) throw new Error(`Học hằng ngày: ${loi.join('; ')}`);
    return { so_muc: so, ghi_chu: `Đã tổng hợp lựa chọn cho ${so} tổ chức` };
  },
  'tu-kiem': async (env, bayGio) => {
    await env.CSDL.prepare(
      `INSERT INTO tin_hieu (to_chuc_id, nguon, lan_cuoi, ghi_chu) VALUES ('', 'hen-gio', ?1, 'Tự kiểm mỗi giờ')
       ON CONFLICT (to_chuc_id, nguon) DO UPDATE SET lan_cuoi = excluded.lan_cuoi`,
    ).bind(bayGio).run();
    // Bảo đảm Telegram gửi cả lượt bấm nút (đăng ký lại một lần sau khi nâng cấp); lỗi thì bỏ qua.
    await bamNutDuocChua(env).catch((e) => console.error('Đăng ký nút Telegram lỗi', e));
    return { so_muc: 1, ghi_chu: 'Hẹn giờ chạy bình thường' };
  },

  'dong-bo-google': async (env) => {
    const { results } = await env.CSDL.prepare(`SELECT DISTINCT to_chuc_id FROM cai_dat WHERE khoa = 'tich_hop_google'`).all();
    if (!results.length) return { bo_qua: true };
    let thu = 0;
    let viec = 0;
    const loi = [];
    for (const { to_chuc_id: id } of results) {
      if (!(await docLuong(env, id)).bat['dong-bo-google']) continue;
      try {
        const kq = await dongBoGoogle(env, id);
        if (!kq) continue;
        thu += kq.thu;
        viec += kq.day_len + kq.ve_lai + kq.lich_ve;
        loi.push(...kq.loi);
      } catch (e) {
        await ghiTinHieu(env, id, 'google', `Lỗi ${String(e.message).slice(0, 120)}`);
        loi.push(String(e.message).slice(0, 80));
      }
    }
    if (loi.length && !thu && !viec) throw new Error(loi.join('; '));
    return { so_muc: thu + viec, ghi_chu: `${thu} thư mới, ${viec} việc đồng bộ${loi.length ? `, ${loi.length} lỗi` : ''}` };
  },

  'luu-kho': async (env) => {
    const { results } = await env.CSDL.prepare(`SELECT DISTINCT to_chuc_id FROM cai_dat WHERE khoa = 'tich_hop_kho_drive'`).all();
    if (!results.length) return { bo_qua: true };
    let muc = 0;
    const loi = [];
    for (const { to_chuc_id: id } of results) {
      if (!(await docLuong(env, id)).bat['luu-kho']) continue;
      try {
        const kq = await dongBoKho(env, id);
        if (!kq) continue;
        muc += kq.tep + kq.tin + kq.bo_nho + kq.viec + kq.du_an;
        loi.push(...kq.loi);
      } catch (e) {
        await ghiTinHieu(env, id, 'kho', `Lỗi ${String(e.message).slice(0, 120)}`);
        loi.push(String(e.message).slice(0, 80));
      }
    }
    if (loi.length && !muc) throw new Error(loi.join('; '));
    return { so_muc: muc, ghi_chu: `Lưu ${muc} mục vào Drive kho${loi.length ? `, ${loi.length} lỗi` : ''}` };
  },

  'quet-hop': async (env) => {
    const { results } = await env.CSDL.prepare(`SELECT DISTINCT to_chuc_id FROM cai_dat WHERE khoa = 'hop_thu_muc'`).all();
    if (!results.length) return { bo_qua: true };
    let moi = 0;
    const loi = [];
    for (const { to_chuc_id: id } of results) {
      if (!(await docLuong(env, id)).bat['quet-hop']) continue;
      try {
        const kq = await quetHop(env, id);
        if (!kq) continue;
        moi += kq.moi + kq.bo_sung;
        loi.push(...kq.loi);
      } catch (e) {
        await ghiTinHieu(env, id, 'hop', `Lỗi ${String(e.message).slice(0, 120)}`);
        loi.push(String(e.message).slice(0, 80));
      }
    }
    if (loi.length && !moi) throw new Error(loi.join('; '));
    return { so_muc: moi, ghi_chu: `${moi} cuộc họp mới hoặc có thêm tệp${loi.length ? `, ${loi.length} lỗi` : ''}` };
  },

  'giao-github': async (env) => {
    const { results } = await env.CSDL.prepare(`SELECT DISTINCT to_chuc_id FROM cai_dat WHERE khoa = 'tich_hop_github'`).all();
    if (!results.length) return { bo_qua: true };
    let soViec = 0;
    const loi = [];
    for (const { to_chuc_id: id } of results) {
      if (!(await docLuong(env, id)).bat['giao-github']) continue;
      const cauHinh = await docTichHop(env, id, 'github');
      if (!cauHinh) continue;
      const { results: viec } = await env.CSDL.prepare(
        `SELECT id, tieu_de, ghi_chu, han_ngay, gio_hen FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND nhom = 'claude_tu_lam' AND github_issue IS NULL ORDER BY id LIMIT 5`,
      ).bind(id).all();
      const giao = [];
      for (const v of viec) {
        try {
          const kq = await taoIssue(cauHinh, v);
          await env.CSDL.prepare('UPDATE viec SET github_issue = ?1 WHERE id = ?2 AND to_chuc_id = ?3').bind(kq.so, v.id, id).run();
          giao.push(`- #${kq.so} ${v.tieu_de}`);
        } catch (e) {
          loi.push(String(e.message).slice(0, 100));
          break; // lỗi token hoặc kho thì các việc sau cũng lỗi, lượt sau thử lại
        }
      }
      await ghiTinHieu(env, id, 'github', loi.length ? `Lỗi ${loi[0]}` : giao.length ? `Giao ${giao.length} việc` : 'Không có việc mới để giao');
      if (giao.length) {
        soViec += giao.length;
        await baoToChuc(env, id, `Đã giao ${giao.length} việc cho Claude trên ${cauHinh.repo}:\n${giao.join('\n')}`);
      }
    }
    if (loi.length && !soViec) throw new Error(loi.join('; '));
    return { so_muc: soViec, ghi_chu: soViec ? `Giao ${soViec} việc sang GitHub` : 'Không có việc mới để giao' };
  },

  'tach-viec': async (env) => {
    const { results } = await env.CSDL.prepare('SELECT DISTINCT to_chuc_id FROM tin_nhan WHERE da_tach = 0').all();
    // Tin kẹt ở trạng thái "đang xử lý" quá 15 phút (lượt trước bị ngắt) thì trả về hàng chờ.
    await env.CSDL.prepare(`UPDATE tin_nhan SET da_tach = 0 WHERE da_tach = 2 AND tach_luc < ?1`)
      .bind(new Date(Date.now() - 15 * 60000).toISOString())
      .run();
    let soTin = 0;
    let soViec = 0;
    let soAi = 0;
    let soTrung = 0;
    let soLienKet = 0;
    let duPhong = false;
    let tamDung = null;
    const loiToChuc = [];
    for (const { to_chuc_id: id } of results) {
      // Một tổ chức lỗi không được làm các tổ chức sau bị bỏ qua cả lượt.
      try {
        if (!(await docLuong(env, id)).bat['tach-viec']) continue;
        const kq = await tachViecChoToChuc(env, id);
        soTin += kq.so_tin;
        soViec += kq.so_viec;
        soAi += kq.so_ai || 0;
        soTrung += kq.so_trung || 0;
        soLienKet += kq.so_lien_ket || 0;
        duPhong ||= Boolean(kq.du_phong);
      } catch (e) {
        // Đang tạm dừng vì hết hạn mức ngày: tin còn nguyên ở hàng chờ, không phải sự cố mới.
        if (e.tamDung) { tamDung = e.den; continue; }
        console.error('Tách việc lỗi ở tổ chức', id, e);
        loiToChuc.push(`tổ chức ${id}: ${String(e.message || e).slice(0, 100)}`);
      }
    }
    if (loiToChuc.length && !soViec && !soTin) throw new Error(loiToChuc.join('; '));
    const chiTiet = `AI thấy ${soAi} việc, trùng ${soTrung}, gắn vào việc cũ ${soLienKet}${duPhong ? ', dùng AI dự phòng' : ''}${loiToChuc.length ? `, lỗi ${loiToChuc.length} tổ chức` : ''}`;
    // Tạm dừng thì không ghi nhật ký mỗi 5 phút; trang Tổng quan đã báo, tin chờ tới khi hạn mức đặt lại.
    if (tamDung && !soTin) return { bo_qua: true };
    const ghiChuTamDung = tamDung ? `; Workers AI hết hạn mức ngày, tin còn lại được giữ tới ${moTaLucDatLai(tamDung)}` : '';
    return { so_muc: soViec, ghi_chu: soTin ? `Đọc ${soTin} tin, thêm ${soViec} việc (${chiTiet})${ghiChuTamDung}` : 'Không có tin mới' };
  },

  'bao-viec-moi': async (env, bayGio) => {
    const gio = gioVN(bayGio);
    // Tắt mục này lâu ngày rồi bật lại thì chỉ báo việc của 2 ngày gần nhất, khỏi dội một loạt tin cũ.
    const xaNhat = new Date(Date.parse(bayGio) - 2 * 86400000).toISOString();
    let soBao = 0;
    const loi = [];
    for (const tc of await cacToChuc(env)) {
      const lg = await docLuong(env, tc.id);
      // Giờ yên lặng: không báo, mốc không tiến nên buổi sáng gộp thành một tin.
      if (!lg.bat['bao-viec-moi'] || dangYenLang(gio, lg.nguong)) continue;
      try {
        const lanTruoc = (await docCaiDat(env, tc.id, 'bao_viec_luc')) || new Date(Date.now() - 3600000).toISOString();
        const moc = lanTruoc < xaNhat ? xaNhat : lanTruoc;
        // Việc của người khác có khi phải chờ mấy ngày mới có tin khác để đi cùng, và mỗi tin chỉ nêu 5 dòng nên không sợ dội.
        const mocKhac = [lanTruoc, new Date(Date.parse(bayGio) - NGAY_NGUOI_KHAC * 86400000).toISOString()].sort()[1];
        // Lượt trước gửi dở thì mốc chưa tiến; các dòng đã tới nơi nằm ở đây để không gửi lặp mỗi giờ.
        const daToi = new Set(JSON.parse((await docCaiDat(env, tc.id, 'bao_viec_da_gui')) || '[]'));
        // Chỉ lấy tới giờ chạy: dòng ghi trong lúc tác vụ đang chạy để lượt sau báo, khỏi báo hai lần.
        const [{ results }, { results: may }] = await env.CSDL.batch([
          env.CSDL.prepare(`SELECT ${COT_HEN}, v.ghi_chu, v.du_an_id, ${CO_NGHI_TRUNG} AS nghi_trung FROM ${TU_VIEC} WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'mo' AND ${KHONG_DE_SAU} AND v.tao_luc > ?2 AND v.tao_luc <= ?3 AND NOT ${TACH_TU_GOP} ORDER BY v.id`).bind(tc.id, moc, bayGio),
          env.CSDL.prepare(`SELECT id, loai, tieu_de, du_lieu FROM de_xuat_tro_ly WHERE to_chuc_id = ?1 AND ${LA_MAY} AND trang_thai = 'duyet' AND tao_luc > CASE WHEN ${LA_NGUOI_KHAC} THEN ?4 ELSE ?2 END AND tao_luc <= ?3 ORDER BY id`).bind(tc.id, moc, bayGio, mocKhac),
        ]);
        const moi = results.filter((v) => !daToi.has(`v${v.id}`) && !henDaQua(v, bayGio)); // tin về muộn: cuộc hẹn đã qua giờ thì không còn gì để làm
        const dau = gio === lg.nguong.yen_den ? `Trong đêm có ${moi.length} việc mới từ tin nhắn:` : `${moi.length} việc mới từ tin nhắn:`;
        const tin = tinViecMoi(dau, moi, may.filter((m) => !daToi.has(`m${m.id}`)).map((m) => ({ ...m, du_lieu: JSON.parse(m.du_lieu) })));
        if (!tin.length) continue;
        let daGui = false;
        let hong = null;
        for (const t of tin) {
          try {
            daGui = await (t.nut.length ? baoToChucNut(env, tc.id, t.chu, t.nut) : baoToChuc(env, tc.id, t.chu));
            t.ma.forEach((ma) => daToi.add(ma));
            await ghiCaiDat(env, tc.id, 'bao_viec_da_gui', JSON.stringify([...daToi]));
          } catch (e) {
            hong = e;
            if (e.trangThai !== 400) break; // 400 là chê riêng tin này; bot bị chặn hay Telegram đang hỏng thì các tin sau cũng không tới
          }
        }
        if (daGui) soBao++;
        if (hong) throw hong;
        await ghiCaiDat(env, tc.id, 'bao_viec_luc', bayGio);
        await ghiCaiDat(env, tc.id, 'bao_viec_da_gui', '[]');
      } catch (e) {
        loi.push(`${tc.id}: ${String(e.message).slice(0, 100)}`);
      }
    }
    if (loi.length && !soBao) throw new Error(`Báo việc mới: ${loi.join('; ')}`);
    if (!soBao) return { bo_qua: true };
    return { so_muc: soBao, ghi_chu: `Báo ${soBao} tổ chức${loi.length ? `, ${loi.length} lỗi: ${loi.join('; ')}` : ''}` };
  },

  'canh-zalo': async (env, bayGio) => {
    // Trình đọc Zalo hỏi lệnh mỗi phút, đó là tín hiệu. Sập, mất mạng hay mất đăng nhập và chờ quét QR thì đều ngừng hỏi.
    const gio = gioVN(bayGio);
    if (env.KHOI_DONG && Date.parse(bayGio) - Date.parse(env.KHOI_DONG) < CHO_SAU_KHOI_DONG_MS) return { so_muc: 0, ghi_chu: 'Sonicplan vừa chạy lại, chờ lượt sau mới xét tín hiệu Zalo' };
    const { results } = await env.CSDL.prepare(
      `SELECT k.to_chuc_id, h.lan_cuoi FROM (SELECT DISTINCT to_chuc_id FROM khoa_truy_cap WHERE loai = 'zalo') k
       LEFT JOIN tin_hieu h ON h.to_chuc_id = k.to_chuc_id AND h.nguon = 'zalo'`,
    ).all();
    let soBao = 0;
    const mat = []; // số phút của từng máy đang mất tín hiệu, kể cả khi lượt này không gửi gì
    let chuaNoi = false;
    for (const r of results) {
      if (!r.lan_cuoi) continue;
      const lg = await docLuong(env, r.to_chuc_id);
      const th = xetTinHieuZalo(r.lan_cuoi, lg.nguong, bayGio);
      if (!lg.bat['canh-zalo'] || !th.mat) continue;
      mat.push(th.phut);
      if (dangYenLang(gio, lg.nguong)) continue;
      // Mỗi lần mất tín hiệu báo ngay một lần, rồi nhắc lại mỗi ngày một lần tới khi có tín hiệu.
      const daBao = (await docCaiDat(env, r.to_chuc_id, 'zalo_da_bao')) === r.lan_cuoi;
      const baoLuc = daBao ? Date.parse((await docCaiDat(env, r.to_chuc_id, 'zalo_bao_luc')) || '') : NaN;
      if (Date.parse(bayGio) - baoLuc < NHAC_LAI_ZALO_MS) continue;
      const lau = thoiGianMat(th.phut);
      const dau = daBao ? `Nhắc lại: đã ${lau} chưa nhận được tín hiệu Zalo` : `Cảnh báo: ${lau} không nhận được tín hiệu Zalo`;
      const daGui = await baoToChuc(env, r.to_chuc_id, `${dau} (lần cuối ${gioDayDuVN(r.lan_cuoi)}). Tin Zalo từ lúc đó chưa vào Sonicplan. Thường là Zalo đã đăng xuất và đang chờ quét mã QR: mở Claude, nhắn "đăng nhập lại Zalo cho Sonicplan" rồi quét mã bằng điện thoại. Nếu không phải, kiểm tra dịch vụ zalo-listener trên VPS.`);
      if (!daGui) { chuaNoi = true; continue; }
      await ghiCaiDat(env, r.to_chuc_id, 'zalo_da_bao', r.lan_cuoi);
      await ghiCaiDat(env, r.to_chuc_id, 'zalo_bao_luc', bayGio);
      soBao++;
    }
    if (!mat.length) return { so_muc: 0, ghi_chu: 'Tín hiệu ổn', gop_theo_gio: true };
    const moTa = mat.length > 1 ? `Mất tín hiệu ${mat.length} máy, lâu nhất ${thoiGianMat(Math.max(...mat))}` : `Mất tín hiệu ${thoiGianMat(mat[0])}`;
    return { so_muc: soBao, ghi_chu: `${moTa}${soBao ? ', đã báo Telegram' : ''}${chuaNoi ? ', chưa báo được vì chưa nối Telegram' : ''}` };
  },

  'canh-viec': async (env, bayGio) => {
    // So danh sách việc với lần trước: việc biến mất (xóa hoặc hủy) từ 10 việc, hoặc từ 5 việc chưa xong, thì báo.
    let soBao = 0;
    for (const tc of await cacToChuc(env)) {
      const lg = await docLuong(env, tc.id);
      if (!lg.bat['canh-viec']) continue;
      const { results } = await env.CSDL.prepare(`SELECT id, tieu_de, trang_thai FROM viec WHERE to_chuc_id = ?1 AND trang_thai != 'huy'`).bind(tc.id).all();
      const khoa = `canh-viec/${tc.id}/gan-nhat.json`;
      const cu = await env.TEP.get(khoa);
      const truoc = cu ? await cu.json().catch(() => null) : null;
      if (Array.isArray(truoc)) {
        const con = new Set(results.map((v) => v.id));
        // Việc người dùng tự bấm Bỏ trên Telegram, hay hủy khi dọn dữ liệu, là mất có chủ ý nên không đếm. Việc hủy trên web không kèm nhãn thì vẫn đếm, vì
        // lệnh sửa qua MCP cũng ghi y như vậy.
        const { results: chuY } = await env.CSDL.prepare(
          `SELECT v.id FROM viec v WHERE v.to_chuc_id = ?1 AND v.trang_thai = 'huy' AND v.id IN (SELECT value FROM json_each(?2)) AND (
             SELECT h.loai = 'nut_bo' OR (h.loai = 'web_huy' AND NOT (${khongPhaiSuaDuLieu('h')})) FROM nhat_ky_hanh_dong h WHERE h.to_chuc_id = v.to_chuc_id AND h.viec_id = v.id
               AND h.loai IN ('nut_bo', 'web_huy', 'nut_xong', 'web_xong', 'nut_mo_lai', 'web_mo_lai') ORDER BY h.id DESC LIMIT 1)`,
        ).bind(tc.id, JSON.stringify(truoc.map((v) => v.id))).all();
        for (const v of chuY) con.add(v.id);
        const mat = truoc.filter((v) => !con.has(v.id));
        const matMo = mat.filter((v) => v.trang_thai === 'mo');
        if (mat.length >= lg.nguong.mat_viec || matMo.length >= lg.nguong.mat_viec_mo) {
          // Giữ danh sách trước khi mất để khôi phục.
          await env.TEP.put(`canh-viec/${tc.id}/truoc-${bayGio.slice(0, 13).replace('T', '-')}.json`, JSON.stringify(truoc), { httpMetadata: { contentType: 'application/json' } });
          const ten = mat.slice(0, 15).map((v) => `- ${v.tieu_de}`).join('\n');
          await baoToChuc(env, tc.id, `Cảnh báo: ${mat.length} việc biến mất trong một giờ (${matMo.length} chưa xong). Nếu không phải bạn tự hủy, xem lại trang Việc.\n${ten}${mat.length > 15 ? `\n... và ${mat.length - 15} việc nữa` : ''}\nDanh sách trước khi mất đã được lưu trong kho tệp.`);
          soBao++;
        }
      }
      await env.TEP.put(khoa, JSON.stringify(results), { httpMetadata: { contentType: 'application/json' } });
    }
    return { so_muc: soBao, ghi_chu: soBao ? `Cảnh báo ${soBao} tổ chức` : 'Không có việc nào mất bất thường' };
  },

  'nhac-viec': nhacViec,
  'ban-tin': banTinNgay,
  'goi-y': goiYMoi,
  'quet-de-xuat': (env, bayGio) => quetDeXuat(env, bayGio),
  'cham-viec': chamViecMoi,
  'bao-cao-tuan': baoCaoTuan,

  // PM dặn 26/12/2026: không đổi hạn việc nào. Trước đó 23h dời mọi việc chưa xong sang mai và tự ghi xong việc đã dời 3 lần,
  // nên cuộc họp đã diễn ra quay lại bản tin mỗi sáng và mất ngày hẹn thật.
  'don-cuoi-ngay': async (env, bayGio) => {
    const mai = congNgay(ngayVN(bayGio), 1);
    let [soNang, soHen, soCat] = [0, 0, 0];
    const loiToChuc = [];
    for (const tc of await cacToChuc(env)) {
      try {
        if (!(await docLuong(env, tc.id)).bat['don-cuoi-ngay']) continue;
        const don = await donViecQua(env, tc.id, bayGio);
        soHen += don.hen;
        soCat += don.cat;
        // Ưu tiên theo hạn: việc hạn đến hết ngày mai (gồm việc quá hạn) thành "cao". Chỉ nâng, không hạ, vì AI có thể đã
        // xếp "cao" do người yêu cầu quan trọng.
        const nang = await env.CSDL.prepare(
          `UPDATE viec SET uu_tien = 'cao' WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay IS NOT NULL AND han_ngay <= ?2 AND COALESCE(uu_tien, '') <> 'cao'`,
        ).bind(tc.id, mai).run();
        soNang += nang.meta.changes || 0;
      } catch (e) {
        // Một tổ chức lỗi không được làm các tổ chức sau không được dọn; báo lỗi sau khi đã chạy hết, như sao-luu.
        console.error('Dọn cuối ngày lỗi ở tổ chức', tc.id, e);
        loiToChuc.push(`tổ chức ${tc.id}: ${String(e.message || e).slice(0, 100)}`);
      }
    }
    const chu = [soHen ? `Tự đóng ${soHen} cuộc hẹn đã qua` : 'Không có cuộc hẹn nào cần đóng', soCat && `cất ${soCat} việc vào Để sau`, soNang && `nâng ưu tiên ${soNang} việc sắp đến hạn`];
    const ghiChu = `${chu.filter(Boolean).join(', ')}. Giữ nguyên hạn mọi việc`;
    if (loiToChuc.length) throw new Error(`Dọn lỗi ở ${loiToChuc.length} tổ chức (${loiToChuc.join('; ')}). Phần còn lại: ${ghiChu}`);
    return { so_muc: soHen + soCat, ghi_chu: ghiChu };
  },

  'sao-luu': async (env, bayGio) => {
    let soToChuc = 0;
    const loiToChuc = [];
    for (const tc of await cacToChuc(env)) {
      try {
        if (!(await docLuong(env, tc.id)).bat['sao-luu']) continue;
        const [viec, tin, tep, caiDat, ghiNho, duAn, suKien, luotClaude, chanTin] = await env.CSDL.batch([
          env.CSDL.prepare('SELECT * FROM viec WHERE to_chuc_id = ?1').bind(tc.id),
          env.CSDL.prepare('SELECT * FROM tin_nhan WHERE to_chuc_id = ?1 AND thoi_diem >= ?2').bind(tc.id, new Date(Date.now() - 90 * 86400000).toISOString()),
          env.CSDL.prepare('SELECT * FROM tep WHERE to_chuc_id = ?1').bind(tc.id),
          env.CSDL.prepare(`SELECT khoa, gia_tri FROM cai_dat WHERE to_chuc_id = ?1 AND khoa NOT LIKE '%ma_noi%' AND khoa NOT LIKE 'tich_hop%' AND khoa <> 'google_state'`).bind(tc.id),
          env.CSDL.prepare('SELECT * FROM ghi_nho WHERE to_chuc_id = ?1').bind(tc.id),
          // Dự án và lịch sử dự án: thiếu thì việc khôi phục lại trỏ tới dự án không còn (thử khôi phục 13/10/2026).
          env.CSDL.prepare('SELECT * FROM du_an WHERE to_chuc_id = ?1').bind(tc.id),
          env.CSDL.prepare('SELECT * FROM viec_su_kien WHERE to_chuc_id = ?1').bind(tc.id),
          env.CSDL.prepare('SELECT id, to_chuc_id, viec_id, trang_thai, dan, ket_qua, nhanh, pr, nhat_ky, danh_gia, tao_luc, cap_nhat_luc FROM luot_claude WHERE to_chuc_id = ?1').bind(tc.id),
          env.CSDL.prepare('SELECT * FROM nguon_chan WHERE to_chuc_id = ?1').bind(tc.id),
        ]);
        const banSao = {
          cau_hoi_ai: (await env.CSDL.prepare('SELECT * FROM cau_hoi_ai WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          tai_khoan_tien: (await env.CSDL.prepare('SELECT * FROM tai_khoan_tien WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          giao_dich: (await env.CSDL.prepare('SELECT * FROM giao_dich WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          quy_tac_chi: (await env.CSDL.prepare('SELECT * FROM quy_tac_chi WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          thu_ngan_hang_cho: (await env.CSDL.prepare('SELECT * FROM thu_ngan_hang_cho WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          dashboard_de_xuat: (await env.CSDL.prepare('SELECT * FROM dashboard_de_xuat WHERE to_chuc_id = ?1').bind(tc.id).all()).results,
          to_chuc: tc, luc: bayGio, viec: viec.results, tin_nhan: tin.results, tep: tep.results, cai_dat: caiDat.results, ghi_nho: ghiNho.results,
          du_an: duAn.results, viec_su_kien: suKien.results, luot_claude: luotClaude.results, nguon_chan: chanTin.results,
        };
        await env.TEP.put(`sao-luu/${tc.id}/${ngayVN(bayGio)}.json`, JSON.stringify(banSao), {
          httpMetadata: { contentType: 'application/json' },
        });
        soToChuc++;
      } catch (e) {
        // Một tổ chức lỗi không được làm các tổ chức sau không có bản sao; báo lỗi sau khi đã chạy hết.
        console.error('Sao lưu lỗi ở tổ chức', tc.id, e);
        loiToChuc.push(`tổ chức ${tc.id}: ${String(e.message || e).slice(0, 100)}`);
      }
    }
    // Tổ chức đã xóa quá 30 ngày: xóa hẳn tệp và bản sao. Nhật ký truy cập giữ 1 năm.
    const soDon = await donTepDaXoa(env, new Date(bayGio));
    await env.CSDL.prepare('DELETE FROM nhat_ky_truy_cap WHERE luc < ?1').bind(new Date(Date.parse(bayGio) - 365 * 86400000).toISOString()).run();
    if (loiToChuc.length) throw new Error(`Sao lưu ${soToChuc} tổ chức, lỗi ${loiToChuc.length}: ${loiToChuc.join('; ')}`);
    return { so_muc: soToChuc, ghi_chu: cat(`Sao lưu ${soToChuc} tổ chức vào kho tệp${soDon ? `, xóa hẳn tệp của ${soDon} tổ chức đã xóa` : ''}`, 200) };
  },
};

// Tác vụ lỗi thì nhắn Telegram, cùng một lỗi nhiều nhất một lần trong 6 giờ dù nhiều tác vụ cùng dính (khỏi dồn tin).
export async function baoLoiTacVu(env, tv, bayGio, thongBao) {
  const khoa = `loi_bao_${(await bam(String(thongBao).slice(0, 120))).slice(0, 16)}`;
  const truoc = await docCaiDat(env, '', khoa);
  if (truoc && Date.parse(bayGio) - Date.parse(truoc) < 6 * 3600000) return;
  await ghiCaiDat(env, '', khoa, bayGio);
  for (const tc of await cacToChuc(env)) {
    await baoToChuc(env, tc.id, `Tác vụ "${tv.ten}" bị lỗi lúc ${gioDayDuVN(bayGio)}.\nLỗi: ${String(thongBao).slice(0, 300)}`).catch(() => {});
  }
}
