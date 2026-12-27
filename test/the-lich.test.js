import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungCsdl, d1 } from './csdl-thu.js';
import { xuLyDashboard } from '../src/api/dashboard.js';
import { chuanBoCucDashboard } from '../src/api/tong-quan.js';
import { ngayVN } from '../src/tien-ich.js';
import { cotThu, gomTheoNgay, luoiThang, themNgay, themThang } from '../public/lich-ngay.js';

test('lưới tháng: bắt đầu thứ Hai, phủ hết tháng, đúng hàng của ngày đang chọn', () => {
  const l = luoiThang('2026-12-27');
  assert.deepEqual([l.tu, l.den, l.tuan.length, l.hang, l.thang], ['2026-11-30', '2027-01-03', 5, 3, '2026-12']);
  assert.equal(cotThu('2026-12-27'), 6);
  // Tháng 02/2027 bắt đầu đúng thứ Hai và có 28 ngày: 4 tuần, không thừa hàng nào.
  assert.equal(luoiThang('2027-02-10').tuan.length, 4);
  // Tháng 08/2026 bắt đầu thứ Bảy: 6 tuần, khoảng ngày vẫn nằm trong giới hạn 42 ngày của máy chủ.
  assert.equal(luoiThang('2026-08-15').tuan.length, 6);
  for (let i = 0, d = '2024-01-01'; i < 1500; i++, d = themNgay(d, 1)) {
    const x = luoiThang(d);
    assert.equal(x.tuan[x.hang][cotThu(d)], d);
    assert.ok(x.tuan.length >= 4 && x.tuan.length <= 6);
  }
});

test('sang tháng giữ số ngày, tháng ngắn thì lấy ngày cuối, qua năm đúng', () => {
  assert.equal(themThang('2027-01-31', 1), '2027-02-28');
  assert.equal(themThang('2028-01-31', 1), '2028-02-29');
  assert.equal(themThang('2026-12-15', 1), '2027-01-15');
  assert.equal(themThang('2027-01-15', -1), '2026-12-15');
  assert.equal(themNgay('2026-12-31', 1), '2027-01-01');
});

test('gom việc theo ngày: chỉ đếm việc còn mở, quá hạn chỉ tính ngày đã qua', () => {
  const m = gomTheoNgay([
    { han_ngay: '2026-12-26', trang_thai: 'mo' }, { han_ngay: '2026-12-26', trang_thai: 'xong' },
    { han_ngay: '2026-12-25', trang_thai: 'xong' }, { han_ngay: '2026-12-27', trang_thai: 'mo' },
  ], '2026-12-27');
  assert.deepEqual([m.get('2026-12-26').mo, m.get('2026-12-26').tre, m.get('2026-12-26').ds.length], [1, true, 2]);
  assert.deepEqual([m.get('2026-12-25').mo, m.get('2026-12-25').tre], [0, false]);
  assert.equal(m.get('2026-12-27').tre, false);
});

function dung() {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  const phien = { to_chuc: { id: 'a', vai_tro: 'chu' }, nguoi_dung: { id: 'u' } };
  const goi = (q) => { const url = new URL(`https://x.vn/api/dashboard/lich?${q}`); return xuLyDashboard(new Request(url), env, phien, url); };
  const luc = '2026-12-01T00:00:00Z';
  const them = (o) => {
    const v = { to_chuc_id: 'a', trang_thai: 'mo', tao_luc: luc, cap_nhat_luc: luc, ...o };
    const k = Object.keys(v);
    db.prepare(`INSERT INTO viec(${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...Object.values(v));
  };
  return { db, goi, them, luc };
}

test('API lịch: đúng khoảng ngày, đúng tổ chức, bỏ việc hủy và việc trong Để sau, việc mở trước việc xong', async () => {
  const { goi, them, luc } = dung();
  them({ tieu_de: 'Xong sớm', han_ngay: '2026-12-02', trang_thai: 'xong' });
  them({ tieu_de: 'Không giờ', han_ngay: '2026-12-10' });
  them({ tieu_de: 'Có giờ', han_ngay: '2026-12-10', gio_hen: '09:00' });
  them({ tieu_de: 'Hủy', han_ngay: '2026-12-10', trang_thai: 'huy' });
  them({ tieu_de: 'Để sau', han_ngay: '2026-12-10', de_sau_luc: luc });
  them({ tieu_de: 'Ngoài khoảng', han_ngay: '2027-01-04' });
  them({ tieu_de: 'Không hạn' });
  them({ tieu_de: 'Tổ chức khác', han_ngay: '2026-12-10', to_chuc_id: 'b' });
  const r = await (await goi('tu=2026-11-30&den=2027-01-03')).json();
  assert.deepEqual(r.viec.map((v) => v.tieu_de), ['Có giờ', 'Không giờ', 'Xong sớm']);
  assert.equal(r.hom_nay, ngayVN());
});

test('API lịch: lọc dự án và trả đủ cột cho ngăn sửa việc', async () => {
  const { db, goi, them, luc } = dung();
  db.prepare('INSERT INTO du_an(id,to_chuc_id,ten,tao_luc) VALUES (9,?,?,?)').run('a', 'Dự án', luc);
  them({ tieu_de: 'Của dự án', han_ngay: '2026-12-10', du_an_id: 9, ghi_chu: 'Ghi', buoi: 'sang', mau: '3' });
  them({ tieu_de: 'Lẻ', han_ngay: '2026-12-10' });
  const [v, ...con] = (await (await goi('tu=2026-12-01&den=2026-12-31&du_an=9')).json()).viec;
  assert.equal(con.length, 0);
  assert.deepEqual([v.ghi_chu, v.buoi, v.mau, v.du_an_id, v.du_an_ten], ['Ghi', 'sang', '3', 9, 'Dự án']);
  for (const k of ['gio_hen', 'giao_cho', 'nguon', 'hoi_lai_ngay']) assert.ok(k in v, `thiếu cột ${k}`);
  assert.equal((await (await goi('tu=2026-12-01&den=2026-12-31&du_an=none')).json()).viec[0].tieu_de, 'Lẻ');
});

test('API lịch: việc gắn nhầm dự án của tổ chức khác thì không lộ tên dự án đó', async () => {
  const { db, goi, them, luc } = dung();
  db.prepare('INSERT INTO du_an(id,to_chuc_id,ten,tao_luc) VALUES (9,?,?,?)').run('b', 'Dự án của tổ chức khác', luc);
  them({ tieu_de: 'Lệch', han_ngay: '2026-12-10', du_an_id: 9 });
  const r = await (await goi('tu=2026-12-01&den=2026-12-31')).json();
  assert.deepEqual(r.viec.map((v) => [v.tieu_de, v.du_an_ten]), [['Lệch', null]]);
});

test('API lịch: từ chối ngày sai, khoảng ngược, khoảng quá 42 ngày và dự án sai', async () => {
  const { goi } = dung();
  assert.equal((await goi('tu=2026-08-01&den=2026-09-11')).status, 200); // đúng 42 ngày
  for (const q of ['', 'tu=2026-12-01', 'tu=2026-02-30&den=2026-03-10', 'tu=2026-12-10&den=2026-12-01', 'tu=2026-08-01&den=2026-09-12', 'tu=2026-12-01&den=2026-12-31&du_an=1%20OR%201']) assert.equal((await goi(q)).status, 400, q);
});

test('bố cục cũ: chưa tự xếp thì theo mặc định mới, đã xếp thì Lịch việc chen sau Việc cần làm, đã ẩn hay dời thì giữ', () => {
  const thuTu = (dashboard) => chuanBoCucDashboard(dashboard && { dashboard }).thu_tu;
  const macDinh = ['viec', 'lich', 'tri-nho', 'su-co', 'van-hanh', 'xu-huong'];
  assert.deepEqual(thuTu(null), macDinh);
  assert.deepEqual(thuTu({ thu_tu: ['viec', 'su-co', 'van-hanh', 'tri-nho', 'xu-huong'] }), macDinh);
  assert.deepEqual(thuTu({ thu_tu: ['tri-nho', 'viec', 'su-co', 'van-hanh', 'xu-huong'] }), ['tri-nho', 'viec', 'lich', 'su-co', 'van-hanh', 'xu-huong']);
  assert.deepEqual(thuTu({ thu_tu: ['viec', 'su-co', 'van-hanh', 'tri-nho', 'xu-huong', 'lich'] }).at(-1), 'lich');
  const bc = chuanBoCucDashboard({ dashboard: { thu_tu: macDinh, an: ['lich'], kich_thuoc: { lich: 'vua' } } });
  assert.deepEqual([bc.an, bc.kich_thuoc.lich], [['lich'], 'vua']);
});
