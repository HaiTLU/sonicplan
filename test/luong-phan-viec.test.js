// Rà soát luồng phân việc 14/10/2026: dời hạn phải dời cả Google và lời nhắc, việc trùng nhận hạn mới,
// một tin báo việc mới, giao GitHub tự động tắt sẵn. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { CAC_TAC_VU, dongViecMoi } from '../src/tac-vu.js';
import { apDungNutViec } from '../src/telegram.js';
import { xuLyViec } from '../src/api/viec.js';
import { macDinhLuong } from '../src/luong.js';
import { khoiDoiNhieu } from '../src/ban-tin.js';
import { doiHanKhiTrung, themViec, timTrung } from '../src/viec.js';

function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  return { db, env: { CSDL: d1(db) } };
}

const themDong = (db, han, gio = null) =>
  Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, google_task_id, nhan_gg)
    VALUES ('tc1', 'Gửi báo giá cho đối tác IPSOS', ?, ?, 'mo', ?, ?, 'g1', 'x')`).run(han, gio, new Date().toISOString(), new Date().toISOString()).lastInsertRowid);

test('dọn cuối ngày: dời hạn thì đánh dấu đồng bộ lại Google và xóa dấu đã nhắc', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-14', '09:00');
  db.prepare("INSERT INTO nhac_da_gui (viec_id, loai, luc) VALUES (?, 'dung', 'x')").run(id);
  const kq = await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  assert.equal(kq.so_muc, 1);
  const v = db.prepare('SELECT han_ngay, can_dong_bo FROM viec WHERE id = ?').get(id);
  assert.equal(v.han_ngay, '2026-10-15');
  assert.equal(v.can_dong_bo, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhac_da_gui WHERE viec_id = ?').get(id).n, 0);
});

test('nút Dời mai trên Telegram: Google Tasks và Lịch dời theo', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-14');
  await apDungNutViec(env, 'tc1', { viec_id: id, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z');
  assert.equal(db.prepare('SELECT can_dong_bo FROM viec WHERE id = ?').get(id).can_dong_bo, 1);
});

test('việc trùng: tin mới đổi hạn hoặc giờ thì cập nhật việc cũ, ngày quá khứ thì bỏ', () => {
  const cu = { han_ngay: '2026-10-15', gio_hen: '09:00' };
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: '2026-10-17', gio_hen: null }, '2026-10-14'), { han_ngay: '2026-10-17', gio_hen: '09:00' });
  assert.deepEqual(doiHanKhiTrung(cu, { han_ngay: null, gio_hen: '15:00' }, '2026-10-14'), { han_ngay: '2026-10-15', gio_hen: '15:00' });
  assert.equal(doiHanKhiTrung(cu, { han_ngay: '2026-10-15', gio_hen: '09:00' }, '2026-10-14'), null);
  // Buổi: tin mới nêu "chiều" mà việc cũ chưa có giờ thì nhận buổi; việc cũ có giờ thì giờ thắng buổi.
  assert.deepEqual(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: null }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' });
  assert.equal(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung({ han_ngay: '2026-10-15', gio_hen: '09:00' }, { han_ngay: '2026-10-15', gio_hen: null, buoi: 'chieu' }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung(cu, { han_ngay: '2026-10-01', gio_hen: null }, '2026-10-14'), null);
  assert.equal(doiHanKhiTrung({ han_ngay: null, gio_hen: null }, { han_ngay: null, gio_hen: null }, '2026-10-14'), null);
});

test('themViec trùng có hạn mới: không tạo việc thứ hai, hạn việc cũ đổi và đồng bộ lại', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2099-01-01');
  const r = await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-03' });
  assert.equal(r.trung, true);
  assert.equal(r.id, id);
  assert.equal(r.doi_han, true);
  const v = db.prepare('SELECT han_ngay, can_dong_bo FROM viec WHERE id = ?').get(id);
  assert.equal(v.han_ngay, '2099-01-03');
  assert.equal(v.can_dong_bo, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec').get().n, 1);
});

test('buổi: việc mới lưu buổi; tin sau nêu buổi cho việc trùng thì cập nhật và báo đồng bộ lại', async () => {
  const { db, env } = moiTruong();
  const moi = await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình xin kinh phí', han_ngay: '2099-01-03', buoi: 'sang' });
  assert.equal(db.prepare('SELECT buoi FROM viec WHERE id = ?').get(moi.id).buoi, 'sang');
  // Có giờ cụ thể thì không lưu buổi.
  const coGio = await themViec(env, 'tc1', { tieu_de: 'Họp với nhà thầu thi công', han_ngay: '2099-01-03', gio_hen: '09:00', buoi: 'chieu' });
  assert.equal(db.prepare('SELECT buoi FROM viec WHERE id = ?').get(coGio.id).buoi, null);
  db.prepare('UPDATE viec SET can_dong_bo = 0 WHERE id = ?').run(moi.id);
  const r = await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình xin kinh phí', han_ngay: '2099-01-03', buoi: 'chieu' });
  assert.equal(r.id, moi.id);
  assert.equal(r.doi_han, true);
  const v = db.prepare('SELECT buoi, can_dong_bo FROM viec WHERE id = ?').get(moi.id);
  assert.deepEqual({ ...v }, { buoi: 'chieu', can_dong_bo: 1 });
});

test('buổi: API sửa việc kiểm giá trị, đặt giờ thì bỏ buổi và báo đồng bộ lại', async () => {
  const { kiemViec, suaViec } = await import('../src/api/viec.js');
  assert.equal(kiemViec({ buoi: 'toi' }, { batBuocTieuDe: false }).loi, 'Buổi không hợp lệ.');
  assert.equal(kiemViec({ buoi: 'chieu' }, { batBuocTieuDe: false }).viec.buoi, 'chieu');
  assert.equal(kiemViec({ buoi: '' }, { batBuocTieuDe: false }).viec.buoi, null);
  assert.equal(kiemViec({ gio_hen: '10:00', buoi: 'sang' }, { batBuocTieuDe: false }).viec.buoi, null);
  const { db, env } = moiTruong();
  const id = themDong(db, '2099-01-01');
  db.prepare('UPDATE viec SET can_dong_bo = 0 WHERE id = ?').run(id);
  await suaViec(env, 'tc1', id, { buoi: 'sang' });
  assert.deepEqual({ ...db.prepare('SELECT buoi, can_dong_bo FROM viec WHERE id = ?').get(id) }, { buoi: 'sang', can_dong_bo: 1 });
});

test('tin báo việc mới mang luôn nhóm và bước tiếp từ gợi ý', () => {
  const ghiChu = 'Zalo Lan\n\n[Gợi ý] Nhóm 2: AI chuẩn bị, bạn quyết định. Cần duyệt.\n1. Đọc báo giá\n2. Trả lời';
  assert.equal(dongViecMoi({ tieu_de: 'Xem báo giá', han_ngay: '2026-10-15', gio_hen: '14:00', ghi_chu: ghiChu }), '- Xem báo giá (hạn 15/10 14:00): AI chuẩn bị, bạn quyết định. Bước tiếp: Đọc báo giá');
  assert.equal(dongViecMoi({ tieu_de: 'Gọi lại thầy Khẩn', han_ngay: null, ghi_chu: null }), '- Gọi lại thầy Khẩn');
});

test('giao việc sang GitHub tự động tắt sẵn, các khâu khác bật', () => {
  const lg = macDinhLuong();
  assert.equal(lg.bat['giao-github'], false);
  assert.equal(lg.bat['tach-viec'], true);
  assert.equal(lg.bat['don-cuoi-ngay'], true);
});

test('dọn cuối ngày nâng ưu tiên việc hạn đến hết ngày mai, không đụng việc còn xa', async () => {
  const { db, env } = moiTruong();
  const gan = themDong(db, '2026-10-15');
  const xa = themDong(db, '2026-10-20');
  db.prepare("UPDATE viec SET uu_tien = 'thap'").run();
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  assert.equal(db.prepare('SELECT uu_tien FROM viec WHERE id = ?').get(gan).uu_tien, 'cao');
  assert.equal(db.prepare('SELECT uu_tien FROM viec WHERE id = ?').get(xa).uu_tien, 'thap');
});

test('chống trùng: cùng cuộc trò chuyện thì ngưỡng thấp hơn, khác chat vẫn 80%', () => {
  const ds = [{ id: 1, tieu_de: 'Gửi báo giá cho chị Lan', nguon_khoa: 'Chị Lan' }];
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'Chị Lan')?.id, 1);
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds, 'Người khác'), null);
  assert.equal(timTrung('Gửi chị Lan bản báo giá', ds), null);
  // Việc khác trong cùng chat vẫn tách riêng (độ giống 0,62).
  assert.equal(timTrung('Gửi hợp đồng cho chị Lan', ds, 'Chị Lan'), null);
});

test('themViec: việc vừa xong 3 ngày không bị tạo lại, việc mở 30 ngày trước vẫn tính là trùng', async () => {
  const { db, env } = moiTruong();
  const cu = new Date(Date.now() - 30 * 86400000).toISOString();
  db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc, xong_luc) VALUES ('tc1', 'Nộp hồ sơ nghiệm thu đề tài', 'xong', ?, ?, ?)`).run(cu, cu, new Date().toISOString());
  db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Soạn tờ trình khóa Tiếng Anh giao tiếp', 'mo', ?, ?)`).run(cu, cu);
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Nộp hồ sơ nghiệm thu đề tài' })).trung, true);
  assert.equal((await themViec(env, 'tc1', { tieu_de: 'Soạn tờ trình khóa Tiếng Anh giao tiếp' })).trung, true);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec').get().n, 2);
});

test('dọn cuối ngày đếm số lần tự dời, giữ hạn gốc; bản tin sáng nhắc việc dời từ 3 lần', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-12');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-12T16:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-13T16:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  const v = db.prepare('SELECT han_ngay, han_goc, so_lan_doi FROM viec WHERE id = ?').get(id);
  assert.deepEqual({ ...v }, { han_ngay: '2026-10-15', han_goc: '2026-10-12', so_lan_doi: 3 });
  assert.equal(khoiDoiNhieu([{ tieu_de: 'Gửi báo giá', han_goc: '2026-10-12', so_lan_doi: 3 }]), 'Đã tự dời từ 3 lần, đến hạn mà chưa xong thì 23h tự đánh dấu xong (muốn giữ thì đổi hạn):\n- Gửi báo giá (dời 3 lần, hạn gốc 12/10)');
  assert.equal(khoiDoiNhieu([]), '');
});

test('dọn cuối ngày: việc đã dời đủ 3 lần thì tự xong, không dời lần thứ 4', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-12');
  const moi = themDong(db, '2026-10-15');
  const xa = themDong(db, '2026-10-20');
  db.prepare('UPDATE viec SET so_lan_doi = 2 WHERE id = ?').run(moi);
  db.prepare('UPDATE viec SET so_lan_doi = 9 WHERE id = ?').run(xa);
  for (const ngay of ['12', '13', '14']) await CAC_TAC_VU['don-cuoi-ngay'](env, `2026-10-${ngay}T16:00:00.000Z`);
  assert.equal(db.prepare('SELECT trang_thai FROM viec WHERE id = ?').get(id).trang_thai, 'mo');
  const kq = await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-15T16:00:00.000Z');
  const doc = (x) => ({ ...db.prepare('SELECT trang_thai, han_ngay, so_lan_doi, xong_luc, google_task_xong FROM viec WHERE id = ?').get(x) });
  assert.deepEqual(doc(id), { trang_thai: 'xong', han_ngay: '2026-10-15', so_lan_doi: 3, xong_luc: '2026-10-15T16:00:00.000Z', google_task_xong: 0 });
  assert.deepEqual(doc(moi), { trang_thai: 'mo', han_ngay: '2026-10-16', so_lan_doi: 3, xong_luc: null, google_task_xong: 0 });
  assert.equal(doc(xa).trang_thai, 'mo'); // chưa đến hạn thì không đóng dù đã dời nhiều
  assert.equal(doc(xa).han_ngay, '2026-10-20');
  assert.equal(kq.so_muc, 2);
  assert.match(kq.ghi_chu, /tự đánh dấu xong 1 việc/);
  assert.deepEqual(db.prepare('SELECT viec_id, loai, noi_dung FROM viec_su_kien').all().map((r) => ({ ...r })), [{ viec_id: id, loai: 'xong', noi_dung: 'Tự xong sau 3 lần dời: Gửi báo giá cho đối tác IPSOS' }]);
  assert.deepEqual(db.prepare("SELECT viec_id, nguon, loai FROM nhat_ky_hanh_dong WHERE loai = 'tu_xong'").all().map((r) => ({ ...r })), [{ viec_id: id, nguon: 'he_thong', loai: 'tu_xong' }]);
});

test('mở lại việc đã tự xong thì đếm lại từ 0, tối đó không bị đóng nữa', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-12');
  db.prepare("UPDATE viec SET so_lan_doi = 5, trang_thai = 'xong', xong_luc = 'x' WHERE id = ?").run(id);
  const url = new URL(`https://x/api/viec/${id}`);
  const tl = await xuLyViec(new Request(url, { method: 'PATCH', body: JSON.stringify({ trang_thai: 'mo' }) }), env, { to_chuc: { id: 'tc1' } }, url);
  assert.equal(tl.status, 200);
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-15T16:00:00.000Z');
  assert.deepEqual({ ...db.prepare('SELECT trang_thai, so_lan_doi FROM viec WHERE id = ?').get(id) }, { trang_thai: 'mo', so_lan_doi: 1 });
});

test('người dùng bấm Dời trên Telegram hoặc tin mới đổi hạn thì đếm lại, việc không bị tự xong', async () => {
  const { db, env } = moiTruong();
  const id = themDong(db, '2026-10-14');
  db.prepare('UPDATE viec SET so_lan_doi = 3 WHERE id = ?').run(id);
  await apDungNutViec(env, 'tc1', { viec_id: id, hanh_dong: 'mai' }, '2026-10-14T03:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z');
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-15T16:00:00.000Z');
  const doc = () => ({ ...db.prepare('SELECT trang_thai, han_ngay, so_lan_doi FROM viec WHERE id = ?').get(id) });
  assert.deepEqual(doc(), { trang_thai: 'mo', han_ngay: '2026-10-16', so_lan_doi: 1 });
  db.prepare("UPDATE viec SET so_lan_doi = 3, han_ngay = '2099-01-01' WHERE id = ?").run(id);
  await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-01', gio_hen: '15:00' });
  assert.equal(doc().so_lan_doi, 3); // chỉ đổi giờ, hạn giữ nguyên thì vẫn đếm tiếp
  await themViec(env, 'tc1', { tieu_de: 'Gửi báo giá cho đối tác IPSOS', han_ngay: '2099-01-03' });
  assert.deepEqual(doc(), { trang_thai: 'mo', han_ngay: '2099-01-03', so_lan_doi: 0 });
});

test('kế hoạch ngày: bỏ dòng tiêu đề treo ở cuối, không gửi bản tin cụt', async () => {
  const { gonKeHoach } = await import('../src/ai.js');
  assert.equal(gonKeHoach('- Gửi thư Khoa (hạn hôm nay)\n- Làm trước:'), '- Gửi thư Khoa (hạn hôm nay)');
  assert.equal(gonKeHoach('- Làm trước:'), '');
  assert.equal(gonKeHoach('trống'), '');
});

test('dọn cuối ngày: sự kiện lấy từ Lịch đã qua thì tự đóng, không dời; việc thường vẫn dời (PM dặn 17/12/2026)', async () => {
  const { db, env } = moiTruong();
  const lich = (han, gio, nguon) => { const id = themDong(db, han, gio); db.prepare('UPDATE viec SET nguon = ? WHERE id = ?').run(nguon, id); return id; };
  const hop = lich('2026-10-14', '14:00', 'lich');       // họp hôm nay đã qua lúc 23 giờ
  const caNgay = lich('2026-10-14', null, 'lich_tlu');  // sự kiện cả ngày hôm nay
  const cu = lich('2026-10-12', '09:00', 'lich_tlu');   // sự kiện hôm kia còn sót
  const muon = lich('2026-10-14', '23:30', 'lich');     // còn sau giờ dọn: để nguyên, không dời
  const mai = lich('2026-10-15', '09:00', 'lich');      // chưa tới
  const thuong = themDong(db, '2026-10-14', '09:00');   // việc thường
  const giao = lich('2026-10-14', '10:00', 'lich');     // giao người khác còn hẹn hỏi lại: không tự đóng
  db.prepare("UPDATE viec SET giao_cho = 'Tuấn', hoi_lai_ngay = '2026-10-16' WHERE id = ?").run(giao);
  const con = lich('2026-10-14', null, 'lich');          // việc con của cuộc họp
  db.prepare('UPDATE viec SET viec_cha_id = ? WHERE id = ?').run(hop, con);
  const kq = await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-10-14T16:00:00.000Z'); // 23:00 giờ Việt Nam
  const doc = (id) => db.prepare('SELECT trang_thai, han_ngay, so_lan_doi FROM viec WHERE id = ?').get(id);
  for (const id of [hop, caNgay, cu]) assert.deepEqual({ ...doc(id) }, { ...doc(id), trang_thai: 'xong', so_lan_doi: 0 }, `đóng, giữ ngày thật: ${id}`);
  assert.equal(doc(hop).han_ngay, '2026-10-14');
  assert.equal(doc(cu).han_ngay, '2026-10-12');
  assert.deepEqual({ ...doc(muon) }, { trang_thai: 'mo', han_ngay: '2026-10-14', so_lan_doi: 0 });
  assert.deepEqual({ ...doc(mai) }, { trang_thai: 'mo', han_ngay: '2026-10-15', so_lan_doi: 0 });
  assert.deepEqual({ ...doc(thuong) }, { trang_thai: 'mo', han_ngay: '2026-10-15', so_lan_doi: 1 });
  assert.deepEqual({ ...doc(giao) }, { trang_thai: 'mo', han_ngay: '2026-10-15', so_lan_doi: 1 }, 'việc giao còn hẹn hỏi lại vẫn dời như cũ');
  assert.deepEqual({ ...doc(con) }, { trang_thai: 'mo', han_ngay: '2026-10-15', so_lan_doi: 1 }, 'việc con tách từ cuộc họp vẫn dời');
  const hd = db.prepare("SELECT viec_id FROM nhat_ky_hanh_dong WHERE loai = 'tu_xong' ORDER BY viec_id").all().map((x) => x.viec_id);
  assert.deepEqual(hd, [hop, caNgay, cu].sort((a, b) => a - b), 'ghi hành động tự xong cho từng sự kiện đã đóng');
  const sk = db.prepare("SELECT noi_dung FROM viec_su_kien WHERE viec_id = ? AND loai = 'xong'").get(hop);
  assert.match(sk.noi_dung, /Sự kiện Lịch đã qua/);
  assert.match(kq.ghi_chu, /tự đóng 3 sự kiện Lịch đã qua/);
});

test('đồng bộ Google: việc lấy từ Lịch đã xong không xóa sự kiện gốc; việc thường xong vẫn gỡ sự kiện Sonicplan tạo', async () => {
  const { dongBoViec } = await import('../src/google.js');
  const { db, env } = moiTruong();
  const them = (tieuDe, nguon, ev) => Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, nguon, lich_event_id, nhan_gg)
    VALUES ('tc1', ?, '2026-10-14', '14:00', 'xong', '2026-10-01', '2026-10-01', ?, ?, 'x')`).run(tieuDe, nguon, ev).lastInsertRowid);
  const hop = them('Họp giao ban', 'lich', 'ev_goc');
  const thuong = them('Gửi báo cáo', null, 'ev_sp');
  const goi = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { goi.push({ u: String(u), m: o.method || 'GET' }); return Response.json({ id: 'x', items: [], updated: new Date().toISOString() }); };
  try { await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  const xoa = goi.filter((x) => x.m === 'DELETE').map((x) => x.u);
  assert.ok(!xoa.some((u) => u.includes('ev_goc')), 'không xóa sự kiện gốc của người dùng');
  assert.ok(xoa.some((u) => u.includes('/events/ev_sp')), 'việc thường xong vẫn gỡ sự kiện');
  assert.equal(db.prepare('SELECT lich_event_id FROM viec WHERE id = ?').get(hop).lich_event_id, 'ev_goc');
  assert.equal(db.prepare('SELECT lich_event_id FROM viec WHERE id = ?').get(thuong).lich_event_id, null);
});

test('chế độ Chỉ dùng Tasks: sự kiện gốc của việc lấy từ Lịch không bị xóa, dù việc xong hay còn mở', async () => {
  const { dongBoViec } = await import('../src/google.js');
  const { db, env } = moiTruong();
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('tc1', 'google_nhan', ?)").run(JSON.stringify({ che_do: 'tasks', cho: 'tieu_de', bat: [] }));
  const them = (tieuDe, trangThai, nguon, ev) => Number(db.prepare(`INSERT INTO viec (to_chuc_id, tieu_de, han_ngay, gio_hen, trang_thai, tao_luc, cap_nhat_luc, nguon, lich_event_id, google_task_id, nhan_gg, can_dong_bo)
    VALUES ('tc1', ?, '2026-10-14', '14:00', ?, '2026-10-01', '2026-10-01', ?, ?, 'gt', 'x', 1)`).run(tieuDe, trangThai, nguon, ev).lastInsertRowid);
  them('Họp đã xong', 'xong', 'lich', 'ev_goc_xong');
  them('Họp sắp tới', 'mo', 'lich', 'ev_goc_mo');
  them('Việc Sonicplan tạo', 'mo', null, 'ev_sp');
  const goi = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => { goi.push({ u: String(u), m: o.method || 'GET' }); return Response.json({ id: 'x', items: [], updated: new Date().toISOString() }); };
  try { await dongBoViec(env, 'tc1', 'tok'); } finally { globalThis.fetch = that; }
  const lich = goi.filter((x) => x.u.includes('/calendar/v3/') && x.m !== 'GET').map((x) => `${x.m} ${x.u}`);
  assert.ok(!lich.some((x) => x.includes('ev_goc')), `không đụng sự kiện gốc: ${lich.join(' | ')}`);
  assert.ok(lich.some((x) => x.startsWith('DELETE') && x.includes('/events/ev_sp')), 'sự kiện Sonicplan tạo vẫn gỡ ở chế độ Tasks');
});
