// Trang từng người: gom tin nhắn, việc, điều đã nhớ và quyết định liên quan tới một người.
// Khớp tên phải đúng từng chữ, giữ dấu ("Lan" khác "Lân"); không chắc là cùng một người thì để riêng, không đoán.

import { CON_DUNG } from './ghi-nho.js';
import { ngayVN } from './tien-ich.js';
import { KHONG_DE_SAU } from './viec-qua-gio.js';

export const khoaTen = (s) => String(s || '').normalize('NFC').replace(/<[^>]*>/g, ' ').replace(/["\s]+/g, ' ').trim().toLowerCase();
export const tenHien = (s) => String(s || '').normalize('NFC').replace(/<[^>]*>/g, ' ').replace(/["\s]+/g, ' ').trim();

const XUNG_HO = new Set(['thầy', 'cô', 'anh', 'chị', 'em', 'bác', 'chú', 'ông', 'bà', 'gs', 'pgs', 'ts', 'ths']);
// Chữ hay đứng đầu câu trước một tên. Chữ viết hoa khác đứng liền trước thì coi là họ của người khác.
const DAU_CAU = new Set(['gọi', 'nhắc', 'gửi', 'họp', 'hỏi', 'báo', 'mời', 'gặp', 'giao', 'xin', 'trả', 'nhờ', 'chờ', 'đợi', 'hẹn', 'với', 'cho', 'của', 'về', 'và', 'cùng', 'theo', 'đón', 'đưa', 'lấy', 'nhận', 'nộp', 'xem', 'duyệt', 'ký', 'do', 'để']);
const vietHoa = (c) => Boolean(c) && c !== c.toLowerCase();

// Văn bản có nhắc đúng tên này không. Thà sót còn hơn gán nhầm: tên một chữ ("An", "Hải") không khớp qua chữ ("An toàn", "Hải Phòng");
// tên phải viết hoa; chữ liền kề viết hoa là tên dài hơn của người khác ("Nguyễn An Bình", "Lê Nguyễn An") thì không khớp.
export function nhacTen(chu, ten) {
  const t = tenHien(ten);
  if (!t.includes(' ')) return false;
  const s = String(chu || '').normalize('NFC').replace(/\s+/g, ' ');
  const mau = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${mau}(?![\\p{L}\\p{N}])`, 'giu'))) {
    if (!m[0].split(' ').every((x) => vietHoa(x[0]) || XUNG_HO.has(x))) continue;
    if (vietHoa(s.slice(m.index + m[0].length).match(/^ (\p{L})/u)?.[1])) continue;
    const truoc = s.slice(0, m.index).match(/(\p{L}+)\.? $/u)?.[1];
    if (truoc && vietHoa(truoc[0]) && !XUNG_HO.has(truoc.toLowerCase()) && !DAU_CAU.has(truoc.toLowerCase())) continue;
    return true;
  }
  return false;
}

const KHONG_PHAI_NGUOI = new Set(['tôi', '']);

export async function dsNguoi(env, tc) {
  const [nho, giao, zalo] = await env.CSDL.batch([
    env.CSDL.prepare(`SELECT tieu_de AS ten FROM ghi_nho WHERE to_chuc_id = ?1 AND loai = 'nguoi' AND ${CON_DUNG} ORDER BY cap_nhat_luc DESC LIMIT 500`).bind(tc),
    env.CSDL.prepare(`SELECT giao_cho AS ten, SUM(${KHONG_DE_SAU}) AS n FROM viec WHERE to_chuc_id = ?1 AND trang_thai = 'mo' AND giao_cho IS NOT NULL GROUP BY giao_cho`).bind(tc),
    env.CSDL.prepare(`SELECT nguoi_gui AS ten, COUNT(*) AS n, MAX(thoi_diem) AS luc FROM tin_nhan WHERE to_chuc_id = ?1 AND nguon = 'zalo' AND an = 0 AND ma_hoi_thoai LIKE 'ca-nhan:%' GROUP BY nguoi_gui ORDER BY luc DESC LIMIT 500`).bind(tc),
  ]);
  const ds = new Map();
  const lay = (ten) => {
    const k = khoaTen(ten);
    if (KHONG_PHAI_NGUOI.has(k)) return null;
    if (!ds.has(k)) ds.set(k, { ten: tenHien(ten), so_nho: 0, so_viec: 0, so_tin: 0, luc: null });
    return ds.get(k);
  };
  for (const r of giao.results) { const x = lay(r.ten); if (x) x.so_viec += r.n; }
  for (const r of nho.results) { const x = lay(r.ten); if (x) x.so_nho++; }
  for (const r of zalo.results) { const x = lay(r.ten); if (x) { x.so_tin += r.n; if (!x.luc || r.luc > x.luc) x.luc = r.luc; } }
  return [...ds.values()].sort((a, b) => b.so_viec - a.so_viec || String(b.luc || '').localeCompare(String(a.luc || '')) || a.ten.localeCompare(b.ten, 'vi')).slice(0, 300);
}

export async function hoSoNguoi(env, tc, ten) {
  const khoa = khoaTen(ten);
  const [gui, viec, nho] = await env.CSDL.batch([
    env.CSDL.prepare('SELECT DISTINCT nguoi_gui FROM tin_nhan WHERE to_chuc_id = ?1 AND an = 0').bind(tc),
    env.CSDL.prepare(`SELECT id, tieu_de, han_ngay, trang_thai, giao_cho, hoi_lai_ngay, tin_nhan_id FROM viec WHERE to_chuc_id = ?1 AND trang_thai IN ('mo', 'xong') ORDER BY trang_thai, id DESC LIMIT 3000`).bind(tc),
    env.CSDL.prepare(`SELECT id, loai, tieu_de, noi_dung, ly_do, da_loai, nhan, nguon, cap_nhat_luc FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY cap_nhat_luc DESC LIMIT 2000`).bind(tc),
  ]);
  const tenGui = gui.results.map((r) => r.nguoi_gui).filter((x) => khoaTen(x) === khoa && !KHONG_PHAI_NGUOI.has(khoaTen(x))).slice(0, 20);
  let tin = [];
  let hoiThoai = [];
  let idTin = new Set();
  if (tenGui.length) {
    const cho = tenGui.map((_, i) => `?${i + 2}`).join(',');
    const [t, h, i] = await env.CSDL.batch([
      env.CSDL.prepare(`SELECT id, nguon, nhom, tieu_de, substr(noi_dung, 1, 220) AS trich, thoi_diem FROM tin_nhan WHERE to_chuc_id = ?1 AND an = 0 AND nguoi_gui IN (${cho}) ORDER BY thoi_diem DESC LIMIT 15`).bind(tc, ...tenGui),
      env.CSDL.prepare(`SELECT DISTINCT ma_hoi_thoai AS khoa FROM tin_nhan WHERE to_chuc_id = ?1 AND an = 0 AND nguon = 'zalo' AND ma_hoi_thoai LIKE 'ca-nhan:%' AND nguoi_gui IN (${cho}) LIMIT 5`).bind(tc, ...tenGui),
      env.CSDL.prepare(`SELECT v.id FROM viec v JOIN tin_nhan t ON t.id = v.tin_nhan_id AND t.to_chuc_id = v.to_chuc_id WHERE v.to_chuc_id = ?1 AND t.an = 0 AND t.nguoi_gui IN (${cho})`).bind(tc, ...tenGui),
    ]);
    tin = t.results;
    hoiThoai = h.results.map((r) => r.khoa);
    idTin = new Set(i.results.map((r) => r.id));
  }
  const lienQuan = viec.results.flatMap((v) => {
    const vi = v.giao_cho && khoaTen(v.giao_cho) === khoa ? 'giao' : idTin.has(v.id) ? 'tu_tin' : !v.giao_cho && nhacTen(v.tieu_de, ten) ? 'nhac' : null;
    return vi ? [{ id: v.id, tieu_de: v.tieu_de, han_ngay: v.han_ngay, trang_thai: v.trang_thai, hoi_lai_ngay: v.hoi_lai_ngay, vi }] : [];
  });
  const nhoLien = nho.results.filter((g) => (g.loai === 'nguoi' && khoaTen(g.tieu_de) === khoa) || [g.tieu_de, g.noi_dung, g.ly_do].some((x) => nhacTen(x, ten)));
  return {
    ten: tenHien(ten),
    hom_nay: ngayVN(),
    // Nhiều cuộc trò chuyện cùng tên có thể là nhiều người: giao diện phải nói ra, không nhập làm một trong im lặng.
    hoi_thoai: hoiThoai,
    dia_chi: [...new Set(tenGui.map((x) => x.match(/<([^<>\s]+@[^<>\s]+)>/)?.[1].toLowerCase()).filter(Boolean))],
    tin,
    viec: [...lienQuan.filter((v) => v.trang_thai === 'mo').slice(0, 50), ...lienQuan.filter((v) => v.trang_thai === 'xong').slice(0, 10)],
    quyet_dinh: nhoLien.filter((g) => g.loai === 'quyet_dinh').slice(0, 30),
    ghi_nho: nhoLien.filter((g) => g.loai !== 'quyet_dinh').slice(0, 30),
  };
}
