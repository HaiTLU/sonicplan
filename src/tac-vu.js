// Việc từng tác vụ hẹn giờ làm. Tác vụ chạy cho mọi tổ chức một lượt, ghi một dòng nhật ký chung.

import { docLuong, dangYenLang } from './luong.js';
import { hocHangNgay } from './hoc-hang-ngay.js';
import { deXuatGop } from './gop-ghi-nho.js';
import { chamViecMoi } from './hieu-suat.js';
import { moTaLucDatLai } from './han-muc-ai.js';
import { donTepDaXoa } from './xoa-to-chuc.js';
import { quetDeXuat } from './de-xuat-tro-ly.js';
import { SO_LAN_DOI_NHAC, banTinNgay, baoCaoTuan, cacToChuc, goiYMoi, gioDayDuVN } from './ban-tin.js';
import { CON_HEN_HOI } from './viec-giao.js';
import { taoIssue } from './github.js';
import { dongBoGoogle } from './google.js';
import { docCaiDat, ghiCaiDat, ghiTinHieu } from './hop-tin.js';
import { dongBoKho } from './kho.js';
import { quetHop } from './ghi-am-hop.js';
import { nhacViec } from './nhac-viec.js';
import { ghiHanhDong } from './nhat-ky-hanh-dong.js';
import { bamNutDuocChua, baoToChuc } from './telegram.js';
import { docTichHop } from './tich-hop.js';
import { bam, cat, congNgay, gioVN, ngayVN } from './tien-ich.js';
import { tachViecChoToChuc } from './viec.js';


// Một dòng cho việc mới trong tin Telegram: tên, hạn, và bước đầu nếu AI đã soạn gợi ý. Đây là tin báo việc mới duy nhất.
const NHOM_NGAN = { 1: 'AI tự làm', 2: 'AI chuẩn bị, bạn quyết định', 3: 'bạn tự làm' };
export function dongViecMoi(v) {
  const han = v.han_ngay ? ` (hạn ${v.han_ngay.slice(8, 10)}/${v.han_ngay.slice(5, 7)}${v.gio_hen ? ` ${v.gio_hen}` : ''})` : '';
  const nhom = /\[Gợi ý\] Nhóm ([123])/.exec(v.ghi_chu || '')?.[1];
  const buoc = nhom && /^1\. (.+)$/m.exec(v.ghi_chu || '')?.[1];
  return `- ${v.tieu_de}${han}${nhom ? `: ${NHOM_NGAN[nhom]}` : ''}${buoc ? `. Bước tiếp: ${cat(buoc, 120)}` : ''}`;
}

// Tác vụ chạy mỗi giờ và lệch nhau vài phần nghìn giây, nên lấy 23,5 giờ để lượt cùng giờ hôm sau vẫn tính là đủ một ngày.
const NHAC_LAI_ZALO_MS = 23.5 * 3600000;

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
        `SELECT id, tieu_de, ghi_chu, han_ngay, gio_hen FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND nhom = 'claude_tu_lam' AND github_issue IS NULL ORDER BY id LIMIT 5`,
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
    let soBao = 0;
    for (const tc of await cacToChuc(env)) {
      const lg = await docLuong(env, tc.id);
      // Giờ yên lặng: không báo, mốc không tiến nên buổi sáng gộp thành một tin.
      if (!lg.bat['bao-viec-moi'] || dangYenLang(gio, lg.nguong)) continue;
      const moc = (await docCaiDat(env, tc.id, 'bao_viec_luc')) || new Date(Date.now() - 3600000).toISOString();
      const { results } = await env.CSDL.prepare(
        `SELECT tieu_de, han_ngay, gio_hen, ghi_chu FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND tao_luc > ?2 ORDER BY id LIMIT 15`,
      ).bind(tc.id, moc).all();
      if (!results.length) continue;
      const dong = results.map(dongViecMoi);
      const dau = gio === lg.nguong.yen_den ? `Trong đêm có ${results.length} việc mới từ tin nhắn:` : `${results.length} việc mới từ tin nhắn:`;
      if (await baoToChuc(env, tc.id, `${dau}\n${dong.join('\n')}`)) soBao++;
      await ghiCaiDat(env, tc.id, 'bao_viec_luc', bayGio);
    }
    if (!soBao) return { bo_qua: true };
    return { so_muc: soBao, ghi_chu: `Báo ${soBao} tổ chức` };
  },

  'canh-zalo': async (env, bayGio) => {
    const gio = gioVN(bayGio);
    const { results } = await env.CSDL.prepare(
      `SELECT k.to_chuc_id, h.lan_cuoi FROM (SELECT DISTINCT to_chuc_id FROM khoa_truy_cap WHERE loai = 'zalo') k
       LEFT JOIN tin_hieu h ON h.to_chuc_id = k.to_chuc_id AND h.nguon = 'zalo'`,
    ).all();
    let soBao = 0;
    const mat = []; // số giờ của từng máy đang mất tín hiệu, kể cả khi lượt này không gửi gì
    let chuaNoi = false;
    for (const r of results) {
      if (!r.lan_cuoi) continue;
      const lg = await docLuong(env, r.to_chuc_id);
      const gioIm = (Date.parse(bayGio) - Date.parse(r.lan_cuoi)) / 3600000;
      if (!lg.bat['canh-zalo'] || gioIm < lg.nguong.zalo_im_gio) continue;
      mat.push(Math.floor(gioIm));
      if (dangYenLang(gio, lg.nguong)) continue;
      // Mỗi lần mất tín hiệu báo ngay một lần, rồi nhắc lại mỗi ngày một lần tới khi có tín hiệu.
      const daBao = (await docCaiDat(env, r.to_chuc_id, 'zalo_da_bao')) === r.lan_cuoi;
      const baoLuc = daBao ? Date.parse((await docCaiDat(env, r.to_chuc_id, 'zalo_bao_luc')) || '') : NaN;
      if (Date.parse(bayGio) - baoLuc < NHAC_LAI_ZALO_MS) continue;
      const dau = daBao ? `Nhắc lại: đã ${Math.floor(gioIm)} giờ chưa nhận được tin Zalo` : `Cảnh báo: ${Math.floor(gioIm)} giờ không nhận được tin Zalo`;
      const daGui = await baoToChuc(env, r.to_chuc_id, `${dau} (lần cuối ${gioDayDuVN(r.lan_cuoi)}). Kiểm tra dịch vụ zalo-listener trên VPS có đang chạy không và có mã QR chờ quét không.`);
      if (!daGui) { chuaNoi = true; continue; }
      await ghiCaiDat(env, r.to_chuc_id, 'zalo_da_bao', r.lan_cuoi);
      await ghiCaiDat(env, r.to_chuc_id, 'zalo_bao_luc', bayGio);
      soBao++;
    }
    if (!mat.length) return { so_muc: 0, ghi_chu: 'Tín hiệu ổn' };
    const moTa = mat.length > 1 ? `Mất tín hiệu ${mat.length} máy, lâu nhất ${Math.max(...mat)} giờ` : `Mất tín hiệu ${mat[0]} giờ`;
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

  'don-cuoi-ngay': async (env, bayGio) => {
    const homNay = ngayVN(bayGio);
    const mai = congNgay(homNay, 1);
    let so = 0;
    let soNang = 0;
    let soTuXong = 0;
    let soLich = 0;
    // Giờ phút Việt Nam lúc chạy (HH:MM), để biết sự kiện hôm nay đã qua chưa.
    const gioNay = new Date(Date.parse(bayGio) + 7 * 3600 * 1000).toISOString().slice(11, 16);
    // Sự kiện lấy từ Lịch: không dời sang mai, vì cuộc họp đã qua thì không còn gì để làm.
    const LA_LICH = "COALESCE(nguon, '') IN ('lich', 'lich_tlu')"; // nguon NULL không được làm cả điều kiện NOT thành NULL
    for (const tc of await cacToChuc(env)) {
      if (!(await docLuong(env, tc.id)).bat['don-cuoi-ngay']) continue;
      // PM dặn 17/12/2026: sự kiện lấy từ Lịch (có giờ hay cả ngày) đã qua thì tự đóng, giữ đúng ngày diễn ra.
      // Trừ việc đã giao người khác còn hẹn hỏi lại, như quy tắc tự xong bên dưới.
      // Việc con tách từ cuộc họp mang nguon của việc cha nhưng là việc cần làm: không tự đóng.
      const dkLich = `to_chuc_id = ?1 AND trang_thai = 'mo' AND ${LA_LICH} AND viec_cha_id IS NULL AND han_ngay IS NOT NULL
        AND (han_ngay < ?2 OR (han_ngay = ?2 AND (gio_hen IS NULL OR gio_hen <= ?3))) AND NOT ${CON_HEN_HOI}`;
      const { results: lichQua } = await env.CSDL.prepare(`SELECT id FROM viec WHERE ${dkLich}`).bind(tc.id, homNay, gioNay).all();
      if (lichQua.length) {
        await env.CSDL.batch([
          env.CSDL.prepare(
            `INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'xong', 'Sự kiện Lịch đã qua: ' || tieu_de, ?4 FROM viec WHERE ${dkLich}`,
          ).bind(tc.id, homNay, gioNay, bayGio),
          env.CSDL.prepare(`UPDATE viec SET trang_thai = 'xong', xong_luc = ?4, cap_nhat_luc = ?4 WHERE ${dkLich}`).bind(tc.id, homNay, gioNay, bayGio),
        ]);
        for (const v of lichQua) await ghiHanhDong(env, tc.id, { nguon: 'he_thong', loai: 'tu_xong', viecId: v.id, truoc: 'mo', sau: 'xong', luc: bayGio });
        soLich += lichQua.length;
      }
      // PM dặn 12/12/2026: việc đã tự dời đủ 3 lần mà vẫn chưa bấm xong thì không dời lần thứ 4, mặc định là xong.
      // Trừ việc đã giao người khác mà chưa nhắc hỏi lại: đóng thì lời hẹn hỏi lại mất theo.
      // Sự kiện ghi trước, cùng một lô với lệnh đóng, để lịch sử luôn phân biệt được việc tự đóng với việc người dùng bấm xong.
      const dieuKien = `to_chuc_id = ?1 AND trang_thai = 'mo' AND han_ngay IS NOT NULL AND han_ngay <= ?2 AND so_lan_doi >= ?3 AND NOT ${CON_HEN_HOI}`;
      const { results: tuXong } = await env.CSDL.prepare(`SELECT id FROM viec WHERE ${dieuKien}`).bind(tc.id, homNay, SO_LAN_DOI_NHAC).all();
      if (tuXong.length) {
        await env.CSDL.batch([
          env.CSDL.prepare(
            `INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) SELECT to_chuc_id, id, 'xong', 'Tự xong sau ' || so_lan_doi || ' lần dời: ' || tieu_de, ?4 FROM viec WHERE ${dieuKien}`,
          ).bind(tc.id, homNay, SO_LAN_DOI_NHAC, bayGio),
          env.CSDL.prepare(`UPDATE viec SET trang_thai = 'xong', xong_luc = ?4, cap_nhat_luc = ?4 WHERE ${dieuKien}`).bind(tc.id, homNay, SO_LAN_DOI_NHAC, bayGio),
        ]);
        // Loại riêng, không thuộc LOAI_XONG của rut-kinh-nghiem.js: việc bỏ đó không phải việc người dùng làm xong.
        for (const v of tuXong) await ghiHanhDong(env, tc.id, { nguon: 'he_thong', loai: 'tu_xong', viecId: v.id, truoc: 'mo', sau: 'xong', luc: bayGio });
        soTuXong += tuXong.length;
      }
      // Hạn mới thì lời nhắc cũ hết nghĩa: xóa dấu đã nhắc để mai nhắc lại đúng giờ hẹn.
      await env.CSDL.prepare(
        `DELETE FROM nhac_da_gui WHERE viec_id IN (SELECT id FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND han_ngay IS NOT NULL AND han_ngay <= ?2)`,
      ).bind(tc.id, homNay).run();
      // can_dong_bo = 1 để lượt đồng bộ sau dời luôn ngày bên Google Tasks và Lịch, không để hai nơi lệch ngày.
      const kq = await env.CSDL.prepare(
        `UPDATE viec SET so_lan_doi = so_lan_doi + 1, han_ngay = ?1, cap_nhat_luc = ?2, can_dong_bo = 1 WHERE to_chuc_id = ?4 AND trang_thai = 'mo' AND han_ngay IS NOT NULL AND han_ngay <= ?3
           AND NOT (${LA_LICH} AND viec_cha_id IS NULL AND NOT ${CON_HEN_HOI})`,
      ).bind(mai, bayGio, homNay, tc.id).run();
      so += kq.meta.changes || 0;
      // Ưu tiên theo hạn: việc hạn đến hết ngày mai (gồm việc vừa dời) thành "cao". Chỉ nâng, không hạ, vì AI có thể đã
      // xếp "cao" do người yêu cầu quan trọng.
      const nang = await env.CSDL.prepare(
        `UPDATE viec SET uu_tien = 'cao' WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND han_ngay IS NOT NULL AND han_ngay <= ?2 AND COALESCE(uu_tien, '') <> 'cao'`,
      ).bind(tc.id, mai).run();
      soNang += nang.meta.changes || 0;
    }
    const nangChu = soNang ? `, nâng ưu tiên ${soNang} việc sắp đến hạn` : '';
    const xongChu = soTuXong ? `, tự đánh dấu xong ${soTuXong} việc đã dời từ ${SO_LAN_DOI_NHAC} lần` : '';
    const lichChu = soLich ? `, tự đóng ${soLich} sự kiện Lịch đã qua` : '';
    return { so_muc: so + soTuXong + soLich, ghi_chu: `${so ? `Dời ${so} việc sang ${mai}` : 'Không có việc nào phải dời'}${xongChu}${lichChu}${nangChu}` };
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
