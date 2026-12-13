// Bộ nhớ theo người và việc: nhãn lời PM, đề xuất gộp, trang từng người, tìm chung. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { chonGhiNho, chuanHoaGhiNho, luuGhiNho, luuLoiPm, timGhiNho, xoaThatGhiNho } from '../src/ghi-nho.js';
import { deXuatGop, dsGop, quyetGop, timCapTrung } from '../src/gop-ghi-nho.js';
import { dsNguoi, hoSoNguoi, nhacTen } from '../src/nguoi.js';
import { doanKhop, luuChatTelegram, timChung } from '../src/tim-chung.js';
import { xuLyGhiNho } from '../src/api/ghi-nho.js';

function moi() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('A', 'A', '2026-01-01'), ('B', 'B', '2026-01-01')");
  const env = { CSDL: d1(db) };
  const goi = async (duong, method = 'GET', than = null, vai = 'chu', tc = 'A') => {
    const url = new URL(`http://x${duong}`);
    const r = await xuLyGhiNho(new Request(url, { method, body: than ? JSON.stringify(than) : undefined }), env, { to_chuc: { id: tc, vai_tro: vai }, nguoi_dung: { id: 1 } }, url);
    return { ma: r.status, ...(await r.json()) };
  };
  const nho = (id) => db.prepare('SELECT * FROM ghi_nho WHERE id = ?').get(id);
  return { db, env, goi, nho };
}
const QD = { loai: 'quyet_dinh', tieu_de: 'Chọn phòng 301', noi_dung: 'Họp ở phòng 301', ly_do: 'Phòng 302 đang sửa', da_loai: 'Phòng 302' };

test('AI ghi kèm lý do, phương án đã loại; luôn mang nhãn AI suy ra, duyệt hay sửa cũng không thành lời PM', async () => {
  const { env, goi, nho, db } = moi();
  await luuGhiNho(env, 'A', chuanHoaGhiNho([{ ...QD, nhan: 'loi_pm' }]));
  const { id } = db.prepare('SELECT id FROM ghi_nho').get();
  assert.deepEqual([nho(id).ly_do, nho(id).da_loai, nho(id).nhan], [QD.ly_do, QD.da_loai, 'ai_suy_ra']);
  await goi(`/api/ghi-nho/${id}`, 'PATCH', { da_duyet: true });
  await goi(`/api/ghi-nho/${id}`, 'PATCH', { noi_dung: 'Họp ở phòng 301 tầng 3', nhan: 'loi_pm' });
  assert.deepEqual([nho(id).nhan, nho(id).nguon], ['ai_suy_ra', 'tay']);
  assert.match(chonGhiNho([nho(id)], '')[0], /Lý do: Phòng 302 đang sửa.*AI suy ra/);
});

test('cơ sở dữ liệu từ chối mục nguồn AI mang nhãn lời PM', () => {
  const { db } = moi();
  const them = db.prepare("INSERT INTO ghi_nho (to_chuc_id, loai, tieu_de, noi_dung, nguon, nhan, tao_luc, cap_nhat_luc) VALUES ('A', 'su_that', ?, 'x', ?, 'loi_pm', '1', '1')");
  assert.throws(() => them.run('a', 'ai'), /CHECK/);
  them.run('b', 'tay');
  assert.throws(() => db.exec("UPDATE ghi_nho SET nguon = 'ai' WHERE tieu_de = 'b'"), /CHECK/);
});

test('chỉ luuLoiPm được ghi nhãn lời PM', () => {
  const tep = [...readdirSync('src').map((t) => `src/${t}`), ...readdirSync('src/api').map((t) => `src/api/${t}`), ...readdirSync('may-chu').map((t) => `may-chu/${t}`)].filter((t) => t.endsWith('.js'));
  const co = tep.filter((t) => readFileSync(t, 'utf8').includes('loi_pm'));
  assert.deepEqual(co.sort(), ['src/api/ghi-nho.js', 'src/ghi-nho.js']);
  assert.ok(!/nhan\s*=\s*'loi_pm'/.test(readFileSync('src/api/ghi-nho.js', 'utf8')));
  assert.deepEqual(tep.filter((t) => /luuLoiPm\(env/.test(readFileSync(t, 'utf8'))).sort(), ['src/api/ghi-nho.js', 'src/ghi-nho.js', 'src/telegram.js']);
});

test('người dùng tự gõ thì là lời PM, AI không ghi đè; hoàn tác xóa mục AI vẫn là AI suy ra', async () => {
  const { env, goi, nho, db } = moi();
  const { id } = await goi('/api/ghi-nho', 'POST', QD);
  assert.equal(nho(id).nhan, 'loi_pm');
  await luuGhiNho(env, 'A', [{ ...QD, noi_dung: 'Khác' }]);
  assert.equal(nho(id).noi_dung, QD.noi_dung);
  const khoi = await goi('/api/ghi-nho', 'POST', { ...QD, tieu_de: 'Khôi phục', nhan: 'ai_suy_ra' });
  assert.equal(nho(khoi.id).nhan, 'ai_suy_ra');
  await goi('/api/ghi-nho', 'POST', { ...QD, noi_dung: 'Đổi sang 305' });
  assert.match(db.prepare('SELECT noi_dung FROM bo_nho_lich_su WHERE ghi_nho_id = ?').get(id).noi_dung, /phòng 301 Lý do/);
  assert.equal((await goi('/api/ghi-nho', 'POST', { ...QD, ly_do: 'mật khẩu là 123' })).ma, 400);
  assert.equal((await goi(`/api/ghi-nho/${id}`, 'PATCH', { da_loai: 'mật khẩu là 123' })).ma, 400);
});

test('mục cũ giữ nhãn AI suy ra, vì không chắc ai viết; trả lời ô hỏi không chen chữ vào lời PM', () => {
  assert.doesNotMatch(readFileSync('migrations/0058_bo_nho_nguoi_viec.sql', 'utf8'), /UPDATE ghi_nho/);
  assert.match(readFileSync('src/hoi-y-kien.js', 'utf8'), /WHERE ghi_nho\.nguon = 'ai' AND ghi_nho\.thay_the_boi IS NULL/);
});

test('tách lại trả mục giữ về nguyên trạng; gộp xong AI vẫn dùng được mục giữ', async () => {
  const { env, db, nho } = moi();
  const pm = await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Lịch giao ban tuần', noi_dung: 'Thứ Hai 8h' });
  db.prepare('UPDATE ghi_nho SET ghim = 1 WHERE id = ?').run(pm);
  await luuGhiNho(env, 'A', [{ loai: 'su_that', tieu_de: 'Lịch giao ban tuần.', noi_dung: 'Thứ Hai 8h sáng' }], { doTinCay: 'thap' });
  const ai = db.prepare("SELECT id FROM ghi_nho WHERE nguon = 'ai'").get().id;
  const truoc = [nho(pm), nho(ai)];
  await deXuatGop(env, 'A');
  await quyetGop(env, 'A', 1, { giu: ai });
  assert.deepEqual([nho(ai).ghim, nho(ai).da_duyet], [1, 1]);
  await quyetGop(env, 'A', 1, { tach: true });
  assert.deepEqual([nho(pm), nho(ai)], truoc);
});

test('AI gặp lại tên đã gộp: nội dung mới vào mục đang giữ, nội dung cũ đã bỏ thì thôi', async () => {
  const { env, db, nho } = moi();
  await luuGhiNho(env, 'A', [{ loai: 'su_that', tieu_de: 'Lịch giao ban tuần', noi_dung: '8h' }, { loai: 'su_that', tieu_de: 'Lịch giao ban tuần.', noi_dung: '7h' }]);
  await deXuatGop(env, 'A');
  const p = db.prepare('SELECT * FROM ghi_nho_gop').get();
  await quyetGop(env, 'A', p.id, { giu: p.a_id });
  const bo = nho(p.b_id);
  assert.equal(await luuGhiNho(env, 'A', [{ loai: 'su_that', tieu_de: bo.tieu_de, noi_dung: bo.noi_dung }]), 0);
  assert.equal(await luuGhiNho(env, 'A', [{ loai: 'su_that', tieu_de: bo.tieu_de, noi_dung: 'Đổi sang 9h' }]), 1);
  assert.deepEqual([nho(p.a_id).noi_dung, nho(p.b_id).noi_dung], ['Đổi sang 9h', bo.noi_dung]);
});

test('tìm không phân biệt hoa thường có dấu, gõ không dấu, tìm cả lý do; trạm treo không chặn', async () => {
  const { env, db } = moi();
  db.exec("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('A', 'Đề cương luận án', 'mo', '1', '1')");
  await luuLoiPm(env, 'A', QD);
  for (const q of ['đề cương', 'de cuong']) assert.deepEqual((await timChung(env, 'A', q)).nhom.map((n) => n.ma), ['viec'], q);
  assert.equal((await timChung(env, 'A', 'đang sửa')).nhom[0].ds[0].tieu_de, QD.tieu_de);
  env.TRAM_NOI_BO = { phong: () => ({ xuLy: () => new Promise(() => {}) }) };
  const kq = await timChung(env, 'A', 'đề cương', { choTram: 20 });
  assert.deepEqual([kq.nhom.length, kq.chua], [1, ['phiên Claude']]);
});

test('Phương và Phượng là hai người; hai địa chỉ thư cùng tên thì trang người nói ra', async () => {
  const { env, db } = moi();
  const cap = (a, b) => timCapTrung([{ id: 1, loai: 'nguoi', tieu_de: a, noi_dung: 'x' }, { id: 2, loai: 'nguoi', tieu_de: b, noi_dung: 'x' }]).length;
  assert.deepEqual([cap('Phương', 'Phượng'), cap('Nguyễn An', 'Nguyen An')], [0, 1]);
  db.exec(`INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, noi_dung, thoi_diem, tao_luc) VALUES ('A','gmail','1','An Vũ <an1@x.vn>','a','1','1'), ('A','gmail','2','An Vũ <an2@y.vn>','b','2','2')`);
  assert.deepEqual((await hoSoNguoi(env, 'A', 'An Vũ')).dia_chi.sort(), ['an1@x.vn', 'an2@y.vn']);
});

test('tìm cặp trùng: cùng loại, gần giống; khác số thì không', () => {
  const g = (id, tieu_de, noi_dung, loai = 'su_that') => ({ id, loai, tieu_de, noi_dung });
  assert.deepEqual(timCapTrung([g(2, 'Lịch họp giao ban tuần', 'Thứ Hai 8h'), g(1, 'Lịch họp giao ban tuần này', 'Họp sáng thứ Hai')]).map((c) => [c.a, c.b]), [[1, 2]]);
  assert.equal(timCapTrung([g(1, 'Họp quý 1', 'x'), g(2, 'Họp quý 2', 'x')]).length, 0);
  assert.equal(timCapTrung([g(1, 'Chị Lan', 'x'), g(2, 'Chị Lan', 'x', 'nguoi')]).length, 0);
  assert.equal(timCapTrung([g(1, 'Học phí khóa AI', 'x'), g(2, 'Phòng họp tầng 3', 'y')]).length, 0);
});

test('gộp: máy chỉ đề xuất, duyệt mới ẩn, không xóa, tách lại được; tổ chức khác không đụng được', async () => {
  const { env, goi, nho, db } = moi();
  const a = await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Lịch họp giao ban tuần', noi_dung: 'Thứ Hai 8h' });
  const b = await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Lịch họp giao ban tuần này', noi_dung: 'Thứ Hai lúc 8h' });
  db.exec(`UPDATE ghi_nho SET ghim = 1 WHERE id = ${b}`);
  assert.equal(await deXuatGop(env, 'A'), 1);
  assert.equal(await deXuatGop(env, 'A'), 0);
  assert.equal((await timGhiNho(env, 'A', 'giao ban')).length, 2); // chưa duyệt thì không mất gì
  const { cho: [p] } = await goi('/api/ghi-nho-gop');
  assert.equal((await goi(`/api/ghi-nho-gop/${p.id}`, 'POST', { giu: a }, 'chu', 'B')).ma, 409);
  assert.equal((await goi(`/api/ghi-nho-gop/${p.id}`, 'POST', { giu: 999 })).ma, 409);
  assert.equal((await goi(`/api/ghi-nho-gop/${p.id}`, 'POST', { giu: a })).ma, 200);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ghi_nho').get().n, 2);
  assert.deepEqual([nho(b).thay_the_boi, nho(a).ghim], [a, 1]);
  assert.deepEqual((await timGhiNho(env, 'A', 'giao ban')).map((g) => g.id), [a]);
  assert.deepEqual((await goi('/api/ghi-nho')).ghi_nho.map((g) => g.id), [a]);
  await luuGhiNho(env, 'A', [{ loai: 'su_that', tieu_de: 'Lịch họp giao ban tuần này', noi_dung: 'AI ghi lại' }]);
  assert.equal(nho(b).thay_the_boi, a); // AI không làm mục đã gộp hiện lại
  assert.equal((await dsGop(env, 'A')).da_gop.length, 1);
  assert.deepEqual(await quyetGop(env, 'A', p.id, { tach: true }), { ok: true });
  assert.equal(nho(b).thay_the_boi, null);
  assert.equal(await deXuatGop(env, 'A'), 0); // đã nói không trùng thì không đề xuất lại
});

test('xóa mục được giữ thì xóa cả mục đã gộp vào nó, lịch sử và đề xuất', async () => {
  const { env, db } = moi();
  const a = await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Lịch giao ban tuần', noi_dung: 'x' });
  const b = await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Lịch giao ban tuần.', noi_dung: 'x' });
  await deXuatGop(env, 'A');
  await quyetGop(env, 'A', 1, { giu: a });
  assert.equal(await xoaThatGhiNho(env, 'B', a), 0);
  assert.equal(await xoaThatGhiNho(env, 'A', a), 1);
  for (const bang of ['ghi_nho', 'bo_nho_lich_su', 'ghi_nho_gop']) assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${bang}`).get().n, 0, bang);
  assert.ok(b);
});

test('nhắc tên: giữ dấu, đủ từ, không nhận tên dài hơn của người khác, tên một chữ không khớp', () => {
  for (const [c, t] of [['gọi chị Lan.', 'Chị Lan'], ['Gửi GS. Nguyễn An', 'Nguyễn An'], ['Nhắc Nguyễn An nộp bài', 'Nguyễn An'], ['Họp với Thầy Nguyễn An, Bình', 'Nguyễn An'], ['Nguyễn An Bình và Nguyễn An', 'Nguyễn An']]) assert.ok(nhacTen(c, t), c);
  for (const [c, t] of [['Nhắc Nguyễn An Bình nộp báo cáo', 'Nguyễn An'], ['Họp với Trần Nguyễn An', 'Nguyễn An'], ['Lê Nguyễn An nộp hóa đơn', 'Nguyễn An'], ['nhắc nguyễn an bình', 'Nguyễn An'], ['gửi chị lan anh', 'Chị Lan'], ['Gọi chị Lan Anh', 'Chị Lan'], ['Gọi Nguyễn Lân', 'Nguyễn Lan'], ['An toàn PCCC', 'An'], ['đi Hải Phòng', 'Hải'], ['a+b c', 'a.b c']]) assert.equal(nhacTen(c, t), false, c);
});

test('trang từng người gom tin, việc, quyết định; không lẫn người khác hay tổ chức khác', async () => {
  const { env, db, goi } = moi();
  const tin = db.prepare("INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai, an) VALUES (?, ?, ?, ?, ?, '2026-12-13T01:00:00Z', '1', ?, ?)");
  tin.run('A', 'zalo', '1', 'Nguyễn Thị Lan', 'Gửi em hồ sơ', 'ca-nhan:1', 0);
  tin.run('A', 'gmail', '2', '"Nguyễn Thị Lan" <lan@vi-du.vn>', 'Thư của Lan', null, 0);
  tin.run('A', 'zalo', '3', 'Nguyễn Thị Lân', 'Người khác', 'ca-nhan:2', 0);
  tin.run('A', 'zalo', '4', 'Tôi', 'Tin của tôi', 'ca-nhan:1', 0);
  tin.run('A', 'zalo', '5', 'Nguyễn Thị Lan', 'Đã ẩn', 'ca-nhan:3', 1);
  tin.run('B', 'zalo', '6', 'Nguyễn Thị Lan', 'Tổ chức khác', 'ca-nhan:9', 0);
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, giao_cho, tin_nhan_id, tao_luc, cap_nhat_luc) VALUES ('A', 'Việc giao', 'mo', 'nguyễn thị lan', NULL, '1', '1'), ('A', 'Việc từ tin', 'mo', NULL, 1, '1', '1'), ('A', 'Gọi Nguyễn Thị Lan', 'xong', NULL, NULL, '1', '1'), ('A', 'Việc lạ', 'mo', NULL, 3, '1', '1'), ('B', 'Việc B', 'mo', 'Nguyễn Thị Lan', NULL, '1', '1')`);
  await luuLoiPm(env, 'A', { ...QD, noi_dung: 'Nguyễn Thị Lan chốt phòng 301' });
  await luuLoiPm(env, 'A', { loai: 'nguoi', tieu_de: 'Nguyễn Thị Lan', noi_dung: 'Trưởng phòng' });
  const r = await goi(`/api/nguoi/ho-so?ten=${encodeURIComponent('Nguyễn Thị Lan')}`);
  assert.deepEqual(r.tin.map((t) => t.trich).sort(), ['Gửi em hồ sơ', 'Thư của Lan']);
  assert.deepEqual(r.viec.map((v) => v.vi).sort(), ['giao', 'nhac', 'tu_tin']);
  assert.deepEqual([r.quyet_dinh.length, r.ghi_nho.length, r.hoi_thoai], [1, 1, ['ca-nhan:1']]);
  const ds = await dsNguoi(env, 'A');
  assert.deepEqual(ds.map((x) => x.ten.toLowerCase()).sort(), ['nguyễn thị lan', 'nguyễn thị lân']);
  assert.equal((await hoSoNguoi(env, 'A', 'Tôi')).tin.length, 0);
});

test('tìm chung: ghi nhớ, việc, tin, Telegram, trạm; thành viên không thấy chat Telegram của chủ; trạm hỏng thì nói rõ', async () => {
  const { env, db, goi } = moi();
  await luuLoiPm(env, 'A', { loai: 'su_that', tieu_de: 'Học phí', noi_dung: 'Giảm học phí 10%' });
  db.exec(`INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('A', 'Soạn thông báo học phí', 'mo', '1', '1');
    INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, noi_dung, thoi_diem, tao_luc) VALUES ('A', 'zalo', '1', 'Lan', 'Hỏi về học phí', '1', '1')`);
  assert.equal(await luuChatTelegram(env, 'A', 'Học phí kỳ này?', 'Là 10 triệu'), true);
  assert.equal(await luuChatTelegram(env, 'A', 'mật khẩu wifi là gì', 'abc'), false);
  env.TRAM_NOI_BO = { phong: () => ({ xuLy: async (h, d) => ({ ds: [{ phien: 'p1', tieu_de: 'Phiên', vai: 'claude', noi_dung: `Về ${d.q}`, luc: '1' }] }) }) };
  const r = await goi(`/api/tim?q=${encodeURIComponent('học phí')}`);
  assert.deepEqual(r.nhom.map((n) => n.ma), ['ghi_nho', 'viec', 'tin', 'telegram', 'claude']);
  assert.ok(!(await goi('/api/tim?q=hoc%20phi', 'GET', null, 'thanh_vien')).nhom.some((n) => n.ma === 'telegram'));
  assert.equal((await goi('/api/chat-telegram/1', 'DELETE', null, 'thanh_vien')).ma, 403);
  assert.equal((await goi('/api/chat-telegram/1', 'DELETE', null, 'chu', 'B')).ma, 404);
  assert.equal((await goi('/api/chat-telegram/1', 'DELETE')).ma, 200);
  env.TRAM_NOI_BO = { phong: () => ({ xuLy: async () => { throw new Error('x'); } }) };
  assert.deepEqual((await timChung(env, 'A', 'học phí')).chua, ['phiên Claude']);
  assert.deepEqual((await timChung(env, 'A', '%')).nhom, []);
  assert.match(doanKhop(`${'a '.repeat(200)}học phí cuối`, 'hoc phi'), /^\.\.\..*học phí/);
});

test('trang người: việc đã giao người khác không hiện, quyết định có tên ở cuối tiêu đề vẫn hiện', async () => {
  const { env, db } = moi();
  db.exec("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, giao_cho, tao_luc, cap_nhat_luc) VALUES ('A', 'Nhắc Nguyễn Thu Hà ký', 'mo', 'Lê Nam', '1', '1'), ('A', 'Gọi Nguyễn Thu Hà', 'mo', NULL, '1', '1')");
  await luuLoiPm(env, 'A', { loai: 'quyet_dinh', tieu_de: 'Giao lớp cho Nguyễn Thu Hà', noi_dung: 'Chốt ngày 12/12' });
  const r = await hoSoNguoi(env, 'A', 'Nguyễn Thu Hà');
  assert.deepEqual([r.viec.map((v) => v.tieu_de), r.quyet_dinh.length], [['Gọi Nguyễn Thu Hà'], 1]);
});

test('gộp nhiều tầng: đếm đủ mục sẽ xóa; tách một cặp thì mục giữ vẫn được duyệt tới khi tách hết', async () => {
  const { env, db, goi, nho } = moi();
  const them = db.prepare("INSERT INTO ghi_nho (id, to_chuc_id, loai, tieu_de, noi_dung, nguon, do_tin_cay_so, tao_luc, cap_nhat_luc) VALUES (?, 'A', 'su_that', ?, 'x', 'ai', 0.4, '1', '1')");
  for (const i of [1, 2, 3, 4]) them.run(i, `m${i}`);
  const cap = db.prepare("INSERT INTO ghi_nho_gop (id, to_chuc_id, a_id, b_id, do_giong, tao_luc) VALUES (?, 'A', ?, ?, 1, '1')");
  cap.run(1, 1, 2); cap.run(2, 1, 3); cap.run(3, 3, 4);
  await quyetGop(env, 'A', 3, { giu: 3 });
  await quyetGop(env, 'A', 1, { giu: 1 });
  await quyetGop(env, 'A', 2, { giu: 1 });
  assert.equal((await goi('/api/ghi-nho')).ghi_nho[0].so_an, 3);
  await quyetGop(env, 'A', 1, { tach: true });
  assert.equal(nho(1).da_duyet, 1);
  await quyetGop(env, 'A', 2, { tach: true });
  assert.equal(nho(1).da_duyet, 0);
});
