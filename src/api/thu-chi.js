// API giao diện: Thu chi (trang #thu-chi). Xem src/thu-chi.js. Giao dịch cá nhân nên chỉ chủ tổ chức mở được.
import { napThuGiaoDichCu } from '../google.js';
import { boGiaoDich, datThuChi, ghiGiaoDich, kiemGiaoDich, nhapSaoKe, suaGiaoDich, thuChiBat, xemThang } from '../thu-chi.js';
import { json, loi, maNgauNhien, ngayVN } from '../tien-ich.js';
import { laChu } from './chung.js';

export async function xuLyThuChi(yeuCau, env, phien, url) {
  const p = url.pathname;
  const m = yeuCau.method;
  const tc = phien.to_chuc.id;
  if (p !== '/api/thu-chi' && !p.startsWith('/api/thu-chi/')) return null;
  if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức xem được thu chi.');

  if (p === '/api/thu-chi' && m === 'GET') {
    const thang = url.searchParams.get('thang') || ngayVN().slice(0, 7);
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(thang)) return loi(400, 'Tháng không đúng.');
    return json({ bat: await thuChiBat(env, tc), ...(await xemThang(env, tc, thang)) });
  }
  if (m === 'GET') return null;
  const than = (await yeuCau.json().catch(() => null)) || {};

  if (p === '/api/thu-chi/bat' && m === 'POST') {
    await datThuChi(env, tc, than.bat === true);
    return json({ bat: than.bat === true });
  }
  if (p === '/api/thu-chi/nap-thu' && m === 'POST') {
    if (!(await thuChiBat(env, tc))) return loi(400, 'Bật đọc thư ngân hàng trước.');
    const kq = await napThuGiaoDichCu(env, tc, { trang: String(than.trang || '').slice(0, 100) || null });
    return kq.loi ? loi(400, kq.loi) : json(kq);
  }
  if (p === '/api/thu-chi/giao-dich' && m === 'POST') {
    const k = kiemGiaoDich(than);
    if (k.loi) return loi(400, k.loi);
    if (!k.gd.noi_dung) return loi(400, 'Thiếu nội dung.');
    return json(await ghiGiaoDich(env, tc, { ...k.gd, nhom_tay: Boolean(k.gd.nhom), nguon: 'tay', ma_goc: maNgauNhien(20) }), 201);
  }
  if (p === '/api/thu-chi/sao-ke' && m === 'POST') {
    const kq = await nhapSaoKe(env, tc, than);
    return kq.loi ? loi(400, kq.loi) : json(kq);
  }
  if (p === '/api/thu-chi/bo' && m === 'POST') {
    const ids = Array.isArray(than.ids) ? than.ids.filter(Number.isInteger).slice(0, 500) : [];
    return ids.length ? json({ so: await boGiaoDich(env, tc, ids) }) : loi(400, 'Chưa chọn giao dịch.');
  }
  let khop;
  if ((khop = p.match(/^\/api\/thu-chi\/giao-dich\/(\d+)$/)) && m === 'PATCH') {
    const kq = await suaGiaoDich(env, tc, Number(khop[1]), than);
    return kq.loi ? loi(kq.ma, kq.loi) : json(kq);
  }
  if ((khop = p.match(/^\/api\/thu-chi\/cho\/(\d+)$/)) && m === 'PATCH') {
    await env.CSDL.prepare('UPDATE thu_ngan_hang_cho SET da_xem = 1 WHERE id = ?1 AND to_chuc_id = ?2').bind(Number(khop[1]), tc).run();
    return json({ ok: true });
  }
  return null;
}
