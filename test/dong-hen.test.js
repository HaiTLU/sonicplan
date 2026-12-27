// Tự đóng cuộc hẹn đã diễn ra và cất việc trễ lâu vào Để sau (PM chốt 26/12/2026). Tên việc trong tệp này là tên giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyViec } from '../src/api/viec.js';
import { duyetDeXuat } from '../src/de-xuat-tro-ly.js';
import { apDungTraLoi } from '../src/hoi-y-kien.js';
import { CONG_CU } from '../src/mcp.js';
import { themViec } from '../src/viec.js';
import { catDeSau, cauCat, docViecMo, dongHenDaQua } from '../src/viec-qua-gio.js';

// v: cột của bảng viec; goc: chữ của tin gốc; su_kien, hanh_dong: [loại, lúc, lý do hoặc nguồn].
function moiTruong(...ds) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01'), ('t2', 'T2', '2026-01-01')");
  ds.forEach(({ goc, su_kien: suKien = [], hanh_dong: hanhDong = [], ...v }, i) => {
    const cot = { id: i + 1, to_chuc_id: 't', tieu_de: 'Họp giao ban', trang_thai: 'mo', han_ngay: '2026-12-14', nguon: 'zalo', tao_luc: '2026-12-01T00:00:00.000Z', cap_nhat_luc: 'x', tin_nhan_id: goc ? i + 1 : null, ...v };
    db.prepare(`INSERT INTO viec (${Object.keys(cot)}) VALUES (${Object.keys(cot).map(() => '?')})`).run(...Object.values(cot));
    if (goc) db.prepare("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (?, 't', 'zalo', ?, ?, 'x', 'x')").run(i + 1, `g${i}`, goc);
    for (const [loai, luc, lyDo] of suKien) db.prepare('INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc, ly_do) VALUES (?, ?, ?, ?, ?)').run(cot.to_chuc_id, i + 1, loai, luc, lyDo ?? null);
    for (const [nguon, luc, lyDo] of hanhDong) db.prepare("INSERT INTO nhat_ky_hanh_dong (to_chuc_id, viec_id, nguon, loai, luc, ly_do) VALUES (?, ?, ?, 'thu', ?, ?)").run(cot.to_chuc_id, i + 1, nguon, luc, lyDo ?? null);
  });
  const env = { CSDL: d1(db) };
  return { db, env, doc: (cot, id) => db.prepare(`SELECT ${cot} AS x FROM viec WHERE id = ?`).get(id).x, mo: () => db.prepare("SELECT id FROM viec WHERE trang_thai = 'mo' ORDER BY id").all().map((r) => r.id) };
}
const vn = (ngay, gio) => new Date(`${ngay}T${gio}:00+07:00`).toISOString();

test('tự đóng cuộc hẹn đúng 3 giờ sau giờ hẹn; hẹn theo buổi thì 3 giờ sau khi hết buổi', async () => {
  const m = moiTruong({ gio_hen: '09:00' }, { buoi: 'sang' }, { buoi: 'chieu', tieu_de: 'Gặp anh Bình' }, { nguon: 'lich', tieu_de: 'Bảo vệ luận văn', gio_hen: '10:00' }, { nguon: 'lich_tlu', tieu_de: 'Ngày hội việc làm' });
  for (const [ngay, gio, con] of [['2026-12-14', '12:00', [1, 2, 3, 4, 5]], ['2026-12-14', '12:01', [2, 3, 4, 5]], ['2026-12-14', '13:01', [2, 3, 5]], ['2026-12-14', '15:00', [2, 3, 5]], ['2026-12-14', '15:01', [3, 5]],
    ['2026-12-14', '20:01', [5]], ['2026-12-14', '23:00', [5]], ['2026-12-15', '08:00', []]]) {
    await dongHenDaQua(m.env, 't', vn(ngay, gio));
    assert.deepEqual(m.mo(), con, `${gio} ngày ${ngay}`);
  }
});

test('đóng ở đúng ngày giờ hẹn thật, giữ hạn, ghi lịch sử loại dong_hen và báo Google Tasks', async () => {
  const m = moiTruong({ gio_hen: '09:00', google_task_id: 'g1' }, { buoi: 'sang' }, { nguon: 'lich', tieu_de: 'Bảo vệ luận văn' }, { gio_hen: '08:00', tao_luc: vn('2026-12-14', '08:40') });
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-15', '08:00')), 4);
  assert.deepEqual([1, 2, 3, 4].map((id) => m.doc('xong_luc', id)), [vn('2026-12-14', '09:00'), vn('2026-12-14', '12:00'), vn('2026-12-14', '17:00'), vn('2026-12-14', '08:40')], 'không đóng trước lúc việc được tạo');
  assert.deepEqual([1, 2, 3, 4].map((id) => m.doc("trang_thai || ' ' || han_ngay", id)), Array(4).fill('xong 2026-12-14'));
  assert.equal(m.doc('google_task_xong', 1), 0, 'lượt đồng bộ sau tự ghi xong bên Tasks');
  assert.deepEqual(m.db.prepare('SELECT viec_id, loai, luc FROM viec_su_kien ORDER BY viec_id').all().map((r) => ({ ...r })), [1, 2, 3, 4].map((id) => ({ viec_id: id, loai: 'dong_hen', luc: vn('2026-12-15', '08:00') })));
  assert.equal(m.db.prepare('SELECT COUNT(*) AS n FROM nhat_ky_hanh_dong').get().n, 0, 'không phải hành động của người dùng');
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-15', '08:00')), 0, 'chạy lại không ghi thêm');
});

test('không tự đóng: việc phải làm, việc con, việc giao còn hẹn hỏi, hạn chót, việc tạo sau giờ hẹn, việc của tổ chức khác', async () => {
  const m = moiTruong(
    { tieu_de: 'Nộp báo cáo quý', gio_hen: '09:00' }, { viec_cha_id: 99, gio_hen: '09:00' }, { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-16', gio_hen: '09:00' }, { gio_hen: null }, { nhom: 'claude_chuan_bi', gio_hen: '09:00' },
    { tieu_de: 'Gặp cô Hoa', gio_hen: '15:00', goc: 'Anh gặp cô Hoa trước 15h nhé' }, { gio_hen: '09:00', tao_luc: vn('2026-12-14', '14:00') }, { gio_hen: '09:00', to_chuc_id: 't2' }, { gio_hen: '09:00', trang_thai: 'huy' },
  );
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-20', '08:00')), 0);
  assert.deepEqual(m.mo(), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(m.doc('trang_thai', 9), 'huy');
});

test('sự kiện Lịch vào máy muộn hơn 3 giờ sau giờ hẹn vẫn tự đóng, vì ngày giờ trên Lịch là thật; việc đọc từ tin tạo muộn thì không', async () => {
  const muon = { gio_hen: '09:00', tao_luc: vn('2026-12-14', '15:00') };
  const m = moiTruong({ ...muon, nguon: 'lich' }, { ...muon, nguon: 'lich_tlu', tieu_de: 'Bảo vệ luận văn' }, { nguon: 'lich_tlu', tieu_de: 'Ngày hội việc làm', tao_luc: vn('2026-12-15', '10:00') }, muon);
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-15', '23:00')), 3);
  assert.deepEqual(m.mo(), [4]);
  assert.equal(m.doc('xong_luc', 1), muon.tao_luc);
});

test('giờ hoặc ngày sai dạng trong dữ liệu cũ: chỉ bỏ qua đúng việc đó, cuộc hẹn khác cùng lượt vẫn đóng', async () => {
  const m = moiTruong(...['9:00', '9h', '25:00', '09:00:00'].map((gio) => ({ gio_hen: gio })), { gio_hen: '09:00', han_ngay: '2026-12-1' }, { gio_hen: '09:00', han_ngay: '2026-11-31' }, { gio_hen: '09:00' });
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-20', '08:00')), 1);
  assert.deepEqual(m.mo(), [1, 2, 3, 4, 5, 6]);
});

test('mở lại sau giờ hẹn rồi chạy ba lượt vẫn mở; dời sang ngày mới thì hết giờ mới lại đóng', async () => {
  const m = moiTruong({ gio_hen: '09:00', su_kien: [['mo_lai', vn('2026-12-14', '14:00')]] }, { gio_hen: '15:00', su_kien: [['mo_lai', vn('2026-12-14', '12:00')]] });
  for (const [ngay, gio] of [['2026-12-14', '23:00'], ['2026-12-15', '08:00'], ['2026-12-15', '17:00']]) await dongHenDaQua(m.env, 't', vn(ngay, gio));
  assert.deepEqual(m.mo(), [1], 'mở lại trước giờ hẹn thì vẫn đóng như thường');
  m.db.exec("UPDATE viec SET han_ngay = '2026-12-16' WHERE id = 1");
  await dongHenDaQua(m.env, 't', vn('2026-12-16', '12:01'));
  assert.deepEqual(m.mo(), []);
});

// ---- Cuộc hẹn máy đã đóng mà có ngày giờ mới ----
const dongHo = (t, ngay, gio) => { t.mock.timers.reset(); t.mock.timers.enable({ apis: ['Date'], now: Date.parse(vn(ngay, gio)) }); };
const goiApi = async (m, duong, method, than, tc = 't') => {
  const url = new URL(`https://plan.vi-du.vn${duong}`);
  const r = await xuLyViec(new Request(url, { method, ...(than && { body: JSON.stringify(than) }) }), m.env, { to_chuc: { id: tc, vai_tro: 'chu' } }, url);
  return { ma: r.status, du: await r.json() };
};
const sua = (m, id, than, tc) => goiApi(m, `/api/viec/${id}`, 'PATCH', than, tc);
const xem = (m, id = 1) => Object.values(m.db.prepare('SELECT trang_thai, han_ngay, gio_hen, buoi FROM viec WHERE id = ?').get(id));
const lichSu = (m, id = 1) => m.db.prepare('SELECT loai FROM viec_su_kien WHERE viec_id = ? ORDER BY id').all(id).map((r) => r.loai);
// Cuộc họp 9h ngày 14/12, máy đã đóng ở lượt 17h.
async function mayDong(v = {}) {
  const m = moiTruong({ gio_hen: '09:00', ...v });
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-14', '17:00')), 1);
  return m;
}

test('sửa ngày giờ của cuộc hẹn máy đã đóng: lúc mới chưa qua thì mở lại; lúc mới đã qua, hoặc chỉ sửa tên, ghi chú, thì vẫn đóng', async (t) => {
  dongHo(t, '2026-12-14', '17:40');
  for (const [than, con, v] of [
    [{ han_ngay: '2026-12-21' }, ['mo', '2026-12-21', '09:00', null]],
    [{ gio_hen: '19:30' }, ['mo', '2026-12-14', '19:30', null]],
    [{ han_ngay: '2026-12-15', gio_hen: null, buoi: 'sang' }, ['mo', '2026-12-15', null, 'sang']],
    [{ buoi: 'ca_ngay' }, ['mo', '2026-12-14', null, 'ca_ngay'], { gio_hen: null, buoi: 'sang' }],
    [{ tieu_de: 'Họp giao ban', ghi_chu: null, han_ngay: '2026-12-21', gio_hen: '14:00', buoi: null }, ['mo', '2026-12-21', '14:00', null]], // ngăn sửa việc gửi đủ các ô
    [{ han_ngay: null, gio_hen: null, buoi: null }, ['mo', null, null, null]],
    [{ han_ngay: '2026-12-13' }, ['xong', '2026-12-13', '09:00', null]],
    [{ gio_hen: '10:30' }, ['xong', '2026-12-14', '10:30', null]],
    [{ tieu_de: 'Họp giao ban tháng 12', ghi_chu: 'Phòng 302' }, ['xong', '2026-12-14', '09:00', null]],
    [{ han_ngay: '2026-12-14', gio_hen: '09:00', buoi: null, ghi_chu: 'Phòng 302' }, ['xong', '2026-12-14', '09:00', null]],
  ]) {
    const m = await mayDong(v);
    assert.equal((await sua(m, 1, than)).ma, 200);
    assert.deepEqual(xem(m), con, JSON.stringify(than));
    assert.equal(m.doc('xong_luc', 1), con[0] === 'mo' ? null : vn('2026-12-14', '09:00'), JSON.stringify(than));
    assert.equal(lichSu(m).includes('mo_lai_hen'), con[0] === 'mo', 'lịch sử nói rõ máy đã mở lại');
  }
  // Qua MCP cũng vậy; việc của tổ chức khác thì không đụng.
  const m = await mayDong();
  assert.equal((await sua(m, 1, { han_ngay: '2026-12-21' }, 't2')).ma, 404);
  assert.deepEqual(xem(m), ['xong', '2026-12-14', '09:00', null]);
  assert.deepEqual(await CONG_CU.find((c) => c.name === 'sonicplan_sua_viec').chay(m.env, 't', { id: 1, han_ngay: '2026-12-21' }), { id: 1, da_sua: ['han_ngay'] });
  assert.deepEqual(xem(m), ['mo', '2026-12-21', '09:00', null]);
});

test('người dùng tự bấm xong thì sửa ngày giờ không mở lại, kể cả khi trước đó máy đã đóng một lần', async (t) => {
  dongHo(t, '2026-12-14', '17:40');
  const tuXong = moiTruong({ gio_hen: '19:30' });
  await sua(tuXong, 1, { trang_thai: 'xong' });
  const lanHai = await mayDong();
  for (const trangThai of ['mo', 'xong']) await sua(lanHai, 1, { trang_thai: trangThai });
  const huy = await mayDong();
  await sua(huy, 1, { trang_thai: 'huy' });
  for (const [m, con] of [[tuXong, 'xong'], [lanHai, 'xong'], [huy, 'huy']]) {
    await sua(m, 1, { han_ngay: '2026-12-21' });
    assert.deepEqual(xem(m).slice(0, 2), [con, '2026-12-21']);
  }
  // Đổi ngày và bấm xong trong cùng một lần lưu là người dùng nói rõ đã xong.
  const cungLuc = await mayDong();
  await sua(cungLuc, 1, { han_ngay: '2026-12-21', trang_thai: 'xong' });
  await sua(cungLuc, 1, { tieu_de: 'Họp giao ban tháng 12' }); // không đổi ngày giờ thì không xét lại
  assert.equal(xem(cungLuc)[0], 'xong');
});

test('cuộc hẹn máy mở lại thì hết giờ mới vẫn tự đóng, kể cả khi giờ mới vừa bắt đầu lúc sửa', async (t) => {
  dongHo(t, '2026-12-14', '17:40');
  const m = await mayDong();
  await sua(m, 1, { gio_hen: '17:30' });
  assert.equal(xem(m)[0], 'mo');
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-14', '20:30')), 0);
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-14', '20:31')), 1);
  assert.deepEqual(lichSu(m), ['dong_hen', 'mo_lai_hen', 'dong_hen']);
});

test('bấm Gộp khi máy đã đóng cuộc hẹn cũ: ngày giờ mới chuyển sang cuộc cũ và mở lại; Hoàn tác thì cuộc cũ đóng như trước', async (t) => {
  dongHo(t, '2026-12-12', '08:00');
  const m = moiTruong();
  m.db.exec('DELETE FROM viec');
  const cu = await themViec(m.env, 't', { tieu_de: 'Gặp chị Lan bàn khung Kho sách mới', han_ngay: '2026-12-14', gio_hen: '09:00' });
  dongHo(t, '2026-12-14', '08:30'); // tin dời lịch, tên hơi khác nên thành việc mới kèm cờ nghi trùng
  const moi = await themViec(m.env, 't', { tieu_de: 'Gặp chị Lan bàn danh mục Kho sách mới', han_ngay: '2026-12-21', gio_hen: '10:00' });
  assert.ok(moi.nghi_trung && moi.id !== cu.id);
  assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-14', '17:00')), 1);
  dongHo(t, '2026-12-14', '20:00');
  const { ma, du } = await goiApi(m, `/api/viec/${moi.id}/gop`, 'POST');
  assert.equal(ma, 200);
  assert.deepEqual([xem(m, cu.id), xem(m, moi.id)[0]], [['mo', '2026-12-21', '10:00', null], 'huy'], 'cuộc hẹn ngày 21 còn đúng một việc đang mở');
  // Hai lệnh trang web gửi khi bấm Hoàn tác.
  await sua(m, moi.id, { trang_thai: 'mo' });
  await sua(m, cu.id, du.truoc);
  assert.deepEqual([xem(m, cu.id), xem(m, moi.id)], [['xong', '2026-12-14', '09:00', null], ['mo', '2026-12-21', '10:00', null]]);
  assert.equal(m.doc('xong_luc', cu.id), vn('2026-12-14', '09:00'));
  assert.equal(lichSu(m, cu.id).at(-1), 'dong_hen', 'vẫn là máy đóng, nên sự kiện trên Lịch Google được giữ và gộp lại lần nữa vẫn được');
  assert.equal((await goiApi(m, `/api/viec/${moi.id}/gop`, 'POST')).ma, 200);
  assert.deepEqual([xem(m, cu.id), xem(m, moi.id)[0]], [['mo', '2026-12-21', '10:00', null], 'huy']);
});

test('dời cuộc họp cũ sang hôm nay khi giờ cũ đã qua là còn việc phải làm nên mở lại; Hoàn tác, hay sửa về ngày đã họp, thì máy đóng như trước', async (t) => {
  dongHo(t, '2026-12-15', '10:30');
  for (const ngay of ['2026-12-15', '2026-12-16']) { // Đổi hạn > Hôm nay hoặc Ngày mai: chỉ gửi ngày, giờ cũ 9h còn nguyên
    const m = await mayDong();
    await sua(m, 1, { han_ngay: ngay });
    assert.deepEqual(xem(m), ['mo', ngay, '09:00', null]);
    assert.equal((await docViecMo(m.env, 't', vn('2026-12-15', '10:31'))).length, 1, 'vẫn hiện trong danh sách');
    assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-15', '23:00')), 0);
    await sua(m, 1, { han_ngay: '2026-12-14', de_sau: false });
    assert.deepEqual([...xem(m), m.doc('xong_luc', 1)], ['xong', '2026-12-14', '09:00', null, vn('2026-12-14', '09:00')], ngay);
    assert.deepEqual(lichSu(m), ['dong_hen', 'sua_han', 'mo_lai_hen', 'sua_han', 'dong_hen']);
  }
  // Lùi ngày không làm việc tự đóng khi người dùng đã tự mở lại, kể cả mở lại từ Đã hủy, hoặc việc nay là một việc phải làm.
  for (const giua of [{ trang_thai: 'mo' }, { trang_thai: 'huy' }, { tieu_de: 'Nộp báo cáo quý' }]) {
    const m = await mayDong();
    if (giua.trang_thai !== 'mo') await sua(m, 1, { han_ngay: '2026-12-16' });
    await sua(m, 1, giua);
    await sua(m, 1, giua.trang_thai === 'huy' ? { trang_thai: 'mo' } : { han_ngay: '2026-12-16' });
    await sua(m, 1, { han_ngay: '2026-12-14' });
    assert.deepEqual(xem(m).slice(0, 2), ['mo', '2026-12-14'], JSON.stringify(giua));
  }
  // Sửa cho đúng ngày đã họp, muộn hơn ngày cũ nhưng cũng đã qua, thì vẫn đóng.
  dongHo(t, '2026-12-17', '10:30');
  const daHop = await mayDong();
  await sua(daHop, 1, { han_ngay: '2026-12-15' });
  assert.deepEqual(xem(daHop).slice(0, 2), ['xong', '2026-12-15']);
});

test('đã kéo cuộc họp cũ sang hôm nay thì sửa tiếp ngày giờ vẫn mở; kéo nhầm về hôm trước rồi Hoàn tác thì vẫn đóng; đang họp mà sửa giờ thì chưa đóng', async (t) => {
  dongHo(t, '2026-12-15', '14:00');
  for (const tiep of [[{ han_ngay: '2026-12-16' }, { han_ngay: '2026-12-15', de_sau: false }], [{ gio_hen: '08:30' }], [{ gio_hen: null, buoi: 'sang' }]]) {
    const m = await mayDong();
    await sua(m, 1, { han_ngay: '2026-12-15' });
    for (const o of tiep) await sua(m, 1, o);
    assert.deepEqual(xem(m).slice(0, 2), ['mo', '2026-12-15'], JSON.stringify(tiep));
  }
  dongHo(t, '2026-12-14', '17:30');
  const nham = await mayDong({ gio_hen: '06:30' });
  await sua(nham, 1, { han_ngay: '2026-12-13' });
  await sua(nham, 1, { han_ngay: '2026-12-14', de_sau: false });
  assert.deepEqual(xem(nham).slice(0, 2), ['xong', '2026-12-14']);
  const dangHop = await mayDong();
  await sua(dangHop, 1, { han_ngay: '2026-12-16', gio_hen: '14:00' });
  dongHo(t, '2026-12-16', '14:40');
  await sua(dangHop, 1, { gio_hen: '14:05' });
  assert.deepEqual(xem(dangHop).slice(0, 3), ['mo', '2026-12-16', '14:05']);
});

test('bấm Gộp mà ngày giờ mới cũng đã qua: cuộc họp nhận ngày giờ mới nhưng vẫn là đã qua', async (t) => {
  dongHo(t, '2026-12-14', '20:00');
  const m = await mayDong();
  const moi = await themViec(m.env, 't', { tieu_de: 'Họp giao ban khoa', han_ngay: '2026-12-15', gio_hen: '09:00' });
  m.db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', ?, 'nghi_trung', 'Có thể trùng việc #1', 'x')").run(moi.id);
  dongHo(t, '2026-12-15', '10:30');
  assert.equal((await goiApi(m, `/api/viec/${moi.id}/gop`, 'POST')).ma, 200);
  assert.deepEqual([xem(m), xem(m, moi.id)[0]], [['xong', '2026-12-15', '09:00', null], 'huy']);
});

test('trả lời ô hỏi giờ, hạn sau khi máy đã đóng theo giờ đoán: mở lại ở lúc thật; lúc thật đã qua hoặc người dùng đã bấm xong thì không', async () => {
  const LUC = vn('2026-12-14', '17:40');
  for (const [loai, luaChon, chiSo, con, viec = {}] of [
    ['gio', ['07:00', '19:00'], 1, ['mo', '2026-12-14', '19:00', null]], ['han', ['2026-12-14', '2026-12-16'], 1, ['mo', '2026-12-16', '07:00', null]],
    ['han', ['2026-12-14', '2026-12-16'], 1, ['mo', '2026-12-16', null, 'chieu'], { gio_hen: null, buoi: 'chieu', han_ngay: '2026-12-13' }],
    ['gio', ['07:00', '10:00'], 1, ['xong', '2026-12-14', '10:00', null]], ['gio', ['07:00', '19:00'], 0, ['xong', '2026-12-14', '07:00', null]],
    ['gio', ['07:00', '19:00'], 1, ['xong', '2026-12-14', '07:00', null], { su_kien: [['xong', vn('2026-12-14', '17:30')]] }],
  ]) {
    const m = await mayDong({ gio_hen: '07:00', ...viec, su_kien: [] });
    for (const [l, luc] of viec.su_kien || []) m.db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc) VALUES ('t', 1, ?, ?)").run(l, luc);
    m.db.prepare("INSERT INTO cau_hoi_ai (id, to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES (1, 't', 1, ?, 'Họp sáng hay tối?', ?, 'cho', ?)").run(loai, JSON.stringify(luaChon), vn('2026-12-13', '20:00'));
    assert.ok((await apDungTraLoi(m.env, 't', 1, { chi_so: chiSo }, LUC)).thongbao);
    assert.deepEqual(xem(m), con, `${loai} ${luaChon[chiSo]}`);
  }
});

test('duyệt đề xuất đặt giờ, dời hạn sau khi máy đã đóng cuộc hẹn: mở lại ở ngày giờ mới; người dùng đã bấm xong thì báo việc không còn mở', async () => {
  const LUC = vn('2026-12-14', '18:00');
  const duyet = async (m, loai, duLieu) => {
    m.db.prepare("INSERT INTO de_xuat_tro_ly (id, to_chuc_id, loai, tieu_de, du_lieu, khoa, tao_luc) VALUES (1, 't', ?, 'T', ?, 'k', ?)").run(loai, JSON.stringify({ viec_id: 1, ...duLieu }), vn('2026-12-14', '08:00'));
    const r = await duyetDeXuat(m.env, 't', 1, {}, LUC);
    return r.ok ? 200 : r.ma;
  };
  for (const [loai, duLieu, ma, con] of [
    ['dat_lich', { ngay: '2026-12-21', gio: '14:00' }, 200, ['mo', '2026-12-21', '14:00', null]],
    ['doi_han', { han_moi: '2026-12-21' }, 200, ['mo', '2026-12-21', '09:00', null]],
    ['dat_lich', { ngay: '2026-12-14', gio: '17:45' }, 422, ['xong', '2026-12-14', '09:00', null]], // vừa bắt đầu: báo giờ đã qua, không mở lại nửa chừng
    ['doi_han', { han_moi: '2026-12-14' }, 422, ['xong', '2026-12-14', '09:00', null]],
  ]) {
    const m = await mayDong();
    assert.equal(await duyet(m, loai, duLieu), ma);
    assert.deepEqual(xem(m), con, `${loai} ${JSON.stringify(duLieu)}`);
    assert.deepEqual(m.db.prepare('SELECT loai FROM nhat_ky_hanh_dong WHERE viec_id = 1').all().map((r) => r.loai), ma === 200 ? [`de_xuat_${loai}`] : []);
  }
  for (const [loai, duLieu] of [['dat_lich', { ngay: '2026-12-21', gio: '14:00' }], ['doi_han', { han_moi: '2026-12-21' }]]) {
    const m = await mayDong();
    m.db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc) VALUES ('t', 1, 'xong', 'x')");
    assert.equal(await duyet(m, loai, duLieu), 422);
    assert.deepEqual(xem(m), ['xong', '2026-12-14', '09:00', null]);
  }
});

test('người dùng đổi ngày, giờ, buổi đúng lúc máy đang đóng: việc vẫn mở ở lúc mới, lịch sử không ghi là đã đóng', async (t) => {
  dongHo(t, '2026-12-14', '17:00');
  for (const [v, than] of [[{ gio_hen: '09:00' }, { han_ngay: '2026-12-21' }], [{ gio_hen: '09:00' }, { gio_hen: '19:30' }], [{ buoi: 'sang' }, { buoi: 'chieu' }]]) {
    const m = moiTruong(v, { gio_hen: '08:00' });
    const { batch } = m.env.CSDL;
    m.env.CSDL.batch = async (cau) => { m.env.CSDL.batch = batch; await sua(m, 1, than); return batch(cau); }; // máy đọc xong, chưa kịp ghi
    assert.equal(await dongHenDaQua(m.env, 't', vn('2026-12-14', '17:00')), 1, 'số đếm là số việc đóng thật');
    assert.deepEqual(xem(m), Object.values({ trang_thai: 'mo', han_ngay: '2026-12-14', gio_hen: null, buoi: null, ...v, ...than }), JSON.stringify(than));
    assert.deepEqual([lichSu(m).includes('dong_hen'), m.mo()], [false, [1]]);
  }
});

// ---- Để sau ----
const DEM = vn('2026-12-22', '23:00'); // hạn 14/12 là trễ 8 ngày
const CU = vn('2026-12-14', '10:00');
const MOI = vn('2026-12-18', '10:00');
const nop = (o = {}) => ({ tieu_de: 'Nộp báo cáo quý', ...o });

test('trễ quá 7 ngày mà không ai động tới thì vào Để sau: vẫn mở, giữ hạn, ghi lịch sử', async () => {
  const m = moiTruong(nop(), nop({ han_ngay: '2026-12-15' }), nop({ han_ngay: null }), nop({ trang_thai: 'xong' }), nop({ to_chuc_id: 't2' }));
  assert.equal(await catDeSau(m.env, 't', DEM), 1);
  assert.deepEqual([1, 2, 3, 4, 5].map((id) => m.doc('de_sau_luc', id)), [DEM, null, null, null, null], 'trễ đúng 7 ngày thì chưa cất');
  assert.equal(m.doc("trang_thai || ' ' || han_ngay", 1), 'mo 2026-12-14');
  assert.deepEqual(m.db.prepare('SELECT viec_id, loai FROM viec_su_kien').all().map((r) => ({ ...r })), [{ viec_id: 1, loai: 'de_sau' }]);
  assert.equal(await catDeSau(m.env, 't', vn('2026-12-22', '23:30')), 0);
  assert.equal(m.doc('de_sau_luc', 1), DEM, 'giữ lúc cất đầu tiên');
});

test('không cất: việc có sao, việc giao còn hẹn hỏi, việc mới tạo, việc đang làm dở, việc có người động tới trong 7 ngày', async () => {
  const giu = [
    nop({ sao: 1 }), nop({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-25' }), nop({ tao_luc: MOI }), nop({ bat_dau_luc: MOI }),
    nop({ hanh_dong: [['telegram', MOI]] }), nop({ hanh_dong: [['web', MOI]] }),
    ...['sua_han', 'doi_du_an', 'mo_lai', 'tien_do', 'doi_han', 'tin_trung', 'giao'].map((loai) => nop({ su_kien: [[loai, MOI]] })),
  ];
  const cat = [
    nop({ giao_cho: 'Lan' }), nop({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-12', hoi_lai_nhac: '2026-12-13' }), nop({ bat_dau_luc: CU }),
    nop({ hanh_dong: [['telegram', CU], ['web', CU], ['he_thong', MOI], ['web', MOI, '[Sửa dữ liệu] Trả hạn thật']] }),
    nop({ su_kien: [['sua_han', CU], ['tao', MOI], ['nghi_trung', MOI], ['de_sau', MOI], ['sua_han', MOI, '[Sửa dữ liệu] Trả hạn thật']] }),
  ];
  const m = moiTruong(...giu, ...cat);
  m.db.exec("INSERT INTO nhat_ky_hanh_dong (to_chuc_id, viec_id, nguon, loai, luc) VALUES ('t', NULL, 'web', 'web_sap_xep', '2026-12-20T00:00:00.000Z')"); // hành động không gắn việc nào
  assert.equal(await catDeSau(m.env, 't', DEM), cat.length);
  assert.deepEqual(m.db.prepare('SELECT id FROM viec WHERE de_sau_luc IS NOT NULL ORDER BY id').all().map((r) => r.id), cat.map((_, i) => giu.length + i + 1));
});

test('việc rời Để sau khi có người động tới: đổi hạn, trạng thái, gắn sao, hẹn hỏi lại, bắt đầu làm; sửa ghi chú, dự án thì ở lại', () => {
  for (const [gan, con] of [["han_ngay = '2026-12-28'", false], ['han_ngay = NULL', false], ["trang_thai = 'xong'", false], ["trang_thai = 'huy'", false], ['sao = 1', false],
    ["giao_cho = 'Lan', hoi_lai_ngay = '2026-12-25'", false], [`bat_dau_luc = '${MOI}'`, false], ['sao = 0', true], ['hoi_lai_ngay = NULL, bat_dau_luc = NULL', true],
    ["han_ngay = '2026-12-14', trang_thai = 'mo'", true], ["ghi_chu = 'x', du_an_id = 3, uu_tien = 'cao', cap_nhat_luc = 'y'", true]]) {
    const m = moiTruong(nop({ de_sau_luc: DEM }));
    m.db.exec(`UPDATE viec SET ${gan} WHERE id = 1`);
    assert.equal(m.doc('de_sau_luc', 1), con ? DEM : null, gan);
  }
  const m = moiTruong(nop());
  m.db.exec(`UPDATE viec SET de_sau_luc = '${DEM}', han_ngay = '2026-12-16' WHERE id = 1`);
  assert.equal(m.doc('de_sau_luc', 1), DEM, 'cất và sửa hạn trong cùng một lần lưu thì vẫn cất');
});

test('có tin nhắc tới việc trong Để sau thì việc trở lại danh sách hằng ngày; việc khác và tổ chức khác không đổi', () => {
  for (const [loai, con] of [['tin_trung', false], ['doi_han', false], ['tien_do', false], ['nghi_trung', true], ['doi_du_an', true]]) {
    const m = moiTruong(nop({ de_sau_luc: DEM, su_kien: [[loai, MOI]] }), nop({ de_sau_luc: DEM }));
    assert.deepEqual([m.doc('de_sau_luc', 1), m.doc('de_sau_luc', 2)], [con ? DEM : null, DEM], loai);
  }
  const m = moiTruong(nop({ de_sau_luc: DEM, to_chuc_id: 't2' }));
  m.db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc) VALUES ('t', 1, 'tin_trung', 'x')");
  assert.equal(m.doc('de_sau_luc', 1), DEM);
});

// Việc chưa có hạn (PM chọn 27/12/2026): 30 ngày không ai động tới thì vào Để sau. Lượt dọn 22/12 nên mốc 30 ngày là 22/11.
const [TRUOC_MOC, SAU_MOC] = [vn('2026-11-21', '10:00'), vn('2026-11-23', '10:00')];
const khongHan = (o = {}) => nop({ han_ngay: null, tao_luc: TRUOC_MOC, ...o });

test('việc chưa có hạn: 31 ngày không ai động tới thì vào Để sau, 29 ngày thì chưa; vẫn mở, ghi lịch sử', async () => {
  const m = moiTruong(khongHan(), khongHan({ tao_luc: SAU_MOC }), khongHan({ trang_thai: 'xong' }), khongHan({ to_chuc_id: 't2' }));
  assert.equal(await catDeSau(m.env, 't', DEM), 1);
  assert.deepEqual([1, 2, 3, 4].map((id) => m.doc('de_sau_luc', id)), [DEM, null, null, null]);
  assert.deepEqual([m.doc('trang_thai', 1), m.doc('han_ngay', 1)], ['mo', null]);
  assert.deepEqual(m.db.prepare('SELECT viec_id, loai FROM viec_su_kien').all().map((r) => ({ ...r })), [{ viec_id: 1, loai: 'de_sau' }]);
});

test('việc chưa có hạn không bị cất khi trong 30 ngày có người mở xem, bấm, sửa hay có tin nhắc; việc có sao, việc đang làm, việc giao còn hẹn hỏi cũng vậy', async () => {
  const giu = [
    khongHan({ sao: 1 }), khongHan({ bat_dau_luc: SAU_MOC }), khongHan({ giao_cho: 'Lan', hoi_lai_ngay: '2026-12-25' }),
    khongHan({ hanh_dong: [['web', SAU_MOC]] }), khongHan({ hanh_dong: [['telegram', SAU_MOC]] }), khongHan({ su_kien: [['tin_trung', SAU_MOC]] }), khongHan({ su_kien: [['dua_ve', SAU_MOC]] }),
  ];
  const cat = [khongHan({ hanh_dong: [['web', TRUOC_MOC], ['web', SAU_MOC, '[Sửa dữ liệu] Chuyển dự án']] }), khongHan({ su_kien: [['doi_du_an', SAU_MOC, '[Sửa dữ liệu] Chuyển dự án']] })];
  const m = moiTruong(...giu, ...cat);
  assert.equal(await catDeSau(m.env, 't', DEM), cat.length);
  assert.deepEqual(m.db.prepare('SELECT id FROM viec WHERE de_sau_luc IS NOT NULL ORDER BY id').all().map((r) => r.id), cat.map((_, i) => giu.length + i + 1));
});

test('việc chưa có hạn: việc con theo việc cha, còn việc cha thì chờ việc con có hạn hoặc mới thêm', async () => {
  const con = (cha, o) => khongHan({ viec_cha_id: cha, ...o });
  const m = moiTruong(
    khongHan(), con(1), // 1, 2: cả hai đều để lâu: cha đi trước, lượt sau con theo
    khongHan(), con(3, { han_ngay: '2027-01-10' }), // 3, 4: con còn hạn phía trước
    khongHan(), con(5, { tao_luc: SAU_MOC }), // 5, 6: con mới thêm
    khongHan({ sao: 1 }), con(7), // 7, 8: cha còn trong danh sách hằng ngày
    khongHan({ trang_thai: 'xong' }), con(9), // 9, 10: cha đã đóng mà còn sót việc con
    khongHan(), con(11, { han_ngay: '2027-01-10', trang_thai: 'xong' }), // 11, 12: việc con có hạn đã xong
    khongHan(), con(13, { han_ngay: '2027-01-10', de_sau_luc: CU }), // 13, 14: việc con có hạn đang ở Để sau
  );
  const daCat = () => m.db.prepare('SELECT id FROM viec WHERE de_sau_luc IS NOT NULL ORDER BY id').all().map((r) => r.id);
  await catDeSau(m.env, 't', DEM);
  assert.deepEqual(daCat(), [1, 10, 11, 13, 14]);
  await catDeSau(m.env, 't', vn('2026-12-23', '08:00'));
  assert.deepEqual(daCat(), [1, 2, 10, 11, 13, 14]);
});

test('việc vừa được đóng hay cất xong đúng lúc máy đang dọn thì câu cất không ghi gì thêm', async () => {
  const m = moiTruong(khongHan({ trang_thai: 'xong' }), khongHan({ trang_thai: 'huy' }), khongHan({ de_sau_luc: CU }), khongHan());
  for (const id of [1, 2, 3, 4]) await m.env.CSDL.batch(cauCat(m.env, 't', id, DEM));
  await m.env.CSDL.batch(cauCat(m.env, 't2', 4, vn('2026-12-23', '08:00')));
  assert.deepEqual([1, 2, 3, 4].map((id) => m.doc('de_sau_luc', id)), [null, null, CU, DEM]);
  assert.deepEqual(m.db.prepare("SELECT viec_id FROM viec_su_kien WHERE loai = 'de_sau'").all().map((r) => r.viec_id), [4]);
});
