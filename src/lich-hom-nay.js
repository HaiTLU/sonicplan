// Lịch trong ngày cho bản tin sáng: đọc thẳng Lịch Google (cả sự kiện lặp, thứ mà việc không có) từ các tài khoản đã nối.

import { goiGoogle, layTruyCap, layTruyCapTlu } from './google.js';
import { congNgay } from './tien-ich.js';

const gioCua = (iso) => new Date(Date.parse(iso) + 7 * 3600000).toISOString().slice(11, 16);
const gon = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

// Sự kiện -> { gio, den, ten, cho } hoặc null nếu không nên hiện (đã từ chối, sinh nhật, hay là việc của Sonicplan đẩy sang Lịch).
export function dongLich(sk, viecDay = { id: new Set(), su_kien: new Set() }) {
  const ten = gon(sk?.summary, 120);
  if (!ten || sk.status === 'cancelled' || (sk.eventType && !['default', 'fromGmail'].includes(sk.eventType))) return null;
  if (viecDay.su_kien.has(sk.id) || viecDay.id.has(Number(sk.extendedProperties?.private?.sonicplan_viec_id))) return null;
  if ((sk.attendees || []).some((a) => a.self && a.responseStatus === 'declined')) return null;
  return { gio: sk.start?.dateTime ? gioCua(sk.start.dateTime) : '', den: sk.end?.dateTime ? gioCua(sk.end.dateTime) : '', ten, cho: gon(sk.location, 60) };
}

// Cùng giờ và cùng tên ở hai tài khoản thì chỉ giữ một.
export function gopLich(ds) {
  const thay = new Set();
  return ds.filter((d) => {
    const k = `${d.gio}|${d.ten.toLowerCase()}`;
    return !thay.has(k) && thay.add(k);
  }).sort((a, b) => a.gio.localeCompare(b.gio));
}

// Trả danh sách, hoặc null khi chưa nối tài khoản nào hay mọi tài khoản đều lỗi (bản tin khi đó dùng việc lấy từ lịch như cũ).
export async function lichHomNay(env, tc, homNay, { goi = goiGoogle, cacQuyen = [layTruyCap, layTruyCapTlu] } = {}) {
  // Việc do Sonicplan tạo rồi đẩy sang Lịch: đã nằm ở khối "Hạn hôm nay", không hiện lại ở khối lịch.
  const { results } = await env.CSDL.prepare(`SELECT id, lich_event_id FROM viec WHERE to_chuc_id = ?1 AND han_ngay = ?2 AND COALESCE(nguon, '') NOT LIKE 'lich%'`).bind(tc, homNay).all();
  const viecDay = { id: new Set(results.map((r) => r.id)), su_kien: new Set(results.map((r) => r.lich_event_id).filter(Boolean)) };
  const q = new URLSearchParams({ timeMin: `${homNay}T00:00:00+07:00`, timeMax: `${congNgay(homNay, 1)}T00:00:00+07:00`, singleEvents: 'true', orderBy: 'startTime', maxResults: '50' });
  const ra = [];
  let duoc = false;
  for (const lay of cacQuyen) {
    try {
      const token = await lay(env, tc);
      if (!token) continue;
      const kq = await goi(token, `www.googleapis.com/calendar/v3/calendars/primary/events?${q}`);
      duoc = true;
      ra.push(...(kq.items || []).map((sk) => dongLich(sk, viecDay)).filter(Boolean));
    } catch (e) {
      console.error('Đọc lịch hôm nay lỗi', e);
    }
  }
  return duoc ? gopLich(ra) : null;
}

export function khoiLich(ds) {
  if (!ds?.length) return '';
  return `Lịch hôm nay (${ds.length}):\n${ds.map((d) => `- ${d.gio ? `${d.gio}${d.den ? `-${d.den}` : ''}` : 'Cả ngày'} ${d.ten}${d.cho ? ` (${d.cho})` : ''}`).join('\n')}`;
}
