import { chuanMau, MAU_HOP_LE } from './mau.js';
// Dự án: nhãn gom việc theo mảng, và lịch sử (dòng thời gian) của từng dự án.

import { chuanHoa, ngayVN } from './tien-ich.js';
import { nhayCam } from './ghi-nho.js';
import { chanLyDo } from './nhat-ky-hanh-dong.js';
import { KHONG_DE_SAU } from './viec-qua-gio.js';

export const DU_AN_TOI_DA = 30;

// Biểu tượng chọn sẵn cho dự án (ảnh đại diện nhanh khi chưa có ảnh riêng).
export const ICON_DU_AN = ['📁', '📣', '🎓', '🤖', '📊', '💼', '🧪', '🏗️', '🌐', '📝', '🎯', '💡', '🛒', '✈️', '🎬', '⚙️', '📚', '🤝', '🏢', '❤️'];
export const ANH_TOI_DA = 300 * 1024;
export const LOAI_ANH_DU_AN = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const khoaAnhDuAn = (tc, id) => `anh-du-an/${tc}/${id}`;

// Tên đủ riêng để nhận ra trong tin: từ 3 tiếng, hoặc có chữ viết tắt hay số ("NCS-K5"). Tên ngắn toàn chữ thường gặp ("Cá nhân") có trong nhiều câu
// không liên quan ("giấy tờ cá nhân"), nên chỉ khớp qua từ khóa.
const laTenRieng = (ten) => String(ten).trim().split(/\s+/).length >= 3 || /\p{Lu}{2}|\d/u.test(ten);
const cumCua = (d) => [...(laTenRieng(d.ten) ? [d.ten] : []), ...docTuKhoa(d.tu_khoa)];

// Tách chữ thành từng tiếng: goc như trong chữ, dau viết thường còn dấu, tron đã bỏ dấu. Dấu thanh đưa về cuối tiếng để "Hoà" và "Hòa" là một.
const DAU_THANH = /[\u0300\u0301\u0303\u0309\u0323]/g;
const tachTieng = (chu) => (String(chu || '').match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) || []).map((goc) => {
  const t = goc.toLowerCase().normalize('NFD');
  return { goc, dau: t.replace(DAU_THANH, '') + (t.match(DAU_THANH) || []).join(''), tron: chuanHoa(goc) };
});
const khongDau = (cacTieng) => cacTieng.every((t) => t.dau === t.tron);

// Cụm từ để nhận ra dự án id. hoa: chữ viết tắt từ 3 chữ cái trở xuống ("AI"), chỉ khớp chữ viết hoa, nếu không "có ai rảnh" cũng khớp.
// goTat: người dùng gõ từ khóa không dấu ("hoa lac") thì khớp cả chữ có dấu; một tiếng thì không, vì "hoa" trùng với "hóa đơn".
const taoCum = (id, chu) => {
  const tieng = tachTieng(chu);
  return { id, tieng, hoa: !/[\p{Ll}\p{N}]/u.test(chu) && chu.match(/\p{L}/gu)?.length <= 3, goTat: tieng.length > 1 && khongDau(tieng) };
};

// Mọi cụm của một danh sách dự án, tra theo tiếng đầu cho nhanh: có thể có vài trăm cụm. Một lô tách việc dùng một danh sách cho mọi việc nên nhớ lại.
const CUM_CUA_DS = new WeakMap();
function cumTheoTiengDau(duAn) {
  if (!CUM_CUA_DS.has(duAn)) {
    const ra = new Map();
    for (const cum of duAn.flatMap((d) => cumCua(d).filter((k) => chuanHoa(k).length >= 2).map((k) => taoCum(d.id, k)))) ra.set(cum.tieng[0].tron, [...(ra.get(cum.tieng[0].tron) || []), cum]);
    CUM_CUA_DS.set(duAn, ra);
  }
  return CUM_CUA_DS.get(duAn);
}

// Cắt tin thành đoạn: đoạn có dấu thì so có dấu ("học viên" khác "học viện"), đoạn viết không dấu thì so chữ đã bỏ dấu.
// Tên tệp là một đoạn riêng, vì hay viết không dấu trong tin có dấu. nho: Map giữ chữ đã tách, để các việc của một lô khỏi tách lại cả lô.
const CAT_DOAN = /\n\s*\n|(?<=Gửi tệp: )(.+)|(?<!\S)(\S*_\S*)/;
function tachDoan(chu, nho) {
  if (!nho.has(chu)) nho.set(chu, chu.split(CAT_DOAN).filter(Boolean).map((doan) => { const van = tachTieng(doan); return { van, coDau: !khongDau(van) }; }));
  return nho.get(chu);
}

// Mã các dự án có cụm (theoTiengDau, thêm các cụm trong them) nằm nguyên trong chu. Cụm nằm trong một cụm dài hơn thì bỏ ở chỗ đó: "hồ sơ thầu" không nêu dự
// án có từ khóa "hồ sơ". Cụm từ hai tiếng mà đúng chỗ đó gõ không dấu thì so chữ bỏ dấu, dù chỗ khác trong đoạn có dấu ("... kho sach moi nhé").
// Riêng cụm hai tiếng đứng giữa toàn chữ có dấu thì không: "thông tin chi tiết" không nêu từ khóa "tín chỉ".
function duAnDuocNeu(theoTiengDau, chu, them, nho) {
  const ra = new Set();
  for (const { van, coDau } of [chu].flat().filter(Boolean).flatMap((x) => tachDoan(String(x), nho))) {
    const nam = (cum, i) => {
      const o = van.slice(i, i + cum.tieng.length);
      const canh = [van[i - 1], van[i + o.length]].filter(Boolean);
      const soDau = coDau && !cum.goTat && !(o.length > 1 && khongDau(o) && (o.length > 2 || canh.some((t) => khongDau([t]))));
      return o.length === cum.tieng.length && o.every((a, j) => (soDau ? a.dau === cum.tieng[j].dau : a.tron === cum.tieng[j].tron) && (!cum.hoa || a.goc === a.goc.toUpperCase()));
    };
    const khop = van.flatMap((a, i) => [...(theoTiengDau.get(a.tron) || []), ...them.filter((c) => c.tieng[0].tron === a.tron)].filter((cum) => nam(cum, i)).map((cum) => ({ id: cum.id, dau: i, cuoi: i + cum.tieng.length })));
    for (const k of khop) if (!khop.some((x) => x.dau <= k.dau && x.cuoi >= k.cuoi && x.cuoi - x.dau > k.cuoi - k.dau)) ra.add(k.id);
  }
  return [...ra];
}

// Việc thuộc dự án nào, xét theo thứ tự (PM quyết 26/12/2026: tin, rồi cuộc trò chuyện, cuối cùng mới tới AI):
// 1. Tin nguồn (chu) nêu tên riêng hoặc nguyên cụm từ khóa của đúng một dự án. Tin nêu từ hai dự án, chỉ nêu một tên ngắn, hoặc dự án nêu ở tin khác cùng lô
//    (tinKhac), thì phải trùng với tên AI đưa.
// 2. Dự án người dùng đã xếp cho cuộc trò chuyện (macDinh, xem duAnCuaCuoc ở viec.js).
// 3. Tên nhóm, tên người gửi (nhom) nêu đúng một dự án. Không gộp vào bước 1: đó không phải lời của tin, gộp vào thì đè cả lần người dùng tự xếp.
// 4. Tên AI đưa.
// Dự án đã ngừng không nhận việc, nhưng vẫn dò tên: tin nêu "Kho sách mới" (đã ngừng) không phải tin nêu "Kho sách".
// duAn: [{ id, ten, tu_khoa: string[] | json, ngung_luc }]. chu, tinKhac, nhom: một đoạn chữ hoặc mảng. nho: Map dùng chung cho các việc của một lô (xem tachDoan).
// Trả { id, cach }, cach: 'ten' | 'cuoc' | 'nhom' | 'ai', hoặc null.
export function chonDuAn(duAn, tenAi, chu, macDinh = null, { tinKhac = [], nhom = [], nho = new Map() } = {}) {
  const dung = (duAn || []).filter((d) => !d.ngung_luc);
  const cacCum = cumTheoTiengDau(duAn || []);
  const neu = (cho, them = []) => duAnDuocNeu(cacCum, cho, them, nho).filter((id) => dung.some((d) => d.id === id));
  const tenAiTron = chuanHoa(tenAi);
  const ai = tenAiTron ? dung.find((d) => chuanHoa(d.ten) === tenAiTron) : null;

  const trongTin = neu(chu);
  if (trongTin.length === 1) return { id: trongTin[0], cach: 'ten' };
  // AI đã đưa tên này nên không so chặt kiểu chữ: "lớp ncb", "Khảo sát ban đọc" (thiếu một dấu) vẫn là tin nêu tên.
  if (ai && (trongTin.length ? trongTin : neu([chu, tinKhac].flat(), [{ ...taoCum(ai.id, ai.ten), goTat: true, hoa: false }])).includes(ai.id)) return { id: ai.id, cach: 'ten' };
  if (dung.some((d) => d.id === macDinh)) return { id: macDinh, cach: 'cuoc' };
  const trongNhom = neu(nhom);
  if (trongNhom.length === 1) return { id: trongNhom[0], cach: 'nhom' };
  return { id: ai?.id ?? null, cach: ai ? 'ai' : null };
}

// Tệp: tên nhóm, thư mục hoặc tên tệp nêu đúng một dự án đang dùng. Tên tệp hay viết không dấu và không giữ chữ hoa nên so chữ đã bỏ dấu.
function duAnTrongTenTep(duAn, chu) {
  const van = ` ${chuanHoa(chu)} `;
  const neu = duAn.filter((d) => !d.ngung_luc && cumCua(d).map(chuanHoa).some((k) => k.length >= 2 && van.includes(` ${k} `)));
  return neu.length === 1 ? neu[0].id : null;
}

// Gán dự án cho tệp chưa có dự án: theo từ khóa trong tên nhóm, thư mục và tên tệp; rồi theo dự án của việc
// sinh ra từ cùng tin nhắn; rồi theo dự án phổ biến nhất của các tệp khác trong cùng nhóm hay người gửi.
// Tệp người dùng đã chọn tay (du_an_nguon = 'tay') không bao giờ bị đổi.
export async function phanDuAnChoTep(env, tc) {
  const duAn = await docDuAn(env, tc);
  if (!duAn.length) return 0;
  const { results } = await env.CSDL.prepare(
    `SELECT t.id, t.ten, t.thu_muc, t.nguoi_gui, t.du_an_id, t.du_an_nguon, m.nhom,
       (SELECT v.du_an_id FROM viec v WHERE v.tin_nhan_id = t.tin_nhan_id AND v.du_an_id IS NOT NULL LIMIT 1) AS du_an_viec
     FROM tep t LEFT JOIN tin_nhan m ON m.id = t.tin_nhan_id
     WHERE t.to_chuc_id = ?1 ORDER BY t.id DESC LIMIT 600`,
  ).bind(tc).all();
  const khoaNhom = (r) => (r.nhom || r.nguoi_gui || '').trim();
  const dem = new Map(); // nhóm -> (dự án -> số tệp)
  for (const r of results) {
    const k = khoaNhom(r);
    if (!k || !r.du_an_id) continue;
    const m = dem.get(k) || new Map();
    m.set(r.du_an_id, (m.get(r.du_an_id) || 0) + 1);
    dem.set(k, m);
  }
  const cau = [];
  for (const r of results) {
    if (r.du_an_id || r.du_an_nguon === 'tay') continue;
    let id = duAnTrongTenTep(duAn, `${r.nhom || ''} ${r.thu_muc || ''} ${r.ten}`) || r.du_an_viec;
    if (!id) {
      const m = dem.get(khoaNhom(r));
      if (m) id = [...m.entries()].sort((a, b) => b[1] - a[1])[0][0];
    }
    if (id) cau.push(env.CSDL.prepare("UPDATE tep SET du_an_id = ?1, du_an_nguon = 'tu_dong' WHERE id = ?2 AND to_chuc_id = ?3 AND du_an_id IS NULL").bind(id, r.id, tc));
  }
  if (cau.length) { if (env.CSDL.batch) await env.CSDL.batch(cau); else for (const c of cau) await c.run(); }
  return cau.length;
}

export function docTuKhoa(v) {
  if (Array.isArray(v)) return v.map(String);
  try {
    const m = JSON.parse(v || '[]');
    return Array.isArray(m) ? m.map(String) : [];
  } catch {
    return [];
  }
}

export async function docDuAn(env, tc) {
  const { results } = await env.CSDL.prepare(
    'SELECT id, ten, tu_khoa, thu_tu, mau, sao, icon, anh_khoa, drive_link, drive_duong_dan, drive_kho_id, ngung_luc FROM du_an WHERE to_chuc_id = ?1 ORDER BY sao DESC, thu_tu, id',
  ).bind(tc).all();
  return results.map((d) => ({ ...d, tu_khoa: docTuKhoa(d.tu_khoa) }));
}

// Ghi một sự kiện vào lịch sử của việc: tao, tien_do, xong, mo_lai, doi_du_an, doi_han, de_sau, dua_ve...
export async function ghiSuKien(env, tc, viecId, loai, noiDung, tinNhanId = null, lyDo = null, luc = new Date().toISOString()) {
  // Lý do là chữ người dùng gõ: lọc bí mật ngay lúc ghi, dính thì thay bằng dấu chặn.
  const ly0 = lyDo ? String(lyDo).trim().slice(0, 200) : '';
  const ly = ly0 && nhayCam(ly0) ? chanLyDo(ly0) : ly0;
  const nd = noiDung ? String(noiDung).slice(0, 500) : null;
  // Chỉ chạm cột ly_do (migration 0044) khi có lý do, để sự kiện thường không phụ thuộc thứ tự áp migration.
  if (ly) {
    await env.CSDL.prepare('INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, tin_nhan_id, luc, ly_do) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)').bind(tc, viecId, loai, nd, tinNhanId, luc, ly).run();
    return;
  }
  await env.CSDL.prepare('INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, tin_nhan_id, luc) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(tc, viecId, loai, nd, tinNhanId, luc).run();
}

export function kiemDuAn(than, { batBuoc }) {
  const ra = {};
  if ('ten' in than || batBuoc) {
    const t = String(than.ten || '').trim();
    if (!t) return { loi: 'Nhập tên dự án.' };
    if (t.length > 60) return { loi: 'Tên dự án dài quá 60 ký tự.' };
    ra.ten = t;
  }
  if ('tu_khoa' in than) {
    const ds = Array.isArray(than.tu_khoa) ? than.tu_khoa : String(than.tu_khoa || '').split(/[,\n]/);
    ra.tu_khoa = [...new Set(ds.map((x) => String(x).trim()).filter(Boolean))].slice(0, 20).map((x) => x.slice(0, 40));
  }
  if ('mau' in than) {
    const m = chuanMau(than.mau);
    if (m === undefined) return { loi: 'Màu không hợp lệ.' };
    ra.mau = m;
  }
  if ('sao' in than) ra.sao = than.sao ? 1 : 0;
  if ('ngung' in than) ra.ngung = Boolean(than.ngung);
  if ('icon' in than) {
    if (than.icon === null || than.icon === '') ra.icon = null;
    else if (ICON_DU_AN.includes(than.icon)) ra.icon = than.icon;
    else return { loi: 'Biểu tượng không có trong danh sách.' };
  }
  if ('drive_link' in than) {
    const l = chuanLinkDrive(than.drive_link);
    if (l === undefined) return { loi: 'Link thư mục Drive phải bắt đầu bằng https://drive.google.com/ hoặc https://docs.google.com/.' };
    ra.drive_link = l;
  }
  if ('drive_duong_dan' in than) {
    const d = chuanDuongDanDrive(than.drive_duong_dan);
    if (d === undefined) return { loi: 'Đường dẫn trong Drive không hợp lệ: dùng dạng 01_Projects/IPSOS, không bắt đầu bằng dấu /, không có "..".' };
    ra.drive_duong_dan = d;
  }
  return { duAn: ra };
}

// Trả null nếu để trống, undefined nếu sai, chuỗi nếu đúng.
export function chuanLinkDrive(v) {
  const s = String(v ?? '').trim();
  if (!s) return null;
  if (s.length > 300 || !/^https:\/\/(drive|docs)\.google\.com\/[^\s]+$/.test(s)) return undefined;
  return s;
}

// Đường dẫn tương đối, các đoạn cách nhau dấu /, không đoạn nào là "." hoặc "..", không ký tự điều khiển hay dấu \.
export function chuanDuongDanDrive(v) {
  const s = String(v ?? '').trim().replace(/^\/+|\/+$/g, '');
  if (!s) return null;
  if (s.length > 200 || /[\\\u0000-\u001f]/.test(s)) return undefined;
  if (s.split('/').some((d) => !d.trim() || d === '.' || d === '..')) return undefined;
  return s;
}

// Việc trong Để sau đếm riêng, không nằm trong "đang mở".
const NGAN = `CASE WHEN ${KHONG_DE_SAU} THEN trang_thai ELSE 'de_sau' END`;

export async function dsDuAnKemSo(env, tc) {
  const ds = await docDuAn(env, tc);
  const { results } = await env.CSDL.prepare(
    `SELECT du_an_id, ${NGAN} AS ngan, COUNT(*) AS so FROM viec WHERE to_chuc_id = ?1 AND du_an_id IS NOT NULL GROUP BY du_an_id, ngan`,
  ).bind(tc).all();
  const homNay = ngayVN();
  const bayNgay = new Date(Date.now() - 7 * 864e5).toISOString();
  const { results: so2 } = await env.CSDL.prepare(
    `SELECT du_an_id,
       SUM(CASE WHEN trang_thai = 'mo' AND ${KHONG_DE_SAU} AND han_ngay IS NOT NULL AND han_ngay < ?2 THEN 1 ELSE 0 END) AS qua_han,
       SUM(CASE WHEN trang_thai = 'xong' AND xong_luc >= ?3 THEN 1 ELSE 0 END) AS xong_7_ngay
     FROM viec WHERE to_chuc_id = ?1 AND du_an_id IS NOT NULL GROUP BY du_an_id`,
  ).bind(tc, homNay, bayNgay).all();
  const dem = (d, ngan) => results.find((r) => r.du_an_id === d.id && r.ngan === ngan)?.so || 0;
  return ds.map((d) => ({
    ...d,
    qua_han: so2.find((r) => r.du_an_id === d.id)?.qua_han || 0,
    xong_7_ngay: so2.find((r) => r.du_an_id === d.id)?.xong_7_ngay || 0,
    dang_mo: dem(d, 'mo'),
    de_sau: dem(d, 'de_sau'),
    da_xong: dem(d, 'xong'),
    can_tu_khoa: !cumCua(d).length, // tên ngắn, chưa có từ khóa: máy không tự nhận ra dự án này trong tin
  }));
}

// Tên chỉ khác chữ hoa, khoảng trắng cũng là trùng: để hai dự án như vậy thì tin nêu tên nào cũng thấy cả hai nên máy không xếp được.
// id: dự án đang sửa. Giữ nguyên tên cũ thì không tính, để dự án đã trùng từ trước vẫn sửa được phần khác.
const TRUNG_TEN = { loi: 'Đã có dự án tên này.' };
const tenSo = (ten) => ten.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');
async function trungTen(env, tc, ten, id = null) {
  const { results } = await env.CSDL.prepare('SELECT id, ten FROM du_an WHERE to_chuc_id = ?1').bind(tc).all();
  return !results.some((d) => d.id === id && d.ten === ten) && results.some((d) => d.id !== id && tenSo(d.ten) === tenSo(ten));
}

export async function taoDuAn(env, tc, than) {
  const k = kiemDuAn(than, { batBuoc: true });
  if (k.loi) return { loi: k.loi };
  if (await trungTen(env, tc, k.duAn.ten)) return TRUNG_TEN;
  const dem = await env.CSDL.prepare('SELECT COUNT(*) AS so, COALESCE(MAX(thu_tu), 0) AS cuoi FROM du_an WHERE to_chuc_id = ?1').bind(tc).first();
  if (dem.so >= DU_AN_TOI_DA) return { loi: `Tối đa ${DU_AN_TOI_DA} dự án.` };
  // Không chọn màu thì lấy màu chưa dùng đầu tiên, hết thì quay vòng.
  let mau = k.duAn.mau;
  if (mau === undefined) {
    const { results } = await env.CSDL.prepare('SELECT mau FROM du_an WHERE to_chuc_id = ?1').bind(tc).all();
    const dung = new Set(results.map((r) => r.mau));
    mau = MAU_HOP_LE.find((m) => !dung.has(m)) ?? MAU_HOP_LE[dem.so % MAU_HOP_LE.length];
  }
  try {
    const d = await env.CSDL.prepare(
      'INSERT INTO du_an (to_chuc_id, ten, tu_khoa, thu_tu, tao_luc, mau, drive_link, drive_duong_dan) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id',
    ).bind(tc, k.duAn.ten, JSON.stringify(k.duAn.tu_khoa || []), dem.cuoi + 1, new Date().toISOString(), mau, k.duAn.drive_link ?? null, k.duAn.drive_duong_dan ?? null).first();
    return { id: d.id };
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) return TRUNG_TEN;
    throw e;
  }
}

export async function suaDuAn(env, tc, id, than) {
  const k = kiemDuAn(than, { batBuoc: false });
  if (k.loi) return { loi: k.loi };
  if ('ten' in k.duAn && await trungTen(env, tc, k.duAn.ten, id)) return TRUNG_TEN;
  const gan = [];
  const gt = [];
  if ('ten' in k.duAn) { gt.push(k.duAn.ten); gan.push(`ten = ?${gt.length + 2}`); }
  if ('tu_khoa' in k.duAn) { gt.push(JSON.stringify(k.duAn.tu_khoa)); gan.push(`tu_khoa = ?${gt.length + 2}`); }
  if ('mau' in k.duAn) { gt.push(k.duAn.mau); gan.push(`mau = ?${gt.length + 2}`); }
  if ('sao' in k.duAn) { gt.push(k.duAn.sao); gan.push(`sao = ?${gt.length + 2}`); }
  if ('icon' in k.duAn) { gt.push(k.duAn.icon); gan.push(`icon = ?${gt.length + 2}`); }
  if ('drive_link' in k.duAn) { gt.push(k.duAn.drive_link); gan.push(`drive_link = ?${gt.length + 2}`); }
  if ('drive_duong_dan' in k.duAn) { gt.push(k.duAn.drive_duong_dan); gan.push(`drive_duong_dan = ?${gt.length + 2}`); }
  // Ngừng: giữ việc và lịch sử, chỉ thôi nhận việc mới. Bấm lại khi đã ngừng thì giữ mốc cũ.
  if (k.duAn.ngung) { gt.push(new Date().toISOString()); gan.push(`ngung_luc = COALESCE(ngung_luc, ?${gt.length + 2})`); } else if (k.duAn.ngung === false) gan.push('ngung_luc = NULL');
  if (!gan.length) return { loi: 'Không có gì để sửa.' };
  try {
    const cu = 'ten' in k.duAn ? await env.CSDL.prepare('SELECT ten FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first() : null;
    const kq = await env.CSDL.prepare(`UPDATE du_an SET ${gan.join(', ')} WHERE id = ?1 AND to_chuc_id = ?2`).bind(id, tc, ...gt).run();
    // Ô hỏi đang chờ ghi lựa chọn bằng tên: đổi theo, không thì bấm nút xong máy báo dự án không còn nhận việc.
    if (kq.meta.changes && cu && cu.ten !== k.duAn.ten) {
      try {
        await env.CSDL.prepare("UPDATE cau_hoi_ai SET lua_chon = replace(lua_chon, ?2, ?3) WHERE to_chuc_id = ?1 AND loai = 'du_an' AND trang_thai IN ('moi', 'cho')").bind(tc, JSON.stringify(cu.ten), JSON.stringify(k.duAn.ten)).run();
      } catch (e) {
        console.error('Đổi tên dự án trong ô hỏi lỗi', e); // tên đã đổi xong, không báo hỏng vì bước phụ này
      }
    }
    // Đổi màu dự án thì các sự kiện Lịch của việc theo màu này cần đổi màu theo.
    if (kq.meta.changes && 'mau' in k.duAn) await env.CSDL.prepare("UPDATE viec SET can_dong_bo = 1 WHERE to_chuc_id = ?1 AND du_an_id = ?2 AND mau IS NULL AND lich_event_id IS NOT NULL AND trang_thai = 'mo'").bind(tc, id).run();
    return kq.meta.changes ? {} : { loi: 'Không tìm thấy dự án.', ma: 404 };
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) return TRUNG_TEN;
    throw e;
  }
}

// Xóa dự án chỉ gỡ nhãn khỏi các việc, không xóa việc nào.
export async function xoaDuAn(env, tc, id) {
  await env.CSDL.prepare('UPDATE viec SET du_an_id = NULL WHERE to_chuc_id = ?1 AND du_an_id = ?2').bind(tc, id).run();
  const kq = await env.CSDL.prepare('DELETE FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).run();
  if (kq.meta.changes && env.TEP) await env.TEP.delete(khoaAnhDuAn(tc, id)).catch(() => {});
  return kq.meta.changes ? {} : { loi: 'Không tìm thấy dự án.', ma: 404 };
}

// Dòng thời gian của dự án: sự kiện của mọi việc đang thuộc dự án, cùng các tệp đi kèm tin của những việc đó.
export async function lichSuDuAn(env, tc, id) {
  const d = await env.CSDL.prepare('SELECT id, ten, tu_khoa, mau, icon, anh_khoa, drive_link, drive_duong_dan, ngung_luc FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first();
  if (!d) return null;
  const [sk, tep, viec] = await Promise.all([
    env.CSDL.prepare(
      `SELECT e.id, e.viec_id, e.loai, e.noi_dung, e.luc, e.tin_nhan_id, v.tieu_de, v.trang_thai, v.nguon
       FROM viec_su_kien e JOIN viec v ON v.id = e.viec_id AND v.to_chuc_id = e.to_chuc_id
       WHERE e.to_chuc_id = ?1 AND v.du_an_id = ?2 ORDER BY e.luc DESC, e.id DESC LIMIT 200`,
    ).bind(tc, id).all(),
    env.CSDL.prepare(
      `SELECT t.id, t.ten, t.nguon, t.nguoi_gui, t.tao_luc FROM tep t
       WHERE t.to_chuc_id = ?1 AND t.tin_nhan_id IN (
         SELECT tin_nhan_id FROM viec WHERE to_chuc_id = ?1 AND du_an_id = ?2 AND tin_nhan_id IS NOT NULL
         UNION SELECT e.tin_nhan_id FROM viec_su_kien e JOIN viec v ON v.id = e.viec_id WHERE e.to_chuc_id = ?1 AND v.du_an_id = ?2 AND e.tin_nhan_id IS NOT NULL)
       ORDER BY t.id DESC LIMIT 50`,
    ).bind(tc, id).all(),
    env.CSDL.prepare(`SELECT ${NGAN} AS ngan, COUNT(*) AS so FROM viec WHERE to_chuc_id = ?1 AND du_an_id = ?2 GROUP BY ngan`).bind(tc, id).all(),
  ]);
  const dem = (ngan) => viec.results.find((r) => r.ngan === ngan)?.so || 0;
  return { du_an: { ...d, tu_khoa: docTuKhoa(d.tu_khoa) }, dang_mo: dem('mo'), de_sau: dem('de_sau'), da_xong: dem('xong'), su_kien: sk.results, tep: tep.results };
}

// Lưu thứ tự các dự án (kéo cột ở trang Việc): ids từ đầu tới cuối.
export async function sapXepDuAn(env, tc, ids) {
  const ds = Array.isArray(ids) ? ids.map(Number) : [];
  if (!ds.length || ds.length > DU_AN_TOI_DA || ds.some((x) => !Number.isInteger(x) || x <= 0)) return { loi: 'Danh sách dự án không hợp lệ.' };
  const cau = ds.map((id, i) => env.CSDL.prepare('UPDATE du_an SET thu_tu = ?1 WHERE id = ?2 AND to_chuc_id = ?3').bind(i + 1, id, tc));
  if (env.CSDL.batch) await env.CSDL.batch(cau);
  else for (const c of cau) await c.run();
  return {};
}

// Ảnh đại diện tải lên: đã thu nhỏ ở trình duyệt, ở đây chỉ kiểm loại và cỡ rồi lưu vào kho tệp.
export async function datAnhDuAn(env, tc, id, loai, byte) {
  if (!LOAI_ANH_DU_AN[loai]) return { loi: 'Chỉ nhận ảnh JPG, PNG hoặc WebP.', ma: 415 };
  if (!byte.byteLength) return { loi: 'Ảnh trống.' };
  if (byte.byteLength > ANH_TOI_DA) return { loi: 'Ảnh lớn quá (tối đa 300 KB), hãy chọn ảnh nhỏ hơn.', ma: 413 };
  const d = await env.CSDL.prepare('SELECT id FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first();
  if (!d) return { loi: 'Không tìm thấy dự án.', ma: 404 };
  if (!env.TEP) return { loi: 'Chưa có kho tệp để lưu ảnh.', ma: 503 };
  await env.TEP.put(khoaAnhDuAn(tc, id), byte, { httpMetadata: { contentType: loai } });
  // Khóa kèm thời điểm để trình duyệt tải lại ảnh mới.
  const khoa = String(Date.now());
  await env.CSDL.prepare('UPDATE du_an SET anh_khoa = ?1 WHERE id = ?2 AND to_chuc_id = ?3').bind(khoa, id, tc).run();
  return { anh_khoa: khoa };
}

export async function xoaAnhDuAn(env, tc, id) {
  const kq = await env.CSDL.prepare('UPDATE du_an SET anh_khoa = NULL WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).run();
  if (!kq.meta.changes) return { loi: 'Không tìm thấy dự án.', ma: 404 };
  if (env.TEP) await env.TEP.delete(khoaAnhDuAn(tc, id)).catch(() => {});
  return {};
}

export async function docAnhDuAn(env, tc, id) {
  const d = await env.CSDL.prepare('SELECT anh_khoa FROM du_an WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first();
  if (!d?.anh_khoa || !env.TEP) return null;
  return env.TEP.get(khoaAnhDuAn(tc, id));
}
