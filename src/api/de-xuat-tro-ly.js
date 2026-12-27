// API giao diện: Trợ lý đề xuất (trang #tro-ly). Xem src/de-xuat-tro-ly.js.
// Mỗi nhóm nhận (yeuCau, env, phien, url) và trả Response, hoặc null nếu địa chỉ không thuộc nhóm này.
import { boDeXuat, dsDeXuat, dsNguoiKhac, duyetDeXuat, hoanTacMayLam, motDeXuat } from '../de-xuat-tro-ly.js';
import { dangLam } from '../tro-ly-dang-lam.js';
import { json, loi } from '../tien-ich.js';
import { laChu } from './chung.js';

export async function xuLyDeXuatTroLy(yeuCau, env, phien, url) {
  const p = url.pathname;
  const m = yeuCau.method;
  const tc = phien.to_chuc.id;
  if (!p.startsWith('/api/de-xuat-tro-ly')) return null;
  // Đề xuất có nháp tin, nội dung việc: chỉ chủ tổ chức xem và duyệt, như nút trên Telegram.
  if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức xem và duyệt được đề xuất của trợ lý.');

  if (p === '/api/de-xuat-tro-ly' && m === 'GET') {
    // Phần "đang làm" chỉ để xem: lỗi ở đó không được làm mất các nút Duyệt.
    const dangLamKq = await dangLam(env, tc).catch((e) => { console.error('Trợ lý đang làm lỗi', e); return null; });
    return json({ ...(await dsDeXuat(env, tc)), dang_lam: dangLamKq });
  }
  if (p === '/api/de-xuat-tro-ly/nguoi-khac' && m === 'GET') return json({ viec: await dsNguoiKhac(env, tc) });
  let khop;
  if ((khop = p.match(/^\/api\/de-xuat-tro-ly\/(\d+)$/)) && m === 'GET') {
    const dx = await motDeXuat(env, tc, Number(khop[1]));
    return dx ? json({ de_xuat: dx }) : loi(404, 'Không tìm thấy đề xuất.');
  }
  if ((khop = p.match(/^\/api\/de-xuat-tro-ly\/(\d+)\/(duyet|bo)$/)) && m === 'POST') {
    const than = await yeuCau.json().catch(() => ({}));
    const kq = khop[2] === 'duyet'
      ? await duyetDeXuat(env, tc, Number(khop[1]), { qua: 'web', sua: than?.sua || null })
      : await boDeXuat(env, tc, Number(khop[1]), { qua: 'web' });
    return kq.ok ? json(kq) : loi(kq.ma || 400, kq.loi);
  }
  if ((khop = p.match(/^\/api\/de-xuat-tro-ly\/(\d+)\/hoan-tac$/)) && m === 'POST') {
    const kq = await hoanTacMayLam(env, tc, Number(khop[1]));
    return kq.ok ? json(kq) : loi(kq.ma, kq.loi);
  }
  return null;
}
