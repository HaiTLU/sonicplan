// Báo qua Telegram. Một bot dùng chung cho cả hệ thống: người quản trị dán mã bot (lấy từ @BotFather)
// một lần ở trang Kết nối, mã được mã hóa rồi lưu trong D1. Mỗi tổ chức nối bằng cách bấm đường dẫn
// t.me/<bot>?start=<mã nối> rồi bấm Start.

import { laCauHoi, traLoiHoiDap } from './hoi-dap.js';
import { ghiHanhDong } from './nhat-ky-hanh-dong.js';
import { chatTuDo, traLoiTuBoNho, tramCodex } from './ai.js';
import { ghiSuKien } from './du-an.js';
import { goiNgoai } from './goi-ngoai.js';
import { tongHopChoToChuc } from './tong-hop.js';
import { LENH_CLAUDE, bamNutClaude, chinhChu, chinhChuBam, lenhClaude, phanTichNutClaude } from './giao-claude.js';
import { luuChatTelegram } from './tim-chung.js';
import { COT_NHO, CON_DUNG, luuLoiPm, chonGhiNho, docHoSo, nguCanhNgay, nhayCam } from './ghi-nho.js';
import { apDungTraLoi, boCauHoi, danhDauDaGui, docCauHoiMoi, dungTinHoi, nutHoi, phanTichNutHoi, timCauHoiTheoTin } from './hoi-y-kien.js';
import { docCaiDat, ghiCaiDat, ghiTinHieu } from './hop-tin.js';
import { giaiMaEnv, maHoa } from './ma-hoa.js';
import { henHoiLai, phanTichNutGiao } from './viec-giao.js';
import { boQuaDangCho, phanTichNutCho } from './dang-cho.js';
import { boDeXuat, duyetDeXuat, hoanTacMayLam, phanTichNutDeXuat } from './de-xuat-tro-ly.js';
import { docTichHop } from './tich-hop.js';
import { bam, cat, congNgay, maNgauNhien, ngayCoThat, ngayVN, sangUTC } from './tien-ich.js';
import { catChoAi, cauCat, docViecMo, dongCoNhan, lucDaQua } from './viec-qua-gio.js';
import { dauTuanSau, ngayItViec, ngayNgan } from './viec-tre.js';
import { xuLyVanBanTrucTiep } from './viec.js';

// Thiết lập chung của hệ thống nằm ở cai_dat với to_chuc_id rỗng.
const HE_THONG = '';
let botDaLuu = { luc: 0, bot: null };

// Bot đang dùng: { token, ten } hoặc null nếu chưa cài.
export async function layBot(env) {
  if (Date.now() - botDaLuu.luc < 60000) return botDaLuu.bot;
  let bot = null;
  const banMa = await docCaiDat(env, HE_THONG, 'telegram_bot');
  if (banMa && env.KHOA_MA_HOA) {
    try {
      bot = await giaiMaEnv(banMa, env);
    } catch (e) {
      console.error('Không đọc được mã bot Telegram', e);
    }
  }
  botDaLuu = { luc: Date.now(), bot };
  return bot;
}

// Chuỗi bí mật Telegram gửi kèm mỗi lần gọi vào, suy ra từ mã bot nên không phải cất thêm khóa nào.
export async function biMatWebhook(token) {
  return (await bam(`sonicplan-webhook:${token}`)).slice(0, 64);
}

async function goiTelegram(token, phuongThuc, duLieu, tuyChon = {}) {
  const ph = await goiNgoai(`https://api.telegram.org/bot${token}/${phuongThuc}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(duLieu),
  }, tuyChon);
  const kq = await ph.json().catch(() => ({}));
  if (!kq.ok) throw Object.assign(new Error(`Telegram từ chối: ${kq.description || ph.status}`), { trangThai: ph.status });
  return kq.result;
}

export async function goiBot(env, phuongThuc, duLieu, tuyChon = {}) {
  const bot = await layBot(env);
  if (!bot) throw new Error('Chưa cài bot Telegram');
  return goiTelegram(bot.token, phuongThuc, duLieu, tuyChon);
}

// Người quản trị dán mã bot: kiểm mã với Telegram, lưu (đã mã hóa), đăng ký địa chỉ nhận tin. Trả tên bot.
export async function caiBot(env, token, goc) {
  const ma = String(token || '').trim();
  if (!/^\d{5,15}:[\w-]{30,}$/.test(ma)) throw new Error('Mã bot không đúng dạng. Chép nguyên dòng mã @BotFather gửi.');
  if (!env.KHOA_MA_HOA) throw new Error('Hệ thống chưa có khóa mã hóa, liên hệ người quản trị.');
  const toi = await goiTelegram(ma, 'getMe', {});
  await goiTelegram(ma, 'setWebhook', { url: `${goc}/nhan/telegram`, secret_token: await biMatWebhook(ma), allowed_updates: ['message', 'callback_query'] });
  await ghiCaiDat(env, HE_THONG, 'telegram_bot', await maHoa({ token: ma, ten: toi.username }, env.KHOA_MA_HOA));
  botDaLuu = { luc: 0, bot: null };
  return toi.username;
}

// Gửi tin cho tổ chức; chưa nối Telegram thì bỏ qua và trả false.
export async function baoToChuc(env, toChucId, noiDung) {
  if (!(await layBot(env))) return false;
  const chat = await docCaiDat(env, toChucId, 'telegram_chat_id');
  if (!chat) return false;
  for (let i = 0; i < noiDung.length; i += 3900) {
    await goiBot(env, 'sendMessage', { chat_id: chat, text: noiDung.slice(i, i + 3900), disable_web_page_preview: true });
  }
  await ghiTinHieu(env, toChucId, 'telegram', 'Gửi tin');
  return true;
}

// Gửi một tin kèm hàng nút bấm trả lời nhanh. nut: [[{ text, callback_data }]].
export async function baoToChucNut(env, toChucId, noiDung, nut, tuyChon = {}) {
  if (!(await layBot(env))) return false;
  const chat = await docCaiDat(env, toChucId, 'telegram_chat_id');
  if (!chat) return false;
  await goiBot(env, 'sendMessage', { chat_id: chat, text: noiDung.slice(0, 3900), reply_markup: { inline_keyboard: nut } }, tuyChon);
  // Tin đã tới Telegram: lỗi ghi tín hiệu không được biến thành "gửi hỏng", kẻo nơi gọi gửi lại lần nữa.
  await ghiTinHieu(env, toChucId, 'telegram', 'Gửi tin').catch((e) => console.error('Ghi tín hiệu Telegram lỗi', e));
  return true;
}

// Nút trả lời nhanh dưới lời nhắc việc. Dữ liệu nút dạng "v:<id>:<hành động>", tối đa 64 byte theo giới hạn của Telegram.
export function nutNhacViec(viecId) {
  return [[
    { text: 'Xong', callback_data: `v:${viecId}:xong` },
    { text: 'Dời mai', callback_data: `v:${viecId}:mai` },
    { text: 'Dời tuần sau', callback_data: `v:${viecId}:tuan` },
    { text: 'Bỏ', callback_data: `v:${viecId}:bo` },
  ]];
}

// Hàng nút dưới một việc mới chưa có ngày. Tin nêu nhiều việc nên nút đầu mang số của dòng.
export const nutChonNgay = (viecId, so) => [[`${so}. Mai`, 'nmai'], ['Tuần sau', 'ntuan'], ['Để sau', 'sau'], ['Bỏ', 'bo']]
  .map(([text, hanhDong]) => ({ text, callback_data: `v:${viecId}:${hanhDong}` }));

export function phanTichNut(du) {
  const m = String(du || '').match(/^v:(\d+):(?:(xong|mai|tuan|bo|nmai|ntuan|sau)|han:(\d{4}-\d{2}-\d{2}))$/);
  if (!m || (m[3] && !ngayCoThat(m[3]))) return null;
  return { viec_id: Number(m[1]), ...(m[3] ? { hanh_dong: 'han', ngay: m[3] } : { hanh_dong: m[2] }) };
}

const KET_QUA_NUT = {
  nut_xong: () => 'Đã đánh dấu xong.', nut_bo: () => 'Đã bỏ việc này.', nut_dat_han: (ngay) => `Đã đặt hạn ${ngayNgan(ngay)}.`,
  nut_giu_han: (han) => `Việc này đang có hạn ${ngayNgan(han)} nên giữ nguyên.`, nut_de_sau: () => 'Đã cất vào Để sau.',
  nut_doi_mai: (ngay) => `Đã dời sang ${ngayNgan(ngay)}.`, nut_doi_tuan: (ngay) => `Đã dời sang ${ngayNgan(ngay)}.`,
};

// Áp một lựa chọn nút lên việc của tổ chức. Trả câu ghi lại dưới tin nhắn, hoặc null nếu không tìm thấy việc.
export async function apDungNutViec(env, tc, { viec_id: id, hanh_dong: nut, ngay: ngayNut = null }, bayGio = new Date().toISOString()) {
  const v = await env.CSDL.prepare(`SELECT id, tieu_de, han_ngay, gio_hen, buoi, trang_thai, de_sau_luc, trang_thai = 'xong' AND ${dongCoNhan('viec')} AS dong_ho FROM viec WHERE id = ?1 AND to_chuc_id = ?2`).bind(id, tc).first();
  if (!v) return null;
  const homNay = ngayVN(bayGio);
  // Nút Mai, Tuần sau của việc mới: tính ngày lúc bấm, rồi đi chung đường với nút đặt hạn.
  const ngayMoi = { nmai: congNgay(homNay, 1), ntuan: dauTuanSau(homNay) }[nut];
  const [hanhDong, ngay] = ngayMoi ? ['han', ngayMoi] : [nut, ngayNut];
  // Việc đã gộp vào một việc còn mở thì mọi nút chỉ sang việc đang giữ: mở lại là có hai việc trùng, còn bấm Xong, Bỏ ở đây thì việc kia vẫn mở.
  const giu = v.trang_thai === 'huy' && await env.CSDL.prepare(
    `SELECT k.id, k.tieu_de FROM viec_su_kien e JOIN viec k ON k.to_chuc_id = e.to_chuc_id AND k.trang_thai = 'mo' AND e.ly_do LIKE '%Trùng%#' || k.id
     WHERE e.to_chuc_id = ?2 AND e.viec_id = ?1 AND e.id = (SELECT MAX(id) FROM viec_su_kien WHERE to_chuc_id = ?2 AND viec_id = ?1 AND loai = 'huy')`,
  ).bind(id, tc).first();
  if (giu) return `Việc này đã gộp vào việc #${giu.id} "${cat(giu.tieu_de, 100)}". Bạn ${{ xong: 'đánh dấu xong', bo: 'bỏ', sau: 'cất', nmai: 'đặt ngày', ntuan: 'đặt ngày' }[nut] || 'dời'} ở việc đó.`;
  const suKien = (loai) => ghiSuKien(env, tc, id, loai, v.tieu_de, null, null, bayGio).catch(() => {});
  if (hanhDong === 'xong' || hanhDong === 'bo') {
    const thanh = hanhDong === 'xong' ? 'xong' : 'huy';
    await env.CSDL.prepare(`UPDATE viec SET trang_thai = ?3, xong_luc = ?4, cap_nhat_luc = ?5 WHERE id = ?1 AND to_chuc_id = ?2`)
      .bind(id, tc, thanh, thanh === 'xong' ? bayGio : null, bayGio).run();
    // Ghi như trên web. Thiếu dòng này thì cuộc hẹn máy từng đóng, người dùng mở lại rồi bấm Xong vẫn bị coi là do máy đóng (MAY_DONG_HEN).
    // Việc phiên Claude hay lần dọn dữ liệu đã đóng (dong_ho) cũng ghi: từ đây là chính người dùng xác nhận đã xong, lời nhắc lại không sinh việc mới.
    if (v.trang_thai !== thanh || v.dong_ho) await suKien(thanh);
    if (v.trang_thai === 'mo') await ghiHanhDong(env, tc, { nguon: 'telegram', loai: hanhDong === 'xong' ? 'nut_xong' : 'nut_bo', viecId: id, truoc: 'mo', sau: thanh, luc: bayGio });
    return KET_QUA_NUT[hanhDong === 'xong' ? 'nut_xong' : 'nut_bo']();
  }
  const goc = v.han_ngay && v.han_ngay > homNay ? v.han_ngay : homNay;
  const daDong = Boolean(v.trang_thai) && v.trang_thai !== 'mo';
  if (hanhDong === 'sau' && daDong) return 'Việc này đã đóng nên giữ nguyên.';
  if (hanhDong === 'sau' && v.de_sau_luc) return KET_QUA_NUT.nut_de_sau();
  // Tin cũ: từ lúc gửi tin người dùng đã tự đặt một hạn khác, còn ở phía trước. Hạn đó mới hơn ngày trên nút nên giữ, chỉ đưa việc ra khỏi Để sau.
  if (['han', 'sau'].includes(hanhDong) && !daDong && v.han_ngay >= homNay && !lucDaQua(v, bayGio) && v.han_ngay !== ngay) {
    await env.CSDL.prepare('UPDATE viec SET de_sau_luc = NULL, cap_nhat_luc = ?3 WHERE id = ?1 AND to_chuc_id = ?2').bind(id, tc, bayGio).run();
    await ghiHanhDong(env, tc, { nguon: 'telegram', loai: 'nut_giu_han', viecId: id, truoc: v.han_ngay, sau: v.han_ngay, luc: bayGio });
    return KET_QUA_NUT.nut_giu_han(v.han_ngay);
  }
  if (hanhDong === 'sau') {
    await env.CSDL.batch(cauCat(env, tc, id, bayGio));
    await ghiHanhDong(env, tc, { nguon: 'telegram', loai: 'nut_de_sau', viecId: id, luc: bayGio });
    return KET_QUA_NUT.nut_de_sau();
  }
  // Bấm trên tin cũ thì ngày đề nghị có thể đã qua: tính lại, không đặt một hạn trễ sẵn.
  const ngayQua = hanhDong === 'han' && ngay < homNay;
  const moi = { mai: congNgay(goc, 1), tuan: congNgay(goc, 7), han: ngayQua ? await ngayItViec(env, tc, homNay) : ngay }[hanhDong];
  if (!moi) return null;
  // Đặt ngày trên tin cũ của việc đã đóng là muốn làm tiếp: mở lại trước, nếu không việc đóng chỉ đổi ngày mà không ai thấy.
  if (daDong) {
    await env.CSDL.prepare("UPDATE viec SET trang_thai = 'mo', xong_luc = NULL, cap_nhat_luc = ?3 WHERE id = ?1 AND to_chuc_id = ?2").bind(id, tc, bayGio).run();
    await suKien('mo_lai');
    await ghiHanhDong(env, tc, { nguon: 'telegram', loai: 'nut_mo_lai', viecId: id, truoc: v.trang_thai, sau: 'mo', luc: bayGio });
  }
  await doiHanViec(env, tc, { ...v, trang_thai: 'mo' }, moi, bayGio, { nguon: 'telegram', loai: { mai: 'nut_doi_mai', tuan: 'nut_doi_tuan', han: 'nut_dat_han' }[hanhDong] });
  if (ngayQua) return `${daDong ? 'Đã mở lại. ' : ''}Ngày ${ngayNgan(ngay)} đã qua nên đặt hạn ${ngayNgan(moi)}.`;
  return `${daDong ? 'Đã mở lại và' : 'Đã'} ${hanhDong === 'han' ? 'đặt hạn' : 'dời sang'} ${ngayNgan(moi)}.`;
}

// Đặt hạn mới cho một việc (nút dời hạn, đề xuất của trợ lý). v: { id, han_ngay, trang_thai } đã đọc theo to_chuc_id.
export async function doiHanViec(env, tc, v, moi, bayGio, { nguon, loai }) {
  // can_dong_bo = 1: Google Tasks và Lịch dời theo. so_lan_doi = 0: hạn này do người dùng chọn, không còn là hạn máy tự dời.
  // de_sau_luc = NULL: chọn hạn là đưa việc về danh sách hằng ngày, kể cả khi giữ nguyên hạn cũ (trigger chỉ chạy khi hạn đổi).
  await env.CSDL.prepare(`UPDATE viec SET han_ngay = ?3, de_sau_luc = NULL, so_lan_doi = 0, cap_nhat_luc = ?4, can_dong_bo = 1 WHERE id = ?1 AND to_chuc_id = ?2`).bind(v.id, tc, moi, bayGio).run();
  // Hạn đổi thì lời nhắc cũ hết nghĩa: xóa dấu đã nhắc để nhắc lại theo hạn mới.
  await env.CSDL.prepare('DELETE FROM nhac_da_gui WHERE viec_id = ?1').bind(v.id).run();
  // Để lại trong lịch sử việc: chọn hạn sau giờ hẹn cùng ngày thì henDaQua biết là còn việc phải làm. Không dùng loại sua_han, loại đó nghĩa là AI đọc sai hạn.
  if (v.han_ngay !== moi) await ghiSuKien(env, tc, v.id, 'doi_han', `${v.han_ngay || 'trống'} -> ${moi}`, null, null, bayGio).catch(() => {});
  if (v.trang_thai === 'mo') await ghiHanhDong(env, tc, { nguon, loai, viecId: v.id, truoc: v.han_ngay, sau: moi, luc: bayGio });
}

// Gửi các ô hỏi ý kiến đang chờ của tổ chức (AI chưa chắc, xem src/hoi-y-kien.js). Chưa nối Telegram thì bỏ, không để dồn lại.
export async function guiCauHoiMoi(env, tc) {
  const ds = await docCauHoiMoi(env, tc);
  if (!ds.length) return 0;
  const chat = (await layBot(env)) && (await docCaiDat(env, tc, 'telegram_chat_id'));
  if (!chat) { await boCauHoi(env, tc, ds.map((r) => r.id)); return 0; }
  let so = 0;
  for (const r of ds) {
    try {
      const tin = await goiBot(env, 'sendMessage', { chat_id: chat, text: dungTinHoi(r).slice(0, 3900), reply_markup: { inline_keyboard: nutHoi(r) } });
      await danhDauDaGui(env, r.id, tin.message_id);
      so++;
    } catch (e) {
      console.error('Gửi ô hỏi ý kiến lỗi', e);
      await boCauHoi(env, tc, [r.id]);
    }
  }
  if (so) await ghiTinHieu(env, tc, 'telegram', `Gửi ${so} ô hỏi ý kiến`);
  return so;
}

// Đăng ký lại địa chỉ nhận tin của Telegram để nhận cả lượt bấm nút (callback_query). Giữ nguyên địa chỉ đang dùng.
export async function bamNutDuocChua(env) {
  const bot = await layBot(env);
  if (!bot) return false;
  if ((await docCaiDat(env, HE_THONG, 'telegram_webhook_nut')) === bot.token.slice(-6)) return false;
  const info = await goiTelegram(bot.token, 'getWebhookInfo', {});
  if (!info.url) return false;
  await goiTelegram(bot.token, 'setWebhook', { url: info.url, secret_token: await biMatWebhook(bot.token), allowed_updates: ['message', 'callback_query'] });
  await ghiCaiDat(env, HE_THONG, 'telegram_webhook_nut', bot.token.slice(-6));
  return true;
}

export async function maNoiTelegram(env, toChucId) {
  let ma = await docCaiDat(env, toChucId, 'telegram_ma_noi');
  if (!ma) {
    ma = maNgauNhien(24);
    await ghiCaiDat(env, toChucId, 'telegram_ma_noi', ma);
  }
  return ma;
}

// Telegram gọi vào đây mỗi khi có người nhắn bot. Trả về lệnh cần làm cho phần gọi (để kiểm thử được).
export function phanTichLenh(van) {
  const s = String(van || '').trim();
  const m = s.match(/^\/(\w+)(?:@\w+)?\s*(.*)$/s);
  if (!m) return { lenh: null, doi_so: s };
  return { lenh: m[1].toLowerCase(), doi_so: m[2].trim() };
}

// "/tomtat 3h", "/tomtat 30p", "/tomtat" (mặc định 2 giờ). Trả số phút.
export function soPhutTomTat(doiSo) {
  const m = String(doiSo || '').match(/(\d+)\s*(h|g|giờ|gio|p|phút|phut|m)?/i);
  if (!m) return 120;
  const so = Number(m[1]);
  const donVi = (m[2] || 'h').toLowerCase();
  const phut = /^(p|phút|phut|m)$/.test(donVi) ? so : so * 60;
  return Math.min(Math.max(phut, 5), 48 * 60);
}

// Một dòng việc cho tin Telegram: "- 09:00 12/10 Họp với chị Lan".
const dongLuc = (v) => [v.gio_hen, v.han_ngay ? `${v.han_ngay.slice(8, 10)}/${v.han_ngay.slice(5, 7)}` : ''].filter(Boolean).join(' ');
export function dongViecTelegram(v) {
  const han = dongLuc(v);
  return `- ${han ? `${han} ` : ''}${v.tieu_de}`;
}

// Báo kết quả một câu nhắn cho bot: việc mới, việc có sẵn vừa đổi ngày giờ, việc giữ nguyên.
export function cauBaoViec(viec) {
  const dong = (v) => `${dongViecTelegram({ ...v, tieu_de: v.viec_cu || v.tieu_de })}${v.nghi_trung ? ` (có thể trùng việc "${v.nghi_trung.tieu_de}")` : ''}`;
  const moi = viec.filter((v) => !v.trung);
  const doi = viec.filter((v) => v.trung && v.doi_han);
  return [
    moi.length ? `Đã thêm ${moi.length} việc:\n${moi.map(dong).join('\n')}` : '',
    doi.length ? `Đã đổi ngày giờ của việc có sẵn:\n${doi.map(dong).join('\n')}` : '',
    ...viec.filter((v) => v.trung && !v.doi_han).map((v) => `Việc "${v.viec_cu || v.tieu_de}" ${v.trung_xong ? 'vừa xong' : `đã có sẵn${dongLuc(v) ? ` (đang ghi ${dongLuc(v)})` : ''}`} nên không thêm lại.`),
  ].filter(Boolean).join('\n');
}

// /nho <nội dung>: tiêu đề là vài chữ đầu, nội dung là cả câu. Mục do tay nhập nên AI không ghi đè.
export function ghiNhoTuLenh(doiSo) {
  const nd = String(doiSo || '').trim().slice(0, 600);
  if (!nd) return { loi: 'Gõ kèm điều cần nhớ, ví dụ: /nho Chị Lan là trưởng phòng đào tạo.' };
  if (nhayCam(nd)) return { loi: 'Em không lưu mật khẩu, mã xác nhận, số thẻ hay số giấy tờ.' };
  return { tieu_de: nd.split(/\s+/).slice(0, 8).join(' ').slice(0, 80), noi_dung: nd };
}

// Việc đang mở cho AI trả lời, mỗi việc một dòng. Danh sách bị cắt thì nói rõ còn bao nhiêu việc, để AI không đếm thiếu.
async function viecChoAi(env, tc, toiDa) {
  const bayGio = new Date().toISOString();
  const tatCa = await docViecMo(env, tc, bayGio);
  const viec = catChoAi(tatCa, ngayVN(bayGio), toiDa);
  return [...viec.map((v) => `${v.tieu_de}${v.han_ngay ? ` (hạn ${v.han_ngay})` : ''}`), ...(tatCa.length > viec.length ? [`(còn ${tatCa.length - viec.length} việc đang mở khác không ghi ở đây)`] : [])];
}

// Hỏi đáp trên Telegram được lưu để tìm lại ở ô tìm chung; câu không trả lời được thì không lưu.
async function lenhChat(env, tc, cauHoi, tuyChon = {}) {
  if (!cauHoi) return 'Gõ kèm câu hỏi hoặc yêu cầu, ví dụ: /chat giải thích từ ROI là gì?';
  const gn = await env.CSDL.prepare(`SELECT ${COT_NHO} FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY ghim DESC, cap_nhat_luc DESC LIMIT 200`).bind(tc).all();
  const ghiNho = chonGhiNho(gn.results, cauHoi);
  const viecDs = (await viecChoAi(env, tc, 30)).map((v) => `- ${v}`);
  const tra = (await chatTuDo(env, cauHoi, ghiNho, viecDs, [], { ...tuyChon, nhatKy: await nguCanhNgay(env, tc, ngayVN(), 700) }));
  await luuChatTelegram(env, tc, cauHoi, tra);
  return tra || 'Em chưa trả lời được câu này.';
}

export async function lenhViec(env, tc) {
  const viec = (await docViecMo(env, tc, new Date().toISOString())).slice(0, 12);
  if (!viec.length) return 'Không có việc nào đang mở.';
  return `Việc đang mở:\n${viec.map(dongViecTelegram).join('\n')}`;
}

async function lenhHoi(env, tc, cauHoi) {
  if (!cauHoi) return 'Gõ kèm câu hỏi, ví dụ: /hoi chị Lan phụ trách gì?';
  const gn = await env.CSDL.prepare(`SELECT ${COT_NHO} FROM ghi_nho WHERE to_chuc_id = ?1 AND ${CON_DUNG} ORDER BY ghim DESC, cap_nhat_luc DESC LIMIT 300`).bind(tc).all();
  const ghiNho = chonGhiNho(gn.results, cauHoi);
  const tra = (await traLoiTuBoNho(env, cauHoi, ghiNho, await viecChoAi(env, tc, 40), { ngoai: await docTichHop(env, tc, 'ai'), tram: tramCodex(tc), hoSo: await docHoSo(env, tc), nhatKy: await nguCanhNgay(env, tc, ngayVN(), 700) }));
  await luuChatTelegram(env, tc, cauHoi, tra);
  return tra || 'Em chưa nhớ điều này.';
}

// Nhắn thường: AI đọc như một tin, thấy việc thì tạo việc; không thấy việc thì chat tự do.
async function nhanTinThuong(env, tc, van, tenNguoi, chat, tuyChon = {}) {
  const kq = await xuLyVanBanTrucTiep(env, tc, { nguon: 'telegram', nguoi_gui: tenNguoi || 'Tôi', noi_dung: van });
  if (kq.tat) return 'Khâu đọc tin và tách việc đang tắt ở trang Luồng nên em chưa tạo việc được.';
  if (!kq.viec.length) {
    // Không có việc. Câu hỏi trong chat riêng: trả lời từ việc, tin, thư, ghi nhớ kèm nguồn.
    // Khâu tách việc luôn chạy trước, nên câu giao việc có từ hỏi không bị mất việc.
    if (tuyChon.rieng && laCauHoi(van)) {
      const tra = await traLoiHoiDap(env, tc, van, tuyChon).catch((e) => { console.error('Hỏi đáp lỗi', e); return null; });
      if (tra) { await luuChatTelegram(env, tc, van, tra); return tra; }
    }
    // Còn lại → chat tự do, dùng ghi nhớ và việc đang mở làm ngữ cảnh.
    return lenhChat(env, tc, van, tuyChon);
  }
  const phanHoi = cauBaoViec(kq.viec);
  if (!kq.co_cau_hoi) return phanHoi;
  // AI chưa chắc: báo kết quả trước, rồi mới tới các ô hỏi, để tin hiện đúng thứ tự.
  await goiBot(env, 'sendMessage', { chat_id: chat, text: phanHoi });
  await guiCauHoiMoi(env, tc);
  return '';
}

async function luotBamNut(env, ctx, cb) {
  const chat = String(cb.message?.chat?.id || '');
  const nutH = phanTichNutHoi(cb.data);
  const choId = phanTichNutCho(cb.data);
  const nutG = phanTichNutGiao(cb.data);
  const nutC = phanTichNutClaude(cb.data);
  const nutDx = phanTichNutDeXuat(cb.data);
  const nut = nutH ? null : phanTichNut(cb.data);
  const toChuc = chat && (await env.CSDL.prepare(`SELECT to_chuc_id FROM cai_dat WHERE khoa = 'telegram_chat_id' AND gia_tri = ?1`).bind(chat).first());
  const bot = await layBot(env);
  const tra = (van) => ctx.waitUntil(goiTelegram(bot.token, 'answerCallbackQuery', { callback_query_id: cb.id, text: van }).catch(() => {}));
  // Tin gửi đã lâu thì Telegram không gửi kèm chữ và nút. Sửa lúc đó là thay cả tin bằng mỗi dòng kết quả, nên để nguyên, chỉ trả lời nhanh.
  const suaTin = (text, hang) => cb.message.text && ctx.waitUntil(goiTelegram(bot.token, 'editMessageText', { chat_id: chat, message_id: cb.message.message_id, text: text.slice(-4000), ...(hang && { reply_markup: { inline_keyboard: hang } }) }).catch(() => {}));
  const themDong = (dong) => [cb.message.text, dong].filter(Boolean).join('\n');
  const nutCon = (giu) => (cb.message.reply_markup?.inline_keyboard || []).map((h) => h.filter(giu)).filter((h) => h.length);
  if ((nutC || nutDx) && !chinhChuBam(cb)) { tra('Chỉ người đã nối bot mới bấm được nút này.'); return new Response('ok'); }
  if (!(nut || nutH || choId || nutG || nutC || nutDx) || !toChuc) { tra('Nút này không còn dùng được.'); return new Response('ok'); }
  if (nutDx?.chon === 'ht') {
    const kq = await hoanTacMayLam(env, toChuc.to_chuc_id, nutDx.id, { qua: 'telegram' });
    const chu = (kq.chu || kq.loi).slice(0, 200);
    tra(chu);
    if (kq.ma !== 422) suaTin(...await tinSauNut(env, toChuc.to_chuc_id, cb, chu)); // 422 là lỗi tạm thời: giữ nút để bấm lại
    return new Response('ok');
  }
  if (nutDx) {
    const kq = nutDx.chon === 'ok'
      ? await duyetDeXuat(env, toChuc.to_chuc_id, nutDx.id, { qua: 'telegram' })
      : await boDeXuat(env, toChuc.to_chuc_id, nutDx.id, { qua: 'telegram' });
    const chu = kq.chu || kq.loi;
    tra(chu);
    // Xong hoặc đã xử lý ở nơi khác thì gỡ hai nút Duyệt, Bỏ để khỏi bấm lần hai; giữ nút mở web.
    if (kq.ok || kq.ma === 409 || kq.ma === 404) suaTin(themDong(chu), nutCon((n) => !String(n.callback_data || '').startsWith('dx:')));
    return new Response('ok');
  }
  if (nutC) {
    const kq = await bamNutClaude(env, toChuc.to_chuc_id, nutC);
    tra(kq.chu);
    if (kq.xong) suaTin(themDong(kq.chu));
    return new Response('ok');
  }
  if (choId) {
    const ketQua = await boQuaDangCho(env, toChuc.to_chuc_id, choId);
    tra(ketQua || 'Không tìm thấy mục này nữa.');
    suaTin(themDong(ketQua), nutCon((n) => n.callback_data !== cb.data)); // chỉ gỡ nút vừa bấm, các nút khác còn dùng được
    return new Response('ok');
  }
  if (nutH) {
    let ketQua;
    if (nutH.chon === 'bo') {
      await boCauHoi(env, toChuc.to_chuc_id, [nutH.cau_hoi_id]);
      const hoi = await env.CSDL.prepare('SELECT viec_id FROM cau_hoi_ai WHERE id = ?1 AND to_chuc_id = ?2').bind(nutH.cau_hoi_id, toChuc.to_chuc_id).first();
      await ghiHanhDong(env, toChuc.to_chuc_id, { nguon: 'telegram', loai: 'hoi_bo_qua', viecId: hoi?.viec_id || null, truoc: `cau_hoi:${nutH.cau_hoi_id}`, boiCanh: null });
      ketQua = { thongbao: 'Đã bỏ qua.' };
    } else ketQua = await apDungTraLoi(env, toChuc.to_chuc_id, nutH.cau_hoi_id, { chi_so: nutH.chon });
    tra(ketQua?.thongbao || ketQua?.loi || 'Câu hỏi này đã được trả lời rồi.');
    if (ketQua?.thongbao) suaTin(themDong(ketQua.thongbao));
    return new Response('ok');
  }
  const ketQua = nutG ? await henHoiLai(env, toChuc.to_chuc_id, nutG) : await apDungNutViec(env, toChuc.to_chuc_id, nut);
  tra(ketQua || 'Không tìm thấy việc này nữa.');
  if (ketQua) suaTin(...await tinSauNut(env, toChuc.to_chuc_id, cb, ketQua));
  return new Response('ok');
}

// Khóa của một nút: "v<mã>" cho việc (nút v:, g:), "m<mã>" cho việc máy đã làm (nút Hoàn tác). Một dòng của tin có thể có cả hai.
const khoaNut = (duLieu) => { const m = /^(?:[vg]:(\d+):|dx:(\d+):ht$)/.exec(duLieu || ''); return m && (m[1] ? `v${m[1]}` : `m${m[2]}`); };

// Ghi kết quả vào tin kèm số của dòng và gỡ mọi nút cùng khóa để khỏi bấm lần hai; nút của các dòng còn lại giữ nguyên. Bấm nhanh nhiều nút thì lượt sau tới
// khi tin chưa kịp sửa, nên các nút đã bấm từ lúc gửi tin lấy ở nhật ký, không lấy ở chữ của tin. Trả [chữ, các hàng nút còn lại].
async function tinSauNut(env, tc, cb, ketQua) {
  const hang = cb.message.reply_markup?.inline_keyboard || [];
  const so = new Map(); // khóa -> số ghi trên nút; cả tin chỉ có một việc thì không có số
  for (const n of hang.flat()) {
    const khoa = khoaNut(n.callback_data);
    if (khoa) so.set(khoa, so.get(khoa) || Number(/^(\d+)\. |^(?:Hoàn tác|Của tôi) (\d+)$/.exec(n.text)?.slice(1).find(Boolean)) || null);
  }
  const xong = new Map([[khoaNut(cb.data), ketQua]]);
  const ma = (loai) => JSON.stringify([...so].filter(([k, s]) => s && k[0] === loai && !xong.has(k)).map(([k]) => Number(k.slice(1))));
  const [viec, may] = await env.CSDL.batch([
    env.CSDL.prepare("SELECT viec_id, loai, sau FROM nhat_ky_hanh_dong WHERE to_chuc_id = ?1 AND nguon = 'telegram' AND luc >= ?2 AND viec_id IN (SELECT value FROM json_each(?3)) ORDER BY id")
      .bind(tc, cb.message.date ? new Date(cb.message.date * 1000).toISOString() : '9999', ma('v')),
    env.CSDL.prepare("SELECT id, ket_qua FROM de_xuat_tro_ly WHERE to_chuc_id = ?1 AND trang_thai = 'bo' AND id IN (SELECT value FROM json_each(?2))").bind(tc, ma('m')),
  ]).then((kq) => kq.map((k) => k.results), () => [[], []]);
  for (const r of viec) if (KET_QUA_NUT[r.loai]) xong.set(`v${r.viec_id}`, KET_QUA_NUT[r.loai](r.sau));
  for (const r of may) xong.set(`m${r.id}`, r.ket_qua);
  const dong = [...xong].sort(([a], [b]) => (so.get(a) || 0) - (so.get(b) || 0)).map(([khoa, chu]) => `${so.get(khoa) ? `${so.get(khoa)}. ` : ''}${chu}`);
  return [[cb.message.text, ...dong].join('\n'), hang.map((h) => h.filter((n) => !xong.has(khoaNut(n.callback_data)))).filter((h) => h.some((n) => khoaNut(n.callback_data)))];
}

export async function nhanWebhook(yeuCau, env, ctx) {
  const bot = await layBot(env);
  if (!bot || yeuCau.headers.get('x-telegram-bot-api-secret-token') !== (await biMatWebhook(bot.token))) {
    return new Response('', { status: 401 });
  }
  const cap = await yeuCau.json().catch(() => ({}));
  if (cap.callback_query) return luotBamNut(env, ctx, cap.callback_query);
  const tin = cap.message;
  if (!tin?.chat?.id) return new Response('ok');
  const chat = String(tin.chat.id);
  const { lenh, doi_so: doiSo } = phanTichLenh(tin.text);

  const tra = (noiDung) => ctx.waitUntil(goiBot(env, 'sendMessage', { chat_id: chat, text: noiDung }).catch((e) => console.error('Trả lời Telegram lỗi', e)));

  if (lenh === 'start' && doiSo) {
    const dong = await env.CSDL.prepare(
      `SELECT c.to_chuc_id, t.ten FROM cai_dat c JOIN to_chuc t ON t.id = c.to_chuc_id WHERE c.khoa = 'telegram_ma_noi' AND c.gia_tri = ?1`,
    ).bind(doiSo).first();
    if (!dong) {
      tra('Mã nối không đúng hoặc đã hết hạn. Mở trang Kết nối của Sonicplan và bấm lại đường dẫn Telegram.');
      return new Response('ok');
    }
    await ghiCaiDat(env, dong.to_chuc_id, 'telegram_chat_id', chat);
    await ghiCaiDat(env, dong.to_chuc_id, 'telegram_ma_noi', maNgauNhien(24));
    await ghiTinHieu(env, dong.to_chuc_id, 'telegram', 'Đã nối');
    tra(`Đã nối Telegram với ${dong.ten}. Từ giờ việc mới và cảnh báo sẽ báo ở đây. Gõ /tomtat 3h để tóm tắt tin Zalo 3 giờ qua.`);
    return new Response('ok');
  }

  const toChuc = await env.CSDL.prepare(`SELECT to_chuc_id FROM cai_dat WHERE khoa = 'telegram_chat_id' AND gia_tri = ?1`).bind(chat).first();
  if (!toChuc) {
    tra('Cuộc trò chuyện này chưa nối với Sonicplan. Mở trang Kết nối và bấm đường dẫn Telegram.');
    return new Response('ok');
  }

  if (lenh === 'tomtat' || lenh === 'tomtat24') {
    // /tomtat24: 24 giờ qua. /tomtat không kèm gì: từ 0h hôm nay. /tomtat 3h hoặc 30p: theo số đã nêu.
    let tu, nhan;
    if (lenh === 'tomtat24') {
      tu = new Date(Date.now() - 24 * 3600000).toISOString();
      nhan = '24 giờ qua';
    } else if (!doiSo) {
      tu = sangUTC(ngayVN(), '00:00').toISOString();
      nhan = 'từ 0h hôm nay';
    } else {
      const phut = soPhutTomTat(doiSo);
      tu = new Date(Date.now() - phut * 60000).toISOString();
      nhan = phut % 60 === 0 ? `${phut / 60} giờ qua` : `${phut} phút qua`;
    }
    await env.CSDL.prepare(
      `INSERT INTO lenh_cho (to_chuc_id, lenh, tu_luc, nhan, tao_luc) VALUES (?1, 'tomtat', ?2, ?3, ?4)
       ON CONFLICT (to_chuc_id) DO UPDATE SET lenh = excluded.lenh, tu_luc = excluded.tu_luc, nhan = excluded.nhan, tao_luc = excluded.tao_luc`,
    ).bind(toChuc.to_chuc_id, tu, nhan, new Date().toISOString()).run();
    tra(`Đang lấy tin Zalo ${nhan}, khoảng 1-2 phút nữa có bản tóm tắt.`);
    return new Response('ok');
  }

  const lam = (viec) => ctx.waitUntil(Promise.resolve().then(viec).then((nd) => nd && tra(nd), (e) => { console.error('Lệnh Telegram lỗi', e); tra(`Em chưa làm được: ${String(e.message || e).slice(0, 150)}`); }));
  if (LENH_CLAUDE.has(lenh)) {
    if (!chinhChu(tin)) { tra('Giao việc cho Claude chỉ nhận lệnh do chính người đã nối bot gõ trong cuộc trò chuyện riêng, không nhận tin chuyển tiếp hay nhóm.'); return new Response('ok'); }
    lam(async () => {
      const kq = await lenhClaude(env, toChuc.to_chuc_id, lenh, doiSo, tin.message_id);
      if (kq) await goiBot(env, 'sendMessage', { chat_id: chat, text: kq.chu.slice(0, 3900), ...(kq.nut?.length ? { reply_markup: { inline_keyboard: kq.nut } } : {}) });
    });
    return new Response('ok');
  }
  if (lenh === 'viec') { lam(() => lenhViec(env, toChuc.to_chuc_id)); return new Response('ok'); }
  if (lenh === 'tonghop') {
    lam(async () => {
      try { return (await tongHopChoToChuc(env, toChuc.to_chuc_id)).noi_dung.slice(0, 3900); } catch (e) { return `Chưa tổng hợp được: ${String(e.message || e).slice(0, 150)}`; }
    });
    return new Response('ok');
  }
  if (lenh === 'chat') { lam(async () => lenhChat(env, toChuc.to_chuc_id, doiSo, { ngoai: await docTichHop(env, toChuc.to_chuc_id, 'ai'), tram: tramCodex(toChuc.to_chuc_id), hoSo: await docHoSo(env, toChuc.to_chuc_id) })); return new Response('ok'); }
  if (lenh === 'hoi') { lam(() => lenhHoi(env, toChuc.to_chuc_id, doiSo)); return new Response('ok'); }
  if (lenh === 'nho') {
    const g = ghiNhoTuLenh(doiSo);
    if (g.loi) { tra(g.loi); return new Response('ok'); }
    await luuLoiPm(env, toChuc.to_chuc_id, { loai: 'su_that', ...g });
    tra('Đã nhớ. Xem hoặc sửa ở trang Ghi nhớ.');
    return new Response('ok');
  }
  // Nhắn trả lời đúng tin của một ô hỏi ý kiến: lấy chữ đó làm câu trả lời.
  if (!lenh && tin.reply_to_message?.message_id && String(doiSo).trim()) {
    const hoiId = await timCauHoiTheoTin(env, toChuc.to_chuc_id, tin.reply_to_message.message_id);
    if (hoiId) {
      lam(async () => {
        const kq = await apDungTraLoi(env, toChuc.to_chuc_id, hoiId, { chu: doiSo });
        if (kq?.thongbao) goiBot(env, 'editMessageText', { chat_id: chat, message_id: tin.reply_to_message.message_id, text: `${tin.reply_to_message.text || ''}\n${kq.thongbao}` }).catch(() => {});
        return kq?.thongbao || kq?.loi || 'Câu hỏi này đã được trả lời rồi.';
      });
      return new Response('ok');
    }
  }
  if (!lenh && String(doiSo).trim().length >= 4) {
    await ghiTinHieu(env, toChuc.to_chuc_id, 'telegram', 'Nhận tin nhắn');
    lam(async () => nhanTinThuong(env, toChuc.to_chuc_id, doiSo, [tin.from?.first_name, tin.from?.last_name].filter(Boolean).join(' '), chat, { ngoai: await docTichHop(env, toChuc.to_chuc_id, 'ai'), tram: tramCodex(toChuc.to_chuc_id), hoSo: await docHoSo(env, toChuc.to_chuc_id), rieng: tin.chat?.type === 'private' }));
    return new Response('ok');
  }

  tra('Nhắn bình thường, ví dụ "mai 9h họp với chị Lan", em sẽ tạo việc.\n/chat <câu hỏi> - hỏi đáp tự do như ChatGPT\n/viec - việc đang mở\n/nho <điều cần nhớ>\n/hoi <câu hỏi> - hỏi từ ghi nhớ\n/tonghop - bản tổng hợp việc, tin, rủi ro\n/tomtat - tóm tắt tin Zalo từ 0h hôm nay\n/tomtat 3h - tóm tắt 3 giờ qua\n/lam <việc> - giao cho Claude Code, /tiep <yêu cầu> - giao tiếp phiên gần nhất\n/phien - các phiên Claude, /dung - dừng hết, /tran <số> - trần lượt mỗi ngày');
  return new Response('ok');
}
