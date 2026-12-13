// Giao việc cho Claude Code (trạm Claude) từ Telegram: /lam, /tiep, /phien, /dung, /tran; báo lại câu hỏi, lời xin phép và kết quả.
// Chỉ chạy khi chính chủ gõ lệnh trong cuộc trò chuyện riêng với bot. Chữ trong tin Zalo, thư, việc hay ghi nhớ không có đường nào
// tới đây: tệp này chỉ được telegram.js (lệnh người dùng gõ, nút bấm), ban-tin.js (đọc danh sách) và chay.js (báo lại) gọi.

import { coBiMat } from './rao-chan-hoc.js';
import { baoToChucNut } from './telegram.js';
import { congNgay, ngayVN, sangUTC } from './tien-ich.js';
import { goiPhong } from './tram-claude.js';

export const LENH_CLAUDE = new Set(['lam', 'tiep', 'phien', 'dung', 'tran']);
const TOI_DA_TIN = 3900;
const CO_KHOA = 'Nội dung có thể chứa khóa hoặc mật khẩu nên không gửi qua Telegram. Mở trang Claude để xem.';
const CAT_CHI_TIET = 3000; // trạm cắt chi tiết lời xin phép ở mức này (public/tram-claude.mjs)

// Tin do đúng người đã nối bot gõ: trò chuyện riêng, người gửi trùng mã đã nối, không phải tin chuyển tiếp hay gửi qua bot khác.
export function chinhChu(tin) {
  return Boolean(tin?.from?.id && tin.chat?.type === 'private' && String(tin.from.id) === String(tin.chat.id) && !tin.from.is_bot
    && !tin.forward_origin && !tin.forward_date && !tin.forward_from && !tin.forward_from_chat && !tin.via_bot);
}

// Nút bấm: người bấm phải là người đã nối, trong cuộc trò chuyện riêng.
export const chinhChuBam = (cb) => Boolean(cb?.from?.id && cb.message?.chat?.type === 'private' && String(cb.from.id) === String(cb.message.chat.id));

const TEN_TRANG_THAI = { cho_tram: 'chờ trạm bật', cho_ban: 'đang chờ bạn trả lời', dang_chay: 'đang làm', xong: 'xong', loi: 'lỗi', da_dung: 'đã dừng' };
const dongPhien = (p) => `- ${p.tieu_de}: ${TEN_TRANG_THAI[p.trang_thai] || p.trang_thai}${p.loi ? ` (${p.loi.slice(0, 120)})` : ''}`;

export async function lenhClaude(env, tc, lenh, doiSo, maTin) {
  if (lenh === 'lam' || lenh === 'tiep') {
    if (!doiSo) return { chu: lenh === 'lam' ? 'Gõ kèm việc cần làm, ví dụ: /lam rà lỗi chính tả trong tệp README của dự án Sonicplan' : 'Gõ kèm yêu cầu tiếp, ví dụ: /tiep viết ngắn lại' };
    const kq = await goiPhong(env, tc, 'giao', { noi_dung: doiSo, tiep: lenh === 'tiep', ma_tin: maTin });
    if (kq.trung) return null;
    if (kq.loi) return { chu: kq.loi };
    return { chu: `${kq.tram_mo ? 'Đã giao cho Claude' : 'Đã nhận. Trạm Claude đang tắt, việc sẽ tự chạy khi trạm bật'}: ${kq.phien.tieu_de}\nHôm nay đã dùng ${kq.da_dung}/${kq.tran} lượt.`, nut: [[{ text: 'Dừng', callback_data: `c:${kq.phien.id}:0:d` }]] };
  }
  if (lenh === 'dung') {
    const { so = 0, loi } = await goiPhong(env, tc, 'dung', { tat_ca: true });
    return { chu: loi || (so ? `Đã gửi lệnh dừng tới ${so} phiên.` : 'Không có phiên nào đang chạy.') };
  }
  if (lenh === 'tran') {
    const kq = await goiPhong(env, tc, 'dat-tran', { tran: doiSo });
    return { chu: kq.loi || `Trần hiện tại: ${kq.tran} lượt mỗi ngày giao từ Telegram, hôm nay đã dùng ${kq.da_dung}. Đổi bằng /tran <số từ 0 đến 100>, 0 là khóa.` };
  }
  const kq = await goiPhong(env, tc, 'cong-viec', { tu: new Date(Date.now() - 24 * 3600000).toISOString() });
  if (kq.loi) return { chu: kq.loi };
  if (!kq.ds.length) return { chu: 'Trong 24 giờ qua không có phiên Claude nào.' };
  const dangChay = kq.ds.filter((p) => ['dang_chay', 'cho_ban', 'cho_tram'].includes(p.trang_thai)).slice(0, 10);
  return { chu: `Phiên Claude 24 giờ qua${kq.tram_mo ? '' : ' (trạm đang tắt)'}:\n${kq.ds.slice(0, 20).map(dongPhien).join('\n')}`, nut: dangChay.map((p) => [{ text: `Dừng: ${p.tieu_de.slice(0, 40)}`, callback_data: `c:${p.id}:0:d` }]) };
}

// c:<mã phiên>:<số thứ tự sự kiện>:<y cho phép, n không, b bỏ qua câu hỏi, d dừng, hoặc số của lựa chọn>
export function phanTichNutClaude(du) {
  const m = String(du || '').match(/^c:([\w-]{6,24}):(\d{1,6}):([ynbd]|[0-9])$/);
  return m ? { phien: m[1], seq: Number(m[2]), chon: m[3] } : null;
}

export async function bamNutClaude(env, tc, nut) {
  if (nut.chon === 'd') {
    const { so = 0, loi } = await goiPhong(env, tc, 'dung', { phien: nut.phien });
    return { chu: loi || (so ? 'Đã gửi lệnh dừng.' : 'Phiên này không còn chạy.'), xong: !loi };
  }
  const kq = await goiPhong(env, tc, 'tra-loi', nut);
  return { chu: kq.loi || kq.chu, xong: !kq.loi };
}

// Tin Telegram cho một sự kiện của phiên giao từ Telegram.
export function dungTinClaude(tb, goc = null) {
  const sk = tb.su_kien || {};
  const mo = goc ? [{ text: 'Mở trang Claude', url: `${goc}/${tb.duong_dan}` }] : [];
  const nut = (chu, chon) => ({ text: String(chu).slice(0, 60), callback_data: `c:${tb.phien}:${sk.seq}:${chon}` });
  if (sk.loai === 'xin_phep') {
    const chiTiet = String(sk.chi_tiet || '');
    if (coBiMat(`${sk.mo_ta || ''} ${chiTiet}`)) return { chu: `${tb.tieu_de}\n\n${CO_KHOA}`, nut: [[nut('Không', 'n')], mo].filter((x) => x.length) };
    const chu = `${tb.tieu_de}\n\n${sk.mo_ta || sk.ten || ''}\n\n${chiTiet}`;
    // Chỉ cho bấm Cho phép khi thấy trọn nội dung xin phép; bị cắt thì phải mở trang Claude.
    const tron = chiTiet && chiTiet.length < CAT_CHI_TIET && chu.length <= TOI_DA_TIN;
    return { chu: tron ? chu : `${chu.slice(0, 3600)}\n...\nNội dung dài nên chưa hiện hết. Mở trang Claude để xem đủ rồi mới cho phép.`, nut: [[...(tron ? [nut('Cho phép', 'y')] : []), nut('Không', 'n')], mo].filter((x) => x.length) };
  }
  if (sk.loai === 'hoi') {
    const ds = sk.cau_hoi || [];
    const q = ds[0];
    const luaChon = (q?.options || []).slice(0, 10);
    const bam = ds.length === 1 && !q.multiSelect && luaChon.length > 0;
    const than = ds.map((c) => `${c.question}\n${(c.options || []).map((o) => `- ${o.label}${o.description ? `: ${o.description}` : ''}`).join('\n')}`).join('\n\n');
    return { chu: `${tb.tieu_de}\n\n${than}`.slice(0, 3700) + (bam ? '' : '\n\nMở trang Claude để trả lời.'), nut: [...(bam ? luaChon.map((o, i) => [nut(o.label, i)]) : []), [nut('Bỏ qua, để Claude tự quyết', 'b')], mo].filter((x) => x.length) };
  }
  const ra = sk.ket_qua || sk.loi || tb.noi_dung;
  return { chu: `${tb.tieu_de}\n\n${coBiMat(ra) ? CO_KHOA : ra}`.slice(0, TOI_DA_TIN) + (sk.loai === 'xong' ? '\n\nGiao tiếp trong phiên này: /tiep <yêu cầu>' : '').slice(0, 100), nut: [mo].filter((x) => x.length) };
}

// Phiên giao từ Telegram thì báo về Telegram; phiên mở trên web chỉ báo trên web như trước.
export async function baoClaudeTelegram(env, tc, tb) {
  if (tb.nguon !== 'telegram') return false;
  const t = dungTinClaude(tb, env.PUBLIC_ORIGIN || null);
  try {
    return await baoToChucNut(env, tc, t.chu, t.nut);
  } catch (e) {
    // Telegram từ chối địa chỉ web trong nút (máy nội bộ, sai tên miền): gửi lại không kèm nút mở trang, để Claude không chờ vô ích.
    const nut = t.nut.map((d) => d.filter((n) => !n.url)).filter((d) => d.length);
    if (nut.length === t.nut.length) throw e;
    return baoToChucNut(env, tc, t.chu, nut);
  }
}

// Khối "Claude đã làm đêm qua" trong bản tin sáng: các phiên có hoạt động từ 18h hôm trước.
export async function khoiClaudeDem(env, tc, bayGio) {
  if (!env.TRAM && !env.TRAM_NOI_BO) return '';
  const homQua = congNgay(ngayVN(bayGio), -1);
  const kq = await goiPhong(env, tc, 'cong-viec', { tu: sangUTC(homQua, '18:00').toISOString() });
  return kq.ds?.length ? `Claude đã làm đêm qua:\n${kq.ds.slice(0, 10).map(dongPhien).join('\n')}${kq.ds.length > 10 ? `\nvà ${kq.ds.length - 10} phiên nữa ở trang Claude` : ''}` : '';
}
