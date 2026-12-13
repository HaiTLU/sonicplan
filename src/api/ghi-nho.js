// API giao diện: Tổng hợp, hồ sơ và ghi nhớ.
// Mỗi nhóm nhận (yeuCau, env, phien, url) và trả Response, hoặc null nếu địa chỉ không thuộc nhóm này.
import { LOAI_GHI_NHO, TOI_DA_HO_SO, docHoSo, luuHoSo, truyVanFts, ghiLichSu, xoaThatGhiNho, luuLoiPm, chuDayDu, nhayCam, CON_DUNG } from '../ghi-nho.js';
import { json, loi } from '../tien-ich.js';
import { docGoiYLoiDan, quyetGoiYLoiDan } from '../loi-dan-tuan.js';
import { docTongHopCuoi, tongHopChoToChuc } from '../tong-hop.js';
import { laChu } from './chung.js';
import { ghiHanhDong } from '../nhat-ky-hanh-dong.js';
import { trangThaiHoc } from '../hoc-hang-ngay.js';
import { dsGop, quyetGop } from '../gop-ghi-nho.js';
import { dsNguoi, hoSoNguoi } from '../nguoi.js';
import { timChung } from '../tim-chung.js';

// ---- Ghi nhớ ----

async function dsGhiNho(env, tc, url) {
  const loai = url.searchParams.get('loai');
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const moi = url.searchParams.get('moi') === '1';
  const nguon = url.searchParams.get('nguon');
  const ghim = url.searchParams.get('ghim') === '1';
  const lech = Math.max(0, Number(url.searchParams.get('lech')) || 0);
  const dieuKien = ['to_chuc_id = ?1', CON_DUNG];
  const thamSo = [tc];
  if (LOAI_GHI_NHO.includes(loai)) { thamSo.push(loai); dieuKien.push(`loai = ?${thamSo.length}`); }
  if (moi) dieuKien.push('da_duyet = 0 AND nguon = \'ai\'');
  if (nguon === 'ai' || nguon === 'tay') { thamSo.push(nguon); dieuKien.push(`nguon = ?${thamSo.length}`); }
  const nhan = url.searchParams.get('nhan');
  if (nhan === 'loi_pm' || nhan === 'ai_suy_ra') { thamSo.push(nhan); dieuKien.push(`nhan = ?${thamSo.length}`); }
  if (ghim) dieuKien.push('ghim = 1');
  if (q) {
    // Tìm bằng FTS5 (không dấu, nhiều từ); không ra hoặc lỗi thì rơi về LIKE như cũ.
    let idKhop = [];
    const mq = truyVanFts(q);
    if (mq) {
      try {
        const { results } = await env.CSDL.prepare('SELECT rowid AS id FROM ghi_nho_fts WHERE ghi_nho_fts MATCH ?1 LIMIT 500').bind(mq).all();
        idKhop = results.map((r) => Number(r.id));
      } catch (e) {
        console.error('FTS ghi nhớ lỗi, dùng LIKE', e?.message);
      }
    }
    if (idKhop.length) {
      dieuKien.push(`id IN (${idKhop.join(',')})`);
    } else {
      thamSo.push(`%${q.replace(/[%_]/g, '')}%`);
      dieuKien.push(`(tieu_de LIKE ?${thamSo.length} OR noi_dung LIKE ?${thamSo.length} OR ly_do LIKE ?${thamSo.length} OR da_loai LIKE ?${thamSo.length})`);
    }
  }
  const [ds, dem] = await env.CSDL.batch([
    env.CSDL.prepare(`SELECT id, loai, tieu_de, noi_dung, ly_do, da_loai, nhan, nguon, do_tin_cay, do_tin_cay_so, so_lan_thay, ghim, da_duyet, tao_luc, cap_nhat_luc, (WITH RECURSIVE an(id) AS (SELECT x.id FROM ghi_nho x WHERE x.thay_the_boi = ghi_nho.id AND x.to_chuc_id = ?1 UNION SELECT y.id FROM ghi_nho y JOIN an ON y.thay_the_boi = an.id WHERE y.to_chuc_id = ?1) SELECT COUNT(*) FROM an) AS so_an FROM ghi_nho WHERE ${dieuKien.join(' AND ')} ORDER BY ghim DESC, cap_nhat_luc DESC LIMIT 61 OFFSET ${lech}`).bind(...thamSo),
    env.CSDL.prepare(`SELECT COUNT(*) AS tong, SUM(CASE WHEN da_duyet = 0 AND nguon = 'ai' THEN 1 ELSE 0 END) AS moi FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG}`).bind(tc),
  ]);
  const con = ds.results.length > 60;
  return { ghi_nho: ds.results.slice(0, 60), con, tong: dem.results[0].tong || 0, moi: dem.results[0].moi || 0 };
}

async function taoGhiNho(env, tc, du) {
  const loai = String(du.loai || '');
  const tieuDe = String(du.tieu_de || '').trim().slice(0, 120);
  const noiDung = String(du.noi_dung || '').trim().slice(0, 600);
  if (!LOAI_GHI_NHO.includes(loai) || !tieuDe || !noiDung) return loi(400, 'Chọn loại, nhập tiêu đề và nội dung.');
  const phu = (k) => String(du[k] || '').trim().slice(0, 300) || null;
  const g = { loai, tieu_de: tieuDe, noi_dung: noiDung, ly_do: phu('ly_do'), da_loai: phu('da_loai'), nhan: du.nhan };
  if (nhayCam(`${g.tieu_de} ${chuDayDu(g)}`)) return loi(400, 'Không lưu mật khẩu, mã xác nhận, số thẻ hay số giấy tờ vào ghi nhớ.');
  return json({ id: await luuLoiPm(env, tc, g) });
}

// Sửa chữ thì thành mục "tay" (AI không ghi đè nữa); ghim và duyệt giữ nguyên nguồn. Nhãn không đổi: điều AI suy ra mà
// người dùng sửa vài chữ vẫn là điều AI suy ra, muốn thành lời mình thì thêm mục mới.
async function suaGhiNho(env, tc, id, du) {
  const dat = [];
  const thamSo = [id, tc];
  const them = (cot, gt) => { thamSo.push(gt); dat.push(`${cot} = ?${thamSo.length}`); };
  if (typeof du.noi_dung === 'string') {
    const nd = du.noi_dung.trim().slice(0, 600);
    if (!nd) return loi(400, 'Nội dung không được để trống.');
    them('noi_dung', nd);
    dat.push(`nguon = 'tay'`, 'da_duyet = 1');
  }
  if (typeof du.tieu_de === 'string') {
    const td = du.tieu_de.trim().slice(0, 120);
    if (!td) return loi(400, 'Tiêu đề không được để trống.');
    them('tieu_de', td);
    dat.push(`nguon = 'tay'`, 'da_duyet = 1');
  }
  for (const k of ['ly_do', 'da_loai']) {
    if (typeof du[k] !== 'string') continue;
    them(k, du[k].trim().slice(0, 300) || null);
    dat.push(`nguon = 'tay'`, 'da_duyet = 1');
  }
  if (nhayCam([du.tieu_de, du.noi_dung, du.ly_do, du.da_loai].filter((x) => typeof x === 'string').join(' '))) return loi(400, 'Không lưu mật khẩu, mã xác nhận, số thẻ hay số giấy tờ vào ghi nhớ.');
  if (du.ghim === true || du.ghim === false) them('ghim', du.ghim ? 1 : 0);
  if (du.da_duyet === true) dat.push('da_duyet = 1');
  if (!dat.length) return loi(400, 'Không có gì để sửa.');
  them('cap_nhat_luc', new Date().toISOString());
  const truoc = ['noi_dung', 'tieu_de', 'ly_do', 'da_loai'].some((k) => du[k] !== undefined) ? await env.CSDL.prepare('SELECT tieu_de, noi_dung, ly_do, da_loai FROM ghi_nho WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc).first() : null;
  try {
    const kq = await env.CSDL.prepare(`UPDATE ghi_nho SET ${[...new Set(dat)].join(', ')} WHERE id = ?1 AND to_chuc_id = ?2`).bind(...thamSo).run();
    if (!kq.meta.changes) return loi(404, 'Không thấy mục ghi nhớ này.');
    if (truoc) await ghiLichSu(env, tc, id, truoc.tieu_de, chuDayDu(truoc), 'Người dùng sửa');
  } catch (e) {
    if (/UNIQUE/i.test(String(e.message))) return loi(409, 'Đã có mục cùng loại và tiêu đề này.');
    throw e;
  }
  return json({ ok: true });
}

export async function xuLyGhiNho(yeuCau, env, phien, url) {
  const p = url.pathname;
  const m = yeuCau.method;
  const tc = phien.to_chuc.id;
  let khop;
  if (p === '/api/hoc-hang-ngay' && m === 'GET') return json(await trangThaiHoc(env, tc));

  if (p === '/api/tong-hop' && m === 'GET') return json({ cuoi: await docTongHopCuoi(env, tc) });
  if (p === '/api/tong-hop' && m === 'POST') {
    try { return json({ cuoi: await tongHopChoToChuc(env, tc) }); } catch (e) { return loi(502, `Chưa tổng hợp được: ${String(e.message || e).slice(0, 150)}`); }
  }
  if (p === '/api/ho-so' && m === 'GET') return json({ noi_dung: await docHoSo(env, tc), toi_da: TOI_DA_HO_SO });
  if (p === '/api/ho-so' && m === 'PUT') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức sửa được hồ sơ.');
    const e = await luuHoSo(env, tc, (await yeuCau.json().catch(() => ({}))).noi_dung);
    return e ? loi(400, e) : json({ noi_dung: await docHoSo(env, tc), toi_da: TOI_DA_HO_SO });
  }
  if (p === '/api/goi-y-loi-dan' && m === 'GET') return json(await docGoiYLoiDan(env, tc));
  if (p === '/api/goi-y-loi-dan' && m === 'POST') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức duyệt được lời dặn.');
    const b = await yeuCau.json().catch(() => ({}));
    const kq = await quyetGoiYLoiDan(env, tc, Number(b.chi_so), b.quyet, b.noi_dung, { id: phien.nguoi_dung.id, vai_tro: phien.to_chuc.vai_tro });
    if (!kq.loi) await ghiHanhDong(env, tc, { nguon: 'web', loai: b.quyet === 'duyet' ? 'loi_dan_duyet' : 'loi_dan_bo', boiCanh: null });
    return kq.loi ? loi(400, kq.loi) : json(kq);
  }
  if (p === '/api/ghi-nho-gop' && m === 'GET') return json(await dsGop(env, tc));
  const gop = p.match(/^\/api\/ghi-nho-gop\/(\d+)$/);
  if (gop && m === 'POST') {
    const kq = await quyetGop(env, tc, Number(gop[1]), await yeuCau.json().catch(() => ({})));
    return kq.loi ? loi(409, kq.loi) : json(kq);
  }
  if (p === '/api/nguoi' && m === 'GET') return json({ nguoi: await dsNguoi(env, tc) });
  if (p === '/api/nguoi/ho-so' && m === 'GET') {
    const ten = (url.searchParams.get('ten') || '').trim().slice(0, 120);
    return ten ? json(await hoSoNguoi(env, tc, ten)) : loi(400, 'Thiếu tên người.');
  }
  if (p === '/api/tim' && m === 'GET') return json(await timChung(env, tc, url.searchParams.get('q'), { laChu: laChu(phien) }));
  const chatCu = p.match(/^\/api\/chat-telegram\/(\d+)$/);
  if (chatCu && m === 'DELETE') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức xóa được.');
    const kq = await env.CSDL.prepare('DELETE FROM chat_telegram WHERE id = ?1 AND to_chuc_id = ?2').bind(Number(chatCu[1]), tc).run();
    return kq.meta.changes ? json({ ok: true }) : loi(404, 'Không thấy đoạn hỏi đáp này.');
  }
  if (p === '/api/ghi-nho' && m === 'GET') return json(await dsGhiNho(env, tc, url));
  if (p === '/api/ghi-nho' && m === 'POST') return taoGhiNho(env, tc, await yeuCau.json().catch(() => ({})));
  if (p === '/api/ghi-nho' && m === 'DELETE') {
    if (!laChu(phien)) return loi(403, 'Chỉ chủ tổ chức xóa toàn bộ được.');
    const [kq] = await env.CSDL.batch([
      env.CSDL.prepare('DELETE FROM ghi_nho WHERE to_chuc_id = ?1').bind(tc),
      env.CSDL.prepare('DELETE FROM bo_nho_lich_su WHERE to_chuc_id = ?1').bind(tc),
      env.CSDL.prepare('DELETE FROM ghi_nho_gop WHERE to_chuc_id = ?1').bind(tc),
    ]);
    return json({ da_xoa: kq.meta.changes || 0 });
  }
  if ((khop = p.match(/^\/api\/ghi-nho\/(\d+)$/)) && m === 'PATCH') return suaGhiNho(env, tc, Number(khop[1]), await yeuCau.json().catch(() => ({})));
  if ((khop = p.match(/^\/api\/ghi-nho\/(\d+)$/)) && m === 'DELETE') {
    await xoaThatGhiNho(env, tc, Number(khop[1]));
    return json({ ok: true });
  }

  return null;
}
