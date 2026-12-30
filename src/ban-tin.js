// Các bản tin theo giờ: bản tin 8h sáng, nhắc 17h, báo cáo tuần thứ Hai, gợi ý cho việc mới.
// Cả ba cùng chạy mỗi giờ và tự xem giờ Việt Nam; không đúng giờ thì trả bo_qua để khỏi ghi nhật ký.

import { demDeXuatCho } from './de-xuat-tro-ly.js';
import { docThoiQuen } from './rut-kinh-nghiem.js';
import { goiYViec, NHOM_THEO_SO, tramCodex } from './ai.js';
import { keHoachNgayAi, phanTichTuanAi } from './ai.js';
import { laHetHanMucNgay } from './han-muc-ai.js';
import { docCaiDat } from './hop-tin.js';
import { docLuong, xetTinHieuZalo } from './luong.js';
import { docTichHop } from './tich-hop.js';
import { docHoSo, ghiNhoChoAi, nguCanhNgay } from './ghi-nho.js';
import { docGoiYLoiDan } from './loi-dan-tuan.js';
import { laViecRo } from './viec.js';
import { dsDangCho, tinDangCho } from './dang-cho.js';
import { nhacViecGiao } from './viec-giao.js';
import { khoiClaudeDem } from './giao-claude.js';
import { khoiLich, lichHomNay } from './lich-hom-nay.js';
import { baoToChuc, baoToChucNut } from './telegram.js';
import { congNgay, doGiong, gioVN, ngayVN, thoiGianMat } from './tien-ich.js';
import { demChuaCoHan, docViecMo, dongDoDon, donViecQua, KHONG_DE_SAU, xepDeDoc } from './viec-qua-gio.js';
import { chonViecTre, docDaHoi, docDeSauMoi, ghiDaHoi, ghiDaLietKe, ngayNgan, tenVaHan, tinDeSau, tinViecTre, TOI_DA_HOI_TRE } from './viec-tre.js';

export async function cacToChuc(env) {
  const { results } = await env.CSDL.prepare('SELECT id, ten FROM to_chuc').all();
  return results;
}

// Chạy f lần lượt cho từng tổ chức, trả danh sách lỗi. Một tổ chức lỗi (ví dụ đã chặn bot) không được làm các tổ chức sau mất tin.
async function tungToChuc(env, ten, f) {
  const loi = [];
  for (const tc of await cacToChuc(env)) {
    try {
      await f(tc);
    } catch (e) {
      console.error(`${ten} lỗi ở tổ chức`, tc.id, e);
      loi.push(`tổ chức ${tc.id}: ${String(e.message || e).slice(0, 100)}`);
    }
  }
  return loi;
}
const chuLoi = (loi) => (loi.length ? `, lỗi ${loi.length} tổ chức (${loi.join('; ')})` : '');

const khoi = (tieuDe, ds) => (ds.length ? [`${tieuDe} (${ds.length}):`, ...ds.map((v) => `- ${tenVaHan(v)}`)].join('\n') : '');
// Việc quá hạn chỉ ghi số lượng: 8h nêu tên ở tin riêng có nút chọn (viec-tre.js), 17h không hỏi thêm.
const dongTre = (so, buoiSang) => (so ? `Quá hạn: ${so} việc, ${!buoiSang ? 'sáng mai nêu tiếp' : so > TOI_DA_HOI_TRE ? `nêu ${TOI_DA_HOI_TRE} việc ở tin riêng` : 'nêu ở tin riêng'}.` : '');

// "HH:mm dd/MM" theo giờ Việt Nam.
export function gioDayDuVN(iso) {
  const d = new Date(Date.parse(iso) + 7 * 3600000).toISOString();
  return `${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}`;
}

// Dựng nội dung bản tin. 8h: số việc quá hạn, hạn hôm nay, hạn trong 3 ngày tới. 17h: hạn hôm nay và số việc quá hạn, hết việc hôm nay thì không gửi.
// Không có khối nào thì trả chuỗi rỗng (không gửi).
// lich: sự kiện đọc thẳng từ Lịch Google (null nếu không đọc được). Việc lấy từ lịch đã có ở khối lịch thì không lặp ở khối hạn.
export function dungBanTin(viec, homNay, buoiSang, luuY = '', lich = null) {
  const tenLich = new Set((buoiSang && lich ? lich : []).map((d) => d.ten.toLowerCase()));
  viec = viec.filter((v) => !(v.han_ngay === homNay && String(v.nguon || '').startsWith('lich') && tenLich.has(String(v.tieu_de).replace(/\s+/g, ' ').trim().toLowerCase())));
  const co = xepDeDoc(viec.filter((v) => v.han_ngay), homNay);
  const tre = dongTre(co.filter((v) => v.han_ngay < homNay).length, buoiSang);
  const nay = khoi('Hạn hôm nay', co.filter((v) => v.han_ngay === homNay));
  if (!buoiSang) return nay && `Việc còn mở cuối ngày\n\n${[nay, tre].filter(Boolean).join('\n\n')}`;
  const cacKhoi = [khoiLich(lich), tre, nay, khoi('Đến hạn trong 3 ngày tới', co.filter((v) => v.han_ngay > homNay && v.han_ngay <= congNgay(homNay, 3)))].filter(Boolean);
  if (!cacKhoi.length) return '';
  if (luuY) cacKhoi.push(`Lưu ý từ tin mới:\n${luuY}`);
  return `Bản tin sáng ${ngayNgan(homNay)}\n\n${cacKhoi.join('\n\n')}`;
}

export async function banTinNgay(env, bayGio, { ep = false } = {}) {
  const gio = gioVN(bayGio);
  const homNay = ngayVN(bayGio);
  let soBao = 0;
  let coGio = false;
  const loi = await tungToChuc(env, 'Bản tin', async (tc) => {
    const lg = await docLuong(env, tc.id);
    const sang = ep || gio === lg.nguong.gio_ban_tin;
    if (!lg.bat['ban-tin'] || (!sang && gio !== lg.nguong.gio_nhac_chieu)) return;
    coGio = true;
    // Dọn trước khi đọc: lượt 23h đêm qua có lỡ thì bản tin vẫn không nêu cuộc hẹn đã qua hay việc đáng cất. Dọn lỗi thì bản tin vẫn gửi.
    if (lg.bat['don-cuoi-ngay']) await donViecQua(env, tc.id, bayGio).catch((e) => console.error('Dọn việc trước bản tin lỗi', e));
    const viecMo = await docViecMo(env, tc.id, bayGio, 'v.uu_tien');
    const tre = viecMo.filter((v) => v.han_ngay && v.han_ngay < homNay);
    const hoiTre = sang && tre.length ? chonViecTre(tre, await docDaHoi(env, tc.id), homNay) : [];
    let luuY = '';
    if (sang) {
      try {
        const pt = JSON.parse((await docCaiDat(env, tc.id, 'phan_tich_cuoi')) || 'null');
        if (pt && Date.parse(bayGio) - Date.parse(pt.luc) < 24 * 3600000) luuY = pt.noi_dung;
      } catch { /* bỏ qua phân tích hỏng */ }
    }
    const lich = sang ? await lichHomNay(env, tc.id, homNay).catch((e) => { console.error('Lịch hôm nay lỗi', e); return null; }) : null;
    let noiDung = dungBanTin(viecMo, homNay, sang, luuY, lich);
    if (sang) {
      const khoiClaude = await khoiClaudeDem(env, tc.id, bayGio).catch((e) => { console.error('Khối Claude đêm qua lỗi', e); return ''; });
      if (khoiClaude) noiDung = noiDung ? `${noiDung}\n\n${khoiClaude}` : `Bản tin sáng ${ngayNgan(homNay)}\n\n${khoiClaude}`;
      // Chỉ thêm vào bản tin sẵn có: không tự sinh bản tin (và lượt AI lập kế hoạch ngày) chỉ vì còn đề xuất chờ.
      const soDx = noiDung ? await demDeXuatCho(env, tc.id, bayGio).catch(() => 0) : 0;
      if (soDx) noiDung = `${noiDung}\n\nTrợ lý có ${soDx} đề xuất đang chờ duyệt (xem ở Telegram hoặc trang Trợ lý).`;
    }
    // Kế hoạch trong ngày do AI lập; AI lỗi thì bản tin vẫn gửi như cũ.
    if (sang && noiDung) {
      try {
        const gn = await ghiNhoChoAi(env, tc.id, viecMo.filter((v) => v.han_ngay).map((v) => v.tieu_de).join(' '));
        const homQua = ngayVN(new Date(Date.parse(bayGio) - 86400000).toISOString());
        const nhatKy = [...(await nguCanhNgay(env, tc.id, homQua, 1200)), ...(await nguCanhNgay(env, tc.id, homNay, 600))];
        // Việc trễ đưa AI chỉ gồm các việc sắp hỏi, để kế hoạch ngày không nêu thêm việc trễ khác.
        const keHoach = await keHoachNgayAi(env, viecMo.filter((v) => !tre.includes(v) || hoiTre.includes(v)).slice(0, 40), [...gn, ...nhatKy], homNay, { ngoai: await docTichHop(env, tc.id, 'ai'), tram: tramCodex(tc.id), hoSo: await docHoSo(env, tc.id) });
        if (keHoach) noiDung += `\n\nKế hoạch hôm nay:\n${keHoach}`;
      } catch (e) {
        console.error('Lập kế hoạch ngày lỗi', e);
      }
    }
    let daBao = Boolean(noiDung && (await baoToChuc(env, tc.id, noiDung)));
    // Việc quá hạn cần chọn: tin riêng vì có nút. Gửi được rồi mới ghi là đã hỏi.
    if (hoiTre.length) {
      try {
        const tin = tinViecTre(hoiTre, tre.length, homNay);
        if (await baoToChucNut(env, tc.id, tin.chu, tin.nut)) { daBao = true; await ghiDaHoi(env, hoiTre, bayGio); }
      } catch (e) {
        console.error('Tin việc quá hạn lỗi', e);
      }
    }
    // Người đang chờ trả lời: tin riêng vì có nút. Lỗi thì bỏ, bản tin đã gửi rồi.
    if (sang) {
      try {
        const tin = tinDangCho(await dsDangCho(env, tc.id, bayGio, lg.nguong.cho_tra_loi_gio, { ngoai: await docTichHop(env, tc.id, 'ai'), tram: tramCodex(tc.id) }), bayGio);
        if (tin && (await baoToChucNut(env, tc.id, tin.chu, tin.nut))) daBao = true;
      } catch (e) {
        console.error('Khối người đang chờ lỗi', e);
      }
      try {
        if (await nhacViecGiao(env, tc.id, bayGio, env.PUBLIC_ORIGIN || null)) daBao = true;
      } catch (e) {
        console.error('Nhắc việc đã giao lỗi', e);
      }
    }
    if (daBao) soBao++;
  });
  if (loi.length && !soBao) throw new Error(loi.join('; '));
  if (!coGio) return { bo_qua: true };
  return { so_muc: soBao, ghi_chu: soBao ? `Gửi bản tin cho ${soBao} tổ chức${chuLoi(loi)}` : 'Không có việc nào cần nhắc' };
}

// Soạn báo cáo tuần của một tổ chức.
async function soanBaoCaoTuan(env, tc, bayGio, nguong) {
  const homNay = ngayVN(bayGio);
  const tuan = new Date(Date.parse(bayGio) - 7 * 86400000).toISOString();
  const dem = (dieuKien, ...thamSo) =>
    env.CSDL.prepare(`SELECT COUNT(*) AS n FROM viec WHERE to_chuc_id = ?1 AND ${dieuKien}`).bind(tc.id, ...thamSo).first().then((r) => r.n);
  const viecMo = await docViecMo(env, tc.id, bayGio, `v.ghi_chu LIKE '%[Gợi ý: lỗi%[Gợi ý: lỗi%' AS hong_goi_y`);
  const hongGoiY = viecMo.filter((v) => v.hong_goi_y).slice(0, 5);
  const treNhatTruoc = viecMo.filter((v) => v.han_ngay && v.han_ngay < homNay).sort((a, b) => a.han_ngay.localeCompare(b.han_ngay));
  const [mo, qua] = [viecMo.length, treNhatTruoc.length];
  const xongTrongTuan = `trang_thai = 'xong' AND xong_luc >= ?2 AND NOT ${dongDoDon('viec')}`;
  const [xong, tuTin, deSau, chuaCoHan] = await Promise.all([
    dem(xongTrongTuan, tuan),
    dem(`tin_nhan_id IS NOT NULL AND tao_luc >= ?2`, tuan),
    dem(`trang_thai = 'mo' AND de_sau_luc IS NOT NULL`),
    demChuaCoHan(env, tc.id, bayGio),
  ]);
  const zalo = await env.CSDL.prepare(`SELECT lan_cuoi FROM tin_hieu WHERE to_chuc_id = ?1 AND nguon = 'zalo'`).bind(tc.id).first();
  let tinHieu = 'chưa có dữ liệu';
  if (zalo?.lan_cuoi) {
    const { phut, mat } = xetTinHieuZalo(zalo.lan_cuoi, nguong, bayGio);
    tinHieu = `${gioDayDuVN(zalo.lan_cuoi)}${mat ? ` (đã ${thoiGianMat(phut)}, kiểm tra dịch vụ zalo-listener trên VPS và mã QR)` : ' (bình thường)'}`;
  }
  const dong = [
    `Báo cáo tuần (${ngayNgan(congNgay(homNay, -7))} - ${ngayNgan(homNay)})`,
    '',
    'Việc:',
    `- Xong trong tuần: ${xong}`,
    `- Còn mở: ${mo}, trong đó quá hạn: ${qua}`,
    ...(deSau ? [`- Trong Để sau: ${deSau} việc, không tính vào số còn mở`] : []),
    `- Việc mới tách từ tin trong tuần: ${tuTin}`,
    ...(chuaCoHan ? ['', `Chưa có hạn và quá 7 ngày không ai động tới: ${chuaCoHan} việc, xem ${env.PUBLIC_ORIGIN ? `${env.PUBLIC_ORIGIN}/#viec` : 'trang Việc'}`] : []),
    '',
    `Zalo: tín hiệu lần cuối ${tinHieu}`,
  ];
  if (hongGoiY.length) dong.push('', `Việc AI không soạn được gợi ý (${hongGoiY.length}): ${hongGoiY.map((v) => v.tieu_de).join('; ')}`);
  // Phân tích tuần do AI viết từ số liệu thật; lỗi thì báo cáo vẫn gửi phần số liệu.
  try {
    const [muon, nguoi, duAn] = await env.CSDL.batch([
      env.CSDL.prepare(`SELECT tieu_de FROM viec WHERE to_chuc_id = ?1 AND ${xongTrongTuan} AND han_ngay IS NOT NULL AND date(datetime(xong_luc, '+7 hours')) > han_ngay LIMIT 8`).bind(tc.id, tuan),
      env.CSDL.prepare(`SELECT t.nguoi_gui AS ten, COUNT(*) AS so FROM viec v JOIN tin_nhan t ON t.id = v.tin_nhan_id WHERE v.to_chuc_id = ?1 AND v.tao_luc >= ?2 AND COALESCE(t.nguoi_gui, '') <> '' GROUP BY t.nguoi_gui ORDER BY so DESC LIMIT 4`).bind(tc.id, tuan),
      env.CSDL.prepare(`SELECT tieu_de FROM ghi_nho WHERE to_chuc_id = ?1 AND loai = 'du_an' AND thay_the_boi IS NULL AND cap_nhat_luc < ?2 LIMIT 6`).bind(tc.id, tuan),
    ]);
    const pt = await phanTichTuanAi(env, { xong, mo, qua, xong_muon: muon.results.map((v) => v.tieu_de), qua_han: treNhatTruoc.slice(0, 8).map((v) => v.tieu_de), nguoi_giao_nhieu_viec: nguoi.results, du_an_khong_cap_nhat_tuan_nay: duAn.results.map((v) => v.tieu_de) }, { ngoai: await docTichHop(env, tc.id, 'ai'), tram: tramCodex(tc.id), hoSo: await docHoSo(env, tc.id) });
    if (pt) dong.push('', `Phân tích:\n${pt}`);
  } catch (e) {
    console.error('Phân tích tuần lỗi', e);
  }
  // Thói quen rút ra từ lựa chọn của anh (nút Telegram, thao tác web); chỉ báo, không tự đổi gì.
  try {
    const tq = await docThoiQuen(env, tc.id);
    if (tq?.thoi_quen?.length) dong.push('', `Thói quen rút ra từ lựa chọn của anh (${tq.thoi_quen.length}):`, ...tq.thoi_quen.slice(0, 5).map((t) => `- ${t.nhan}: ${t.so_lan}/${t.tong} việc`));
  } catch (e) {
    console.error('Thói quen lỗi', e);
  }
  // Đề xuất lời dặn mới từ các lần anh sửa việc; chỉ nhắc vào trang Ghi nhớ để duyệt, không tự đổi.
  try {
    const goiY = (await docGoiYLoiDan(env, tc.id)).ds;
    if (goiY.length) dong.push('', `AI có ${goiY.length} gợi ý lời dặn mới từ các lần anh sửa việc. Vào mục Ghi nhớ để duyệt hoặc bỏ.`);
  } catch (e) {
    console.error('Đề xuất lời dặn lỗi', e);
  }
  return dong.join('\n');
}

export async function baoCaoTuan(env, bayGio, { ep = false } = {}) {
  const thu = new Date(Date.parse(bayGio) + 7 * 3600000).getUTCDay();
  if (thu !== 1 && !ep) return { bo_qua: true };
  let [soBao, soNeu] = [0, 0];
  let coGio = false;
  const loi = await tungToChuc(env, 'Báo cáo tuần', async (tc) => {
    const lg = await docLuong(env, tc.id);
    if (!ep && gioVN(bayGio) !== lg.nguong.gio_ban_tin) return;
    // Danh sách Để sau gửi khi một trong hai mục đang bật: máy còn cất, hay chỉ còn việc đã cất từ trước, thì người dùng đều phải biết việc nào.
    const [coBaoCao, coCat] = [lg.bat['bao-cao-tuan'], lg.bat['don-cuoi-ngay']];
    coGio ||= coBaoCao;
    // Bản tin chạy cùng giờ cũng dọn, nhưng hai tác vụ không chờ nhau: dọn ở đây nữa thì việc vừa cất sáng nay mới chắc có trong danh sách.
    if (coCat) await donViecQua(env, tc.id, bayGio).catch((e) => console.error('Dọn việc trước báo cáo tuần lỗi', e));
    try {
      if (coBaoCao && (await baoToChuc(env, tc.id, await soanBaoCaoTuan(env, tc, bayGio, lg.nguong)))) soBao++;
    } finally {
      // Báo cáo hỏng thì danh sách vẫn gửi. Gửi xong tin nào ghi dấu tin đó, nên hỏng giữa chừng thì tuần sau liệt kê tiếp phần còn lại.
      for (const tin of coCat || coBaoCao ? tinDeSau(await docDeSauMoi(env, tc.id), ngayVN(bayGio)) : []) {
        if (await baoToChucNut(env, tc.id, tin.chu, tin.nut)) { await ghiDaLietKe(env, tin.viec, bayGio); soNeu += tin.viec.length; }
      }
    }
  });
  if (loi.length && !soBao && !soNeu) throw new Error(loi.join('; '));
  if (!coGio && !soNeu) return { bo_qua: true };
  return { so_muc: soBao, ghi_chu: `${coGio ? `Gửi báo cáo tuần cho ${soBao} tổ chức` : 'Báo cáo tuần đang tắt'}${soNeu ? `, nêu ${soNeu} việc mới vào Để sau` : ''}${chuLoi(loi)}` };
}

const SO_LAN_LOI = (ghiChu) => (String(ghiChu || '').match(/\[Gợi ý: lỗi/g) || []).length;

// Ngữ cảnh riêng của từng việc cho lời gợi ý: tên dự án, cờ nghi trùng, vài việc giống đã xong gần đây. Lỗi ở đây không được chặn gợi ý.
export async function nguCanhGoiY(env, tc, v, daXong = []) {
  const ra = { duAn: null, nghiTrung: null, daXong: [], nhatKy: [] };
  try {
    if (v.du_an_id) ra.duAn = (await env.CSDL.prepare('SELECT ten FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(v.du_an_id, tc).first())?.ten || null;
    ra.nghiTrung = (await env.CSDL.prepare("SELECT noi_dung FROM viec_su_kien WHERE viec_id = ?1 AND to_chuc_id = ?2 AND loai = 'nghi_trung' ORDER BY id DESC LIMIT 1").bind(v.id, tc).first())?.noi_dung || null;
    ra.daXong = daXong
      .map((x) => ({ t: x.tieu_de, d: doGiong(x.tieu_de, v.tieu_de) }))
      .filter((x) => x.d >= 0.45 && x.d < 1)
      .sort((a, b) => b.d - a.d).slice(0, 3).map((x) => x.t);
    ra.nhatKy = await nguCanhNgay(env, tc, ngayVN(new Date().toISOString()), 700);
  } catch (e) {
    console.error('Ngữ cảnh gợi ý lỗi', v.id, e);
  }
  return ra;
}

// Mỗi giờ gợi ý tối đa 5 việc mới, mỗi việc một lần. AI lỗi hai lần thì bỏ hẳn việc đó.
export async function goiYMoi(env, bayGio) {
  let soViec = 0;
  let soLoi = 0;
  let hetHanMuc = false;
  for (const tc of await cacToChuc(env)) {
    if (hetHanMuc) break;
    const lg = await docLuong(env, tc.id);
    if (!lg.bat['goi-y']) continue;
    const { results } = await env.CSDL.prepare(
      `SELECT id, tieu_de, han_ngay, ghi_chu, du_an_id FROM viec
       WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND ${KHONG_DE_SAU} AND tao_luc >= ?2 AND (ghi_chu IS NULL OR ghi_chu NOT LIKE '%[Gợi ý] Nhóm%')
       ORDER BY id DESC LIMIT 40`,
    ).bind(tc.id, new Date(Date.parse(bayGio) - 60 * 86400000).toISOString()).all();
    // Việc quá mơ hồ (tên một chữ, không hạn, không ghi chú) không phải việc thật: bỏ qua, không gợi ý.
    const chon = results.filter((v) => laViecRo(v) && SO_LAN_LOI(v.ghi_chu) < 2).slice(0, lg.nguong.goi_y_toi_da);
    if (!chon.length) continue;
    const ngoai = await docTichHop(env, tc.id, 'ai');
    const hoSo = await docHoSo(env, tc.id);
    const { results: daXong } = await env.CSDL.prepare(
      "SELECT tieu_de FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'xong' AND xong_luc >= ?2 ORDER BY xong_luc DESC LIMIT 60",
    ).bind(tc.id, new Date(Date.parse(bayGio) - 60 * 86400000).toISOString()).all();
    for (const v of chon) {
      try {
        const boiCanh = results.filter((x) => x.id !== v.id).map((x) => x.tieu_de);
        const kq = await goiYViec(env, v, boiCanh, { ngoai, hoSo, tram: tramCodex(tc.id) }, await nguCanhGoiY(env, tc.id, v, daXong));
        await env.CSDL.prepare(
          `UPDATE viec SET ghi_chu = COALESCE(ghi_chu || char(10) || char(10), '') || ?3, nhom = ?4, cap_nhat_luc = ?5 WHERE id = ?1 AND to_chuc_id = ?2`,
        ).bind(v.id, tc.id, kq.ghi_them, NHOM_THEO_SO[kq.nhom], bayGio).run();
        soViec++;
      } catch (e) {
        // Hết hạn mức ngày không phải lỗi của việc này: không đánh dấu lỗi (hai lần là bỏ hẳn việc), thử lại sau khi đặt lại.
        if (laHetHanMucNgay(e)) { hetHanMuc = true; break; }
        console.error('Gợi ý việc lỗi', v.id, e);
        soLoi++;
        await env.CSDL.prepare(
          `UPDATE viec SET ghi_chu = COALESCE(ghi_chu || char(10), '') || ?3 WHERE id = ?1 AND to_chuc_id = ?2`,
        ).bind(v.id, tc.id, `[Gợi ý: lỗi ${gioDayDuVN(bayGio)}]`).run();
      }
    }
    // Không nhắn Telegram ở đây: tác vụ "Báo việc mới" đã báo cùng các việc này, nhắn thêm là trùng hai tin cho một việc.
  }
  if (!soViec && !soLoi) return { bo_qua: true };
  return { so_muc: soViec, ghi_chu: `Gợi ý ${soViec} việc${soLoi ? `, lỗi ${soLoi}` : ''}` };
}
