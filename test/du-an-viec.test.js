// Ô chọn dự án ở ngăn sửa việc: danh sách chưa tải xong hoặc tải lỗi thì lưu không được làm mất dự án của việc. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ganOChonDuAn } from '../public/trang/du-an-viec.js';

// Ô select giả: đặt giá trị không có trong danh sách thì thành '' như trình duyệt.
function oChon() {
  let gt = '';
  return { ds: [], disabled: false, title: '', get value() { return gt; }, set value(v) { gt = this.ds.some((o) => o.value === v) ? v : ''; } };
}
const h = (ten, o) => o;
const thay = (o, ...tho) => { const con = tho.filter(Boolean); o.ds = con; o.value = con[0]?.value ?? ''; };
const DS = [{ id: 5, ten: 'A' }, { id: 6, ten: 'B' }];
const hen = () => { let duoc; let hong; const p = new Promise((a, b) => { duoc = a; hong = b; }); return { p, duoc, hong }; };
const cho = () => new Promise((r) => setTimeout(r));
const mo = (chon, o) => ganOChonDuAn(chon, { h, thay, ds: [], tai: () => new Promise(() => {}), laSua: true, goc: null, ...o });

test('danh sách chưa tải xong hoặc tải lỗi: sửa việc không gửi du_an_id', async () => {
  const chon = oChon();
  assert.deepEqual(mo(chon, { goc: 5 })(), {});
  assert.equal(chon.disabled, true);
  const t = hen();
  const lay = mo(chon, { goc: 5, tai: () => t.p });
  t.hong(new Error('mất mạng'));
  await cho();
  assert.deepEqual(lay(), {});
});

test('tải xong: giữ dự án cũ, đổi hoặc bỏ dự án thì gửi đúng', async () => {
  const chon = oChon();
  const t = hen();
  const lay = mo(chon, { goc: 5, tai: () => t.p });
  t.duoc(DS);
  await cho();
  assert.equal(chon.disabled, false);
  assert.equal(chon.value, '5');
  assert.deepEqual(lay(), {});
  chon.value = '6';
  assert.deepEqual(lay(), { du_an_id: 6 });
  chon.value = '';
  assert.deepEqual(lay(), { du_an_id: null });
});

test('danh sách cũ thiếu dự án của việc: vẫn giữ dự án', () => {
  const chon = oChon();
  const lay = mo(chon, { goc: 9, ds: DS });
  assert.equal(chon.value, '9');
  assert.deepEqual(lay(), {});
});

test('dự án đã ngừng nhận việc: không có trong danh sách chọn, trừ khi việc đang ở đó', () => {
  const ds = [...DS, { id: 7, ten: 'C', ngung_luc: '2026-12-26' }];
  const chon = oChon();
  mo(chon, { goc: 5, ds });
  assert.deepEqual(chon.ds.map((o) => o.text), ['Chưa xếp dự án', 'A', 'B']);
  const lay = mo(chon, { goc: 7, ds });
  assert.deepEqual(chon.ds.map((o) => o.text), ['Chưa xếp dự án', 'A', 'B', 'C (đã ngừng)']);
  assert.equal(chon.value, '7');
  assert.deepEqual(lay(), {});
});

test('mở việc khác trước khi danh sách về: không dính dự án của việc trước', async () => {
  const chon = oChon();
  const t = hen();
  mo(chon, { goc: 5, tai: () => t.p });
  const lay = mo(chon, { goc: 6, ds: DS });
  t.duoc(DS);
  await cho();
  assert.equal(chon.value, '6');
  assert.deepEqual(lay(), {});
});

test('thêm việc: gửi dự án đặt sẵn kể cả khi danh sách chưa tải xong', () => {
  assert.deepEqual(mo(oChon(), { goc: 5, laSua: false })(), { du_an_id: 5 });
  assert.deepEqual(mo(oChon(), { laSua: false, ds: DS })(), { du_an_id: null });
});

test('ngăn sửa việc dùng ô chọn này, không tự đọc du_an_id từ biểu mẫu', () => {
  const ma = readFileSync(new URL('../public/trang/viec.js', import.meta.url), 'utf8');
  assert.match(ma, /layDuAn = ganOChonDuAn\(/);
  assert.match(ma, /Object\.assign\(du, layGiao\(\), layDuAn\(\)\)/);
  assert.doesNotMatch(ma, /du\.du_an_id = formViec/);
});
