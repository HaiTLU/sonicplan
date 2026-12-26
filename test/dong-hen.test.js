// Tự đóng cuộc hẹn đã diễn ra và cất việc trễ lâu vào Để sau (PM chốt 26/12/2026). Tên việc trong tệp này là tên giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { catDeSau, dongHenDaQua } from '../src/viec-qua-gio.js';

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

test('mở lại sau giờ hẹn rồi chạy ba lượt vẫn mở; dời sang ngày mới thì hết giờ mới lại đóng', async () => {
  const m = moiTruong({ gio_hen: '09:00', su_kien: [['mo_lai', vn('2026-12-14', '14:00')]] }, { gio_hen: '15:00', su_kien: [['mo_lai', vn('2026-12-14', '12:00')]] });
  for (const [ngay, gio] of [['2026-12-14', '23:00'], ['2026-12-15', '08:00'], ['2026-12-15', '17:00']]) await dongHenDaQua(m.env, 't', vn(ngay, gio));
  assert.deepEqual(m.mo(), [1], 'mở lại trước giờ hẹn thì vẫn đóng như thường');
  m.db.exec("UPDATE viec SET han_ngay = '2026-12-16' WHERE id = 1");
  await dongHenDaQua(m.env, 't', vn('2026-12-16', '12:01'));
  assert.deepEqual(m.mo(), []);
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
