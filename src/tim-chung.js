// Tìm một từ khóa ở mọi nơi: ghi nhớ, việc, tin nhắn và thư, hỏi đáp với AI trên Telegram, phiên chat với Claude ở trạm.

import { CON_DUNG, chuDayDu, nhayCam, timGhiNho } from './ghi-nho.js';
import { chuanHoa } from './tien-ich.js';
import { goiPhong } from './tram-claude.js';

const MOI_NHOM = 10;
const CHO_TRAM = 2500; // trạm treo thì trả kết quả các nguồn khác, báo phiên Claude chưa tìm được

function hanCho(viec, ms) {
  let hen;
  return Promise.race([viec, new Promise((_, hong) => { hen = setTimeout(() => hong(new Error('quá hạn chờ')), ms); })]).finally(() => clearTimeout(hen));
}

// Lưu một lượt hỏi đáp trên Telegram để tìm lại. Có mật khẩu, số thẻ, số giấy tờ thì không lưu; lỗi ở đây không chặn câu trả lời.
export async function luuChatTelegram(env, tc, cau, traLoi, luc = new Date().toISOString()) {
  const c = String(cau || '').trim().slice(0, 2000);
  const t = String(traLoi || '').trim().slice(0, 4000);
  if (!c || !t || nhayCam(`${c} ${t}`)) return false;
  try {
    await env.CSDL.prepare('INSERT INTO chat_telegram (to_chuc_id, cau, tra_loi, tim, luc) VALUES (?1, ?2, ?3, ?4, ?5)').bind(tc, c, t, chuanHoa(`${c} ${t}`), luc).run();
    return true;
  } catch (e) {
    console.error('Lưu hỏi đáp Telegram lỗi', e);
    return false;
  }
}

// Đoạn ngắn quanh chỗ khớp (so không dấu), để thấy vì sao kết quả này hiện ra.
export function doanKhop(chu, q, dai = 180) {
  const s = String(chu || '').replace(/\s+/g, ' ').trim();
  if (s.length <= dai) return s;
  const don = (x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const ky = [...s.normalize('NFC')];
  const vi = ky.map((k) => don(k)[0] || ' ').join('').indexOf(don(String(q).normalize('NFC')).trim());
  const tu = Math.max(0, (vi < 0 ? 0 : vi) - 40);
  return `${tu ? '...' : ''}${ky.slice(tu, tu + dai).join('')}${tu + dai < ky.length ? '...' : ''}`;
}

// Bot Telegram là của riêng chủ tổ chức, nên thành viên khác không tìm thấy phần hỏi đáp đó.
export async function timChung(env, tc, tuKhoa, { laChu = false, choTram = CHO_TRAM } = {}) {
  const q = String(tuKhoa || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (chuanHoa(q).length < 2) return { q, nhom: [], chua: [] };
  // LIKE của SQLite phân biệt hoa thường ở chữ có dấu ("đề" khác "Đề"), nên so bằng chữ đã bỏ dấu ở đây.
  const qk = chuanHoa(q);
  const khop = (...chu) => chu.some((c) => chuanHoa(c).includes(qk));
  const qs = q.replace(/[%_]/g, '');
  const kieu = [...new Set([qs, qs.toLowerCase(), qs.toUpperCase(), qs.charAt(0).toUpperCase() + qs.slice(1).toLowerCase()])].map((x) => `%${x}%`);
  const chua = [];
  const thu = (ten, lam) => lam().catch((e) => { console.error(`Tìm ${ten} lỗi`, e); chua.push(ten); return []; });
  const sql = async (cau, ...ts) => (await env.CSDL.prepare(cau).bind(tc, ...ts).all()).results;
  const [nho, viec, tin, chat, tram] = await Promise.all([
    thu('ghi nhớ', async () => {
      const dung = (await sql(`SELECT id, loai, tieu_de, noi_dung, ly_do, da_loai, nhan FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY cap_nhat_luc DESC LIMIT 3000`)).filter((g) => khop(g.tieu_de, chuDayDu(g)));
      const co = new Set(dung.map((g) => g.id));
      return [...dung, ...(await timGhiNho(env, tc, q, MOI_NHOM)).filter((g) => !co.has(g.id))].slice(0, MOI_NHOM);
    }),
    thu('việc', async () => (await sql(`SELECT id, tieu_de, trang_thai, han_ngay, giao_cho FROM viec WHERE to_chuc_id = ?1 AND trang_thai IN ('mo', 'xong') ORDER BY trang_thai, id DESC LIMIT 5000`)).filter((v) => khop(v.tieu_de, v.giao_cho)).slice(0, MOI_NHOM)),
    thu('tin nhắn', async () => {
      const cot = 'SELECT id, nguon, nguoi_gui, nhom, tieu_de, noi_dung, thoi_diem FROM tin_nhan WHERE to_chuc_id = ?1 AND an = 0';
      const dk = kieu.map((_, i) => `noi_dung LIKE ?${i + 2} OR tieu_de LIKE ?${i + 2} OR nguoi_gui LIKE ?${i + 2}`).join(' OR ');
      const thay = await sql(`${cot} AND (${dk}) ORDER BY id DESC LIMIT ${MOI_NHOM}`, ...kieu);
      // Gõ không dấu: so ở 3000 tin mới nhất.
      return thay.length ? thay : (await sql(`${cot} ORDER BY id DESC LIMIT 3000`)).filter((t) => khop(t.noi_dung, t.tieu_de, t.nguoi_gui)).slice(0, MOI_NHOM);
    }),
    thu('hỏi đáp Telegram', async () => !laChu ? [] : sql('SELECT id, cau, tra_loi, luc FROM chat_telegram WHERE to_chuc_id = ?1 AND tim LIKE ?2 ORDER BY id DESC LIMIT ?3', `%${chuanHoa(q)}%`, MOI_NHOM)),
    thu('phiên Claude', async () => {
      const kq = await hanCho(goiPhong(env, tc, 'tim', { q, gioi_han: MOI_NHOM }), choTram);
      if (!kq.ds) { chua.push('phiên Claude'); return []; }
      return kq.ds;
    }),
  ]);
  const nhom = [
    { ma: 'ghi_nho', ds: nho.map((g) => ({ id: g.id, tieu_de: g.tieu_de, trich: doanKhop(chuDayDu(g), q), nhan: g.nhan, loai: g.loai })) },
    { ma: 'viec', ds: viec.map((v) => ({ id: v.id, tieu_de: v.tieu_de, trich: '', trang_thai: v.trang_thai, han_ngay: v.han_ngay })) },
    { ma: 'tin', ds: tin.map((t) => ({ id: t.id, tieu_de: [t.nguoi_gui, t.nhom || t.tieu_de].filter((x, i, a) => x && a.indexOf(x) === i).join(' · '), trich: doanKhop(t.noi_dung, q), nguon: t.nguon, luc: t.thoi_diem })) },
    { ma: 'telegram', ds: chat.map((c) => ({ id: c.id, tieu_de: c.cau.slice(0, 120), trich: doanKhop(c.tra_loi, q), luc: c.luc })) },
    { ma: 'claude', ds: tram.map((s) => ({ id: s.phien, tieu_de: s.tieu_de, trich: doanKhop(s.noi_dung, q), vai: s.vai, luc: s.luc })) },
  ].filter((n) => n.ds.length);
  return { q, nhom, chua: [...new Set(chua)] };
}
