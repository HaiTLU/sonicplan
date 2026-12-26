// API giao diện: Việc cần làm và soạn prompt cho Claude.
// Mỗi nhóm nhận (yeuCau, env, phien, url) và trả Response, hoặc null nếu địa chỉ không thuộc nhóm này.
import { kiemGiao, nhapHoiTienDo } from '../viec-giao.js';
import { timKhoaZalo } from './tin.js';
import { chayAi, goiYViec, NHAN_NHOM, tramCodex } from '../ai.js';
import { nguCanhGoiY } from '../ban-tin.js';
import { dsPrompt, soanPrompt } from '../soan-prompt.js';
import { ghiSuKien } from '../du-an.js';
import { chanLyDo, chuanLyDo, ghiHanhDong, laSuaDuLieu, LOAI_MO_XEM } from '../nhat-ky-hanh-dong.js';
import { docHoSo, nhayCam, timGhiNho } from '../ghi-nho.js';
import { chuanMau } from '../mau.js';
import { docTichHop } from '../tich-hop.js';
import { cat, DS_BUOI, json, loi, ngayCoThat, ngayVN } from '../tien-ich.js';
import { doiHanKhiTrung, themViec, viecGiongKhiThemTay } from '../viec.js';
import { MAY_DONG_HEN, xetLaiHen } from '../viec-qua-gio.js';
import { laChu } from './chung.js';
import { chuanTepTuy, dsDinhKemTuDong } from '../tho-claude.js';
import { hoiAi } from '../luong-thu.js';
import { luuTep, TEP_TOI_DA } from '../hop-tin.js';

const GIO = /^([01]\d|2[0-3]):[0-5]\d$/;


// ---- Việc ----

async function dsViec(env, tc, url) {
  const trangThai = url.searchParams.get('trang_thai') === 'xong' ? 'xong' : 'mo';
  // Việc trong Để sau xếp cuối, để danh sách chạm trần thì cắt nó trước.
  const thuTu = trangThai === 'xong' ? 'xong_luc DESC' : 'de_sau_luc IS NOT NULL, sao DESC, han_ngay IS NULL, han_ngay, thu_tu IS NULL, thu_tu, gio_hen IS NULL, gio_hen, id DESC';
  const { results } = await env.CSDL.prepare(
    `SELECT v.id, v.tieu_de, v.ghi_chu, v.han_ngay, v.gio_hen, v.buoi, v.trang_thai, v.tin_nhan_id, v.tao_luc, v.xong_luc,
       t.nguon AS tin_nguon, t.nguoi_gui AS tin_nguoi_gui, t.nhom AS tin_nhom,
       (SELECT CASE WHEN e.loai = 'nghi_trung' THEN e.noi_dung END FROM viec_su_kien e WHERE e.viec_id = v.id AND e.to_chuc_id = v.to_chuc_id AND e.loai IN ('nghi_trung', 'giu_ca_hai') ORDER BY e.id DESC LIMIT 1) AS nghi_trung,
       v.du_an_id, v.nhom, v.nguon, v.mau, v.sao, v.giao_cho, v.giao_khoa, v.hoi_lai_ngay, v.do_nang, v.han_goc, v.so_lan_doi, v.de_sau_luc, d.ten AS du_an_ten, d.mau AS du_an_mau, d.icon AS du_an_icon, d.anh_khoa AS du_an_anh
     FROM viec v LEFT JOIN tin_nhan t ON t.id = v.tin_nhan_id LEFT JOIN du_an d ON d.id = v.du_an_id
     WHERE v.to_chuc_id = ?1 AND v.trang_thai = ?2 ORDER BY ${thuTu.replace(/\b(xong_luc|de_sau_luc|han_ngay|gio_hen|thu_tu|sao|id)\b/g, 'v.$1')} LIMIT 300`,
  ).bind(tc, trangThai).all();
  return { viec: results, hom_nay: ngayVN() };
}

export function kiemViec(than, { batBuocTieuDe }) {
  const ra = {};
  if ('tieu_de' in than || batBuocTieuDe) {
    const t = String(than.tieu_de || '').trim();
    if (!t) return { loi: 'Nhập tên việc.' };
    if (t.length > 200) return { loi: 'Tên việc dài quá 200 ký tự.' };
    ra.tieu_de = t;
  }
  if ('ghi_chu' in than) ra.ghi_chu = cat(String(than.ghi_chu || '').trim(), 2000) || null;
  if ('han_ngay' in than) {
    if (than.han_ngay && !ngayCoThat(than.han_ngay)) return { loi: 'Ngày hạn sai dạng.' };
    ra.han_ngay = than.han_ngay || null;
  }
  if ('gio_hen' in than) {
    if (than.gio_hen && !GIO.test(than.gio_hen)) return { loi: 'Giờ hẹn sai dạng, ví dụ 14:30.' };
    ra.gio_hen = than.gio_hen || null;
  }
  // Buổi chỉ có nghĩa khi chưa có giờ cụ thể: đặt giờ thì bỏ buổi, để lịch không có hai nguồn mâu thuẫn.
  if ('buoi' in than) {
    if (than.buoi && !DS_BUOI.includes(than.buoi)) return { loi: 'Buổi không hợp lệ.' };
    ra.buoi = than.buoi || null;
  }
  if (ra.gio_hen) ra.buoi = null;
  if ('trang_thai' in than) {
    if (!['mo', 'xong', 'huy'].includes(than.trang_thai)) return { loi: 'Trạng thái không hợp lệ.' };
    ra.trang_thai = than.trang_thai;
  }
  if ('ly_do' in than) ra.ly_do = cat(String(than.ly_do || '').trim(), 200) || null;
  if ('du_an_id' in than) {
    const d = than.du_an_id;
    if (d !== null && d !== '' && !Number.isInteger(Number(d))) return { loi: 'Dự án không hợp lệ.' };
    ra.du_an_id = d === null || d === '' ? null : Number(d);
  }
  if ('mau' in than) {
    const m = chuanMau(than.mau);
    if (m === undefined) return { loi: 'Màu không hợp lệ.' };
    ra.mau = m;
  }
  if ('uu_tien' in than) {
    if (!['cao', 'vua', 'thap'].includes(than.uu_tien)) return { loi: 'Mức ưu tiên không hợp lệ.' };
    ra.uu_tien = than.uu_tien;
  }
  if ('sao' in than) ra.sao = than.sao ? 1 : 0;
  if ('nhom' in than) {
    if (than.nhom !== null && !['claude_tu_lam', 'claude_chuan_bi', 'anh_tu_lam'].includes(than.nhom)) return { loi: 'Nhóm việc không hợp lệ.' };
    ra.nhom = than.nhom;
  }
  const giao = kiemGiao(than);
  if (giao.loi) return giao;
  Object.assign(ra, giao.cot);
  return { viec: ra };
}

// Nơi gọi chỉ gửi tên người được giao: máy chủ tự nối cuộc trò chuyện. Cùng tên cũ thì giữ cuộc đã nối; đổi người thì tìm lại.
async function noiZaloNguoiGiao(env, tc, viec, truoc = null) {
  if (!viec.giao_cho || 'giao_khoa' in viec) return;
  viec.giao_khoa = (truoc?.giao_cho === viec.giao_cho && truoc.giao_khoa) || (await timKhoaZalo(env, tc, viec.giao_cho).catch(() => ({ khoa: null }))).khoa;
}

async function taoViec(env, tc, than) {
  const k = kiemViec(than, { batBuocTieuDe: true });
  if (k.loi) return loi(400, k.loi);
  // Thêm tay luôn tạo việc; nếu giống việc đang mở thì chỉ cảnh báo trong kết quả, không chặn.
  const giong = await viecGiongKhiThemTay(env, tc, k.viec.tieu_de, k.viec.du_an_id ?? null).catch(() => []);
  const kq = await themViec(env, tc, k.viec, { boQuaTrung: true, duAnId: k.viec.du_an_id ?? null, nguon: 'tay' });
  if (k.viec.giao_cho && kq.id) {
    await noiZaloNguoiGiao(env, tc, k.viec);
    await env.CSDL.prepare('UPDATE viec SET giao_cho = ?1, giao_khoa = ?2, hoi_lai_ngay = ?3 WHERE id = ?4 AND to_chuc_id = ?5')
      .bind(k.viec.giao_cho, k.viec.giao_khoa || null, k.viec.hoi_lai_ngay || null, kq.id, tc).run();
    await ghiSuKien(env, tc, kq.id, 'giao', `Giao cho ${k.viec.giao_cho}`).catch(() => {});
  }
  if (k.viec.mau && kq.id) await env.CSDL.prepare('UPDATE viec SET mau = ?1 WHERE id = ?2 AND to_chuc_id = ?3').bind(k.viec.mau, kq.id, tc).run();
  return json({ id: kq.id, ...(giong.length ? { giong } : {}) }, 201);
}

// Lưu thứ tự tay của các thẻ trong một cột: ids theo thứ tự từ trên xuống, viec_id là thẻ vừa kéo.
export async function sapXepViec(env, tc, than) {
  const ids = Array.isArray(than.ids) ? than.ids.map(Number) : [];
  if (!ids.length || ids.length > 150 || ids.some((x) => !Number.isInteger(x) || x <= 0)) return loi(400, 'Danh sách việc không hợp lệ.');
  const cau = ids.map((id, i) => env.CSDL.prepare("UPDATE viec SET thu_tu = ?1 WHERE id = ?2 AND to_chuc_id = ?3 AND trang_thai = 'mo'").bind(i + 1, id, tc));
  const kq = [];
  if (env.CSDL.batch) kq.push(...await env.CSDL.batch(cau));
  else for (const c of cau) kq.push(await c.run());
  // Chỉ thẻ vừa kéo là việc người dùng động tới, và chỉ nhận khi vừa lưu được thứ tự của nó: đang mở, đúng tổ chức.
  const keo = Number(than.viec_id);
  await ghiHanhDong(env, tc, { nguon: 'web', loai: 'web_sap_xep', viecId: kq[ids.indexOf(keo)]?.meta?.changes ? keo : null, sau: ids.slice(0, 3).join(','), boiCanh: null });
  return json({ ok: true });
}

// Cột đã có dòng nhật ký riêng khi đổi. Các cột còn lại (ghi chú, giờ, sao, ưu tiên...) ghi chung một dòng web_sua: người dùng có động tới việc
// thì máy chưa cất việc đó vào Để sau. giao_khoa do máy tự nối nên không tính.
const CO_NHAT_KY = ['trang_thai', 'du_an_id', 'nhom', 'tieu_de', 'han_ngay', 'de_sau_luc', 'giao_khoa'];

// than.de_sau: true là cất vào Để sau, false là đưa về danh sách hằng ngày.
export async function suaViec(env, tc, id, than, { gop = false } = {}) {
  const k = kiemViec(than, { batBuocTieuDe: false });
  if (k.loi) return loi(400, k.loi);
  // Lý do là chữ người dùng gõ và sẽ thành dữ liệu học chung: lọc bí mật ngay lúc ghi.
  const lyDoTho = chuanLyDo(k.viec.ly_do);
  const lyDo = lyDoTho && nhayCam(lyDoTho) ? chanLyDo(lyDoTho) : lyDoTho; // lý do sửa hoặc hủy: chỉ ghi vào lịch sử (cột ly_do của viec_su_kien) để AI học, không phải cột của việc
  delete k.viec.ly_do;
  if (!Object.keys(k.viec).length && !('de_sau' in than)) return loi(400, 'Không có gì để sửa.');
  if (k.viec.du_an_id != null && !(await env.CSDL.prepare('SELECT 1 AS x FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(k.viec.du_an_id, tc).first())) return loi(400, 'Dự án không tồn tại.');
  const truoc = await env.CSDL.prepare('SELECT * FROM viec WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first();
  if (!truoc) return loi(404, 'Không tìm thấy việc này.');
  await noiZaloNguoiGiao(env, tc, k.viec, truoc);
  const bayGio = new Date().toISOString();
  if ('de_sau' in than) {
    if (than.de_sau && (k.viec.trang_thai || truoc.trang_thai) !== 'mo') return loi(409, 'Việc này đã đóng nên không cất vào Để sau.');
    k.viec.de_sau_luc = than.de_sau ? truoc.de_sau_luc || bayGio : null;
  }
  const cot = Object.keys(k.viec);
  const daDoi = (c) => c in k.viec && (k.viec[c] ?? null) !== (truoc[c] ?? null);
  const gan = cot.map((c, i) => `${c} = ?${i + 3}`);
  // Đổi tên, hạn hoặc giờ thì báo cho lượt đồng bộ cập nhật Google Tasks và Lịch.
  if (['tieu_de', 'han_ngay', 'gio_hen', 'buoi', 'ghi_chu', 'mau', 'du_an_id'].some((c) => c in k.viec)) gan.push('can_dong_bo = 1');
  // Người dùng tự đặt hạn mới hoặc mở lại việc: bỏ số lần máy tự dời (chỉ còn ở việc cũ, trước 26/12/2026).
  if ('han_ngay' in k.viec || k.viec.trang_thai === 'mo') gan.push('so_lan_doi = 0');
  // Hạn gốc nằm trước ngày tạo việc là do máy đọc nhầm (hay quên sang năm mới): lấy theo hạn vừa sửa để chỉ số đúng hạn không lệch.
  if (k.viec.han_ngay) {
    const moi = `?${cot.indexOf('han_ngay') + 3}`;
    gan.push(`han_goc = CASE WHEN han_goc < date(tao_luc, '+7 hours') AND ${moi} >= date(tao_luc, '+7 hours') THEN ${moi} ELSE han_goc END`);
  }
  const giaTri = cot.map((c) => k.viec[c]);
  if (k.viec.trang_thai) gan.push(`xong_luc = ${k.viec.trang_thai === 'xong' ? `?${cot.length + 3}` : 'NULL'}`);
  const kq = await env.CSDL.prepare(
    `UPDATE viec SET ${gan.join(', ')}, cap_nhat_luc = ?${cot.length + 3} WHERE id = ?1 AND to_chuc_id = ?2`,
  ).bind(id, tc, ...giaTri, bayGio).run();
  if (!kq.meta.changes) return loi(404, 'Không tìm thấy việc này.');
  // Đang ở Để sau mà gửi "cất" kèm hạn mới (hay gắn sao) thì trigger viec_roi_de_sau thấy có người động tới và gỡ dấu cất: đặt lại, giữ lúc cất cũ.
  if (than.de_sau && truoc.de_sau_luc) await env.CSDL.prepare('UPDATE viec SET de_sau_luc = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, truoc.de_sau_luc).run();
  const ghi = (loai, noiDung) => ghiSuKien(env, tc, id, loai, noiDung, null, lyDo).catch(() => {});
  const xem = (v) => v || 'trống';
  const tt = k.viec.trang_thai;
  if (daDoi('trang_thai')) {
    const loaiSk = tt === 'xong' ? 'xong' : tt === 'mo' ? 'mo_lai' : 'huy';
    await ghi(loaiSk, loaiSk === 'huy' && lyDo ? `${truoc.tieu_de} | lý do: ${lyDo}` : truoc.tieu_de);
  }
  // Ghi lý do sau khi đã hủy (nút trên thông báo): gắn vào sự kiện hủy gần nhất thay vì ghi thêm sự kiện.
  // Chỉ nhận khi việc thuộc tổ chức (đã kiểm ở trên), đang ở trạng thái hủy và sự kiện hủy còn mới (24 giờ), chưa có lý do: không cho ghi đè lý do cũ hay gắn lý do vào sự kiện xa.
  // Lần dọn dữ liệu không gắn nhãn vào lần người dùng tự hủy, vì nhãn làm mất dấu sửa thật đó.
  if (lyDo && !laSuaDuLieu(lyDo) && tt === 'huy' && truoc.trang_thai === 'huy') {
    const han = new Date(Date.now() - 86400000).toISOString();
    await env.CSDL.prepare(`UPDATE viec_su_kien SET noi_dung = ?3, ly_do = ?4 WHERE id = (SELECT MAX(id) FROM viec_su_kien WHERE to_chuc_id = ?1 AND viec_id = ?2 AND loai = 'huy') AND noi_dung NOT LIKE 'Gỡ vì%' AND ly_do IS NULL AND luc >= ?5`)
      .bind(tc, id, `${truoc.tieu_de} | lý do: ${lyDo}`, lyDo, han).run().catch(() => {});
  }
  if (daDoi('du_an_id')) {
    const ten = k.viec.du_an_id ? (await env.CSDL.prepare('SELECT ten FROM du_an WHERE id = ?1').bind(k.viec.du_an_id).first())?.ten : null;
    await ghi('doi_du_an', ten ? `Chuyển vào dự án ${ten}` : 'Gỡ khỏi dự án');
  }
  // Các lần người dùng sửa việc: dữ liệu để đo AI tách việc đúng hay sai (xem src/danh-gia-tach-viec.js).
  if (daDoi('giao_cho')) await ghi('giao', k.viec.giao_cho ? `Giao cho ${k.viec.giao_cho}` : `Không còn giao cho ${truoc.giao_cho}`);
  if (daDoi('nhom')) await ghi('doi_nhom', `${xem(truoc.nhom)} -> ${xem(k.viec.nhom)}`);
  if (daDoi('tieu_de')) await ghi('sua_ten', `${truoc.tieu_de} -> ${k.viec.tieu_de}`);
  if (daDoi('han_ngay')) await ghi('sua_han', `${xem(truoc.han_ngay)} -> ${xem(k.viec.han_ngay)}`);
  if (daDoi('de_sau_luc')) await ghi(than.de_sau ? 'de_sau' : 'dua_ve', truoc.tieu_de);

  const doi = [];
  if (daDoi('trang_thai')) doi.push([tt === 'xong' ? 'web_xong' : tt === 'mo' ? 'web_mo_lai' : 'web_huy', truoc.trang_thai, tt]);
  if (daDoi('du_an_id')) doi.push(['web_doi_du_an', truoc.du_an_id, k.viec.du_an_id]);
  if (daDoi('nhom')) doi.push(['web_doi_nhom', truoc.nhom, k.viec.nhom]);
  if (daDoi('tieu_de')) doi.push(['web_sua_ten', null, null]); // không lưu tiêu đề vào nhật ký
  if (daDoi('han_ngay')) doi.push(['web_sua_han', truoc.han_ngay, k.viec.han_ngay]);
  if (daDoi('de_sau_luc')) doi.push([than.de_sau ? 'web_de_sau' : 'web_dua_ve', null, null]);
  const khac = cot.filter((c) => daDoi(c) && !CO_NHAT_KY.includes(c));
  if (khac.length) doi.push(['web_sua', null, khac.join(',')]);
  for (const [loaiHd, a, b] of doi) await ghiHanhDong(env, tc, { nguon: 'web', loai: loaiHd, viecId: id, truoc: a, sau: b, lyDo: lyDo || null, luc: bayGio });
  // Đổi hạn hoặc giờ thì cho phép nhắc lại theo mốc mới.
  if ('han_ngay' in k.viec || 'gio_hen' in k.viec) await env.CSDL.prepare('DELETE FROM nhac_da_gui WHERE viec_id = ?1').bind(id).run();
  if (!tt && ['han_ngay', 'gio_hen', 'buoi'].some(daDoi)) await xetLaiHen(env, tc, id, { ...truoc, ...k.viec }, bayGio, gop ? null : truoc.han_ngay);
  return json({ ok: true });
}

export async function xuLyViec(yeuCau, env, phien, url) {
  const p = url.pathname;
  const m = yeuCau.method;
  const tc = phien.to_chuc.id;
  const ghiMoXem = (id) => ghiHanhDong(env, tc, { nguon: 'web', loai: LOAI_MO_XEM, viecId: id, boiCanh: null });
  let khop;

  if (p === '/api/viec' && m === 'GET') return json(await dsViec(env, tc, url));
  if (p === '/api/viec/sap-xep' && m === 'POST') return sapXepViec(env, tc, await yeuCau.json().catch(() => ({})));
  if (p === '/api/viec' && m === 'POST') return taoViec(env, tc, await yeuCau.json().catch(() => ({})));
  // Thợ Claude chỉ soạn prompt (PM dặn 19/10/2026): mỗi lần bấm một lần gọi AI, prompt lưu lại để sao chép lại. Không có đường nào tự soạn.
  // Ngăn sửa của mọi việc đang mở đều gọi đường này khi mở ra (khối Prompt cho Claude), nên đây cũng là dấu "vừa mở việc".
  if ((khop = p.match(/^\/api\/viec\/(\d+)\/prompt$/)) && m === 'GET') {
    const id = Number(khop[1]);
    if (await env.CSDL.prepare('SELECT id FROM viec WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first()) await ghiMoXem(id);
    return json({ prompt: await dsPrompt(env, tc, id) });
  }
  if (p === '/api/claude/soan-prompt' && m === 'POST') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức soạn prompt được.');
    const b = await yeuCau.json().catch(() => ({}));
    const tuy = { ngoai: await docTichHop(env, tc, 'ai'), tram: tramCodex(tc, 45000), hoSo: await docHoSo(env, tc) };
    const r = await soanPrompt(env, tc, b.viec_ids, {
      dan: b.dan, goc: url.origin, tepTuy: chuanTepTuy({ them: b.tep_them, bo: b.tep_bo, da_chon: b.tep_da_chon === true }),
    }, (messages, opts, mo) => chayAi(env, { ...tuy, model: mo.model }, messages, opts));
    return r.loi ? loi(r.ma, r.loi) : json(r, 201);
  }
  // Tệp đi kèm khi giao Claude: liệt kê tệp tự tìm được quanh các việc, và nhận tệp người dùng tự thêm (lưu ở kho tệp, nguon 'giao-claude').
  if (p === '/api/claude/dinh-kem' && m === 'GET') {
    const ids = [...new Set(String(url.searchParams.get('viec_ids') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 20);
    if (!ids.length) return json({ tep: [] });
    const { results: viec } = await env.CSDL.prepare(`SELECT id, tieu_de, tin_nhan_id FROM viec WHERE to_chuc_id = ?1 AND id IN (${ids.map((_, i) => `?${i + 2}`).join(',')})`).bind(tc, ...ids).all();
    return json({ tep: await dsDinhKemTuDong(env, tc, viec, hoiAi(env, tc)) });
  }
  if (p === '/api/claude/dinh-kem' && m === 'POST') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức giao việc cho Claude được.');
    const form = await yeuCau.formData().catch(() => null);
    const ds = (form?.getAll('tep') || []).filter((t) => t && typeof t !== 'string' && t.size > 0);
    if (!ds.length) return loi(400, 'Chưa chọn tệp nào.');
    if (ds.length > 10) return loi(400, 'Mỗi lần thêm tối đa 10 tệp.');
    if (ds.some((t) => t.size > TEP_TOI_DA)) return loi(413, 'Có tệp lớn quá 25 MB.');
    const ra = [];
    for (const t of ds) {
      const id = await luuTep(env, tc, { ten: t.name || 'tep', loai: t.type || 'application/octet-stream', kich_thuoc: t.size, du_lieu: await t.arrayBuffer(), nguon: 'giao-claude', nguoi_gui: 'Tôi', nhom: '', tin_nhan_id: null });
      if (!id) return loi(507, 'Kho tệp đã đầy, chưa thêm được tệp.');
      ra.push({ id, ten: t.name || 'tep', kich_thuoc: t.size });
    }
    return json({ tep: ra }, 201);
  }
  // Người dùng xem cờ nghi trùng và chọn giữ cả hai: ghi sự kiện để cờ biến mất và vòng học biết đó không phải bản trùng.
  if ((khop = p.match(/^\/api\/viec\/(\d+)\/giu-ca-hai$/)) && m === 'POST') {
    const id = Number(khop[1]);
    const v = await env.CSDL.prepare("SELECT id, tieu_de FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(id, tc).first();
    if (!v) return loi(404, 'Việc này không còn hoặc đã đóng.');
    const co = await env.CSDL.prepare("SELECT loai FROM viec_su_kien WHERE viec_id = ?1 AND to_chuc_id = ?2 AND loai IN ('nghi_trung', 'giu_ca_hai') ORDER BY id DESC LIMIT 1").bind(id, tc).first();
    if (co?.loai !== 'nghi_trung') return loi(409, 'Việc này không có cờ nghi trùng.');
    await ghiSuKien(env, tc, id, 'giu_ca_hai', v.tieu_de);
    await ghiHanhDong(env, tc, { nguon: 'web', loai: 'web_giu_ca_hai', viecId: id });
    return json({ ok: true });
  }
  // Chọn gộp: việc mới hay là tin đổi lịch của việc cũ, nên ngày giờ mới chuyển sang việc cũ (khi còn mở, hoặc máy tự đóng vì đã qua giờ) rồi mới hủy
  // việc mới. truoc: ngày giờ cũ, kèm trạng thái nếu đã đóng, để hoàn tác; null nếu không đổi.
  if ((khop = p.match(/^\/api\/viec\/(\d+)\/gop$/)) && m === 'POST') {
    const id = Number(khop[1]);
    const v = await env.CSDL.prepare("SELECT id, tieu_de, han_ngay, gio_hen, buoi FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(id, tc).first();
    if (!v) return loi(404, 'Việc này không còn hoặc đã đóng.');
    const co = await env.CSDL.prepare("SELECT loai, noi_dung FROM viec_su_kien WHERE viec_id = ?1 AND to_chuc_id = ?2 AND loai IN ('nghi_trung', 'giu_ca_hai') ORDER BY id DESC LIMIT 1").bind(id, tc).first();
    const ma = co?.loai === 'nghi_trung' && Number(/#(\d+)/.exec(co.noi_dung)?.[1]);
    if (!ma) return loi(409, 'Việc này không có cờ nghi trùng.');
    const cu = await env.CSDL.prepare(`SELECT id, tieu_de, trang_thai, han_ngay, gio_hen, buoi, ${MAY_DONG_HEN} AS may_dong FROM viec WHERE id = ?1 AND to_chuc_id = ?2`).bind(ma, tc).first();
    if (!cu || cu.trang_thai === 'huy') return loi(409, 'Việc kia không còn nên không gộp được.');
    const doi = cu.trang_thai === 'mo' || cu.may_dong ? doiHanKhiTrung(cu, v) : null;
    const kq = [...(doi ? [[cu.id, { han_ngay: doi.han_ngay, gio_hen: doi.gio_hen, buoi: doi.buoi || null }]] : []), [id, { trang_thai: 'huy', ly_do: `Trùng việc #${cu.id}` }]];
    for (const [so, than] of kq) { const r = await suaViec(env, tc, so, than, { gop: true }); if (!r.ok) return r; }
    await ghiSuKien(env, tc, cu.id, 'tin_trung', `Gộp việc #${id} vào việc này: ${v.tieu_de}`);
    return json({ ok: true, viec_id: cu.id, tieu_de: cu.tieu_de, truoc: doi && { han_ngay: cu.han_ngay, gio_hen: cu.gio_hen, buoi: cu.buoi } });
  }
  // Gợi ý cách làm một việc theo yêu cầu (bấm nút trong ngăn việc): không ghi gì vào việc, chỉ trả gợi ý kèm nguồn đã dùng.
  if ((khop = p.match(/^\/api\/viec\/(\d+)\/goi-y$/)) && m === 'POST') {
    const v = await env.CSDL.prepare("SELECT id, tieu_de, han_ngay, ghi_chu, du_an_id FROM viec WHERE id = ?1 AND to_chuc_id = ?2 AND trang_thai = 'mo'").bind(Number(khop[1]), tc).first();
    if (!v) return loi(404, 'Việc này không còn hoặc đã đóng.');
    await ghiHanhDong(env, tc, { nguon: 'web', loai: 'web_goi_y', viecId: v.id });
    const { results: daXong } = await env.CSDL.prepare("SELECT tieu_de FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'xong' ORDER BY xong_luc DESC LIMIT 60").bind(tc).all();
    const { results: dangMo } = await env.CSDL.prepare("SELECT tieu_de FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND id != ?2 ORDER BY id DESC LIMIT 40").bind(tc, v.id).all();
    const nc = await nguCanhGoiY(env, tc, v, daXong);
    const gn = await timGhiNho(env, tc, v.tieu_de, 3);
    nc.ghiNho = gn.map((x) => `${x.tieu_de}: ${x.noi_dung}`);
    try {
      const kq = await goiYViec(env, v, dangMo.map((x) => x.tieu_de), { ngoai: await docTichHop(env, tc, 'ai'), tram: tramCodex(tc, 45000), hoSo: await docHoSo(env, tc) }, nc);
      return json({ nhom: kq.nhom, nhan_nhom: NHAN_NHOM[kq.nhom], goi_y: kq.ghi_them, nguon: { ghi_nho: gn.map((x) => x.tieu_de), nhat_ky: nc.nhatKy.length > 0, viec_giong: nc.daXong, du_an: nc.duAn } });
    } catch (e) {
      return loi(502, `Chưa gợi ý được: ${String(e.message || e).slice(0, 150)}`);
    }
  }
  // Câu hỏi tiến độ soạn sẵn cho việc đã giao: chỉ trả chữ để trang đặt vào khung soạn, không gửi.
  if ((khop = p.match(/^\/api\/viec\/(\d+)\/nhap-hoi$/)) && m === 'GET') {
    const v = await env.CSDL.prepare('SELECT id, tieu_de, han_ngay, giao_cho, giao_khoa, so_lan_doi FROM viec WHERE id = ?1 AND to_chuc_id = ?2').bind(Number(khop[1]), tc).first();
    if (!v?.giao_cho) return loi(404, 'Việc này chưa giao cho ai.');
    await ghiMoXem(v.id);
    return json({ giao_cho: v.giao_cho, khoa: v.giao_khoa, chu: nhapHoiTienDo(v) });
  }
  // Một việc theo mã: trang mở thẳng việc khi bấm thông báo.
  if ((khop = p.match(/^\/api\/viec\/(\d+)$/)) && m === 'GET') {
    const v = await env.CSDL.prepare('SELECT * FROM viec WHERE id = ?1 AND to_chuc_id = ?2').bind(Number(khop[1]), tc).first();
    if (!v) return loi(404, 'Việc này không còn.');
    await ghiMoXem(v.id);
    return json({ viec: v });
  }
  if ((khop = p.match(/^\/api\/viec\/(\d+)$/)) && m === 'PATCH') return suaViec(env, tc, Number(khop[1]), await yeuCau.json().catch(() => ({})));

  return null;
}
