import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dungCsdl, d1 } from './csdl-thu.js';
import { xuLyDashboard } from '../src/api/dashboard.js';
import { xuLyHieuSuat } from '../src/hieu-suat.js';
import { ngayVN } from '../src/tien-ich.js';
import { cotThu, themNgay } from '../public/lich-ngay.js';
import { duongNgay, MUC, mucCua, oDen, tongHien, tuanLich, tuanVua } from '../public/lich-nhiet.js';

const phang = (tuan) => tuan.flatMap((t) => t.ngay).filter(Boolean);

test('lịch nhiệt: cột bắt đầu thứ Hai, ô cuối là hôm nay, ngày sau hôm nay để trống', () => {
  const tuan = tuanLich({ hom_nay: '2026-12-30', tu: '2026-11-01', ds: [{ ngay: '2026-12-24', so: 23 }] });
  assert.equal(tuan.length, 12, 'mới có dữ liệu 9 tuần thì vẫn vẽ 12 tuần');
  for (const t of tuan) assert.equal(cotThu(t.dau), 0);
  assert.deepEqual(tuan.at(-1).ngay.map((o) => o && o.ngay), ['2026-12-28', '2026-12-29', '2026-12-30', null, null, null, null]);
  const o = new Map(phang(tuan).map((x) => [x.ngay, x.so]));
  assert.equal(o.get('2026-12-24'), 23);
  assert.equal(o.get('2026-12-25'), 0, 'có dữ liệu mà không xong việc nào');
  assert.equal(o.get('2026-11-01'), 0);
  assert.equal(o.get('2026-10-31'), null, 'trước ngày đầu tiên có việc: chưa có dữ liệu');
});

test('lịch nhiệt: dữ liệu lâu hơn thì nhiều cột hơn, tối đa 26 tuần; qua năm mới vẫn liền ngày', () => {
  assert.equal(tuanLich({ hom_nay: '2027-02-10', tu: '2026-11-01', ds: [] }).length, 16);
  const tuan = tuanLich({ hom_nay: '2027-02-10', tu: '2025-01-01', ds: [] });
  assert.equal(tuan.length, 26);
  phang(tuan).forEach((o, i, ds) => { if (i) assert.equal(o.ngay, themNgay(ds[i - 1].ngay, 1)); });
});

test('lịch nhiệt: khung hẹp thì bỏ tuần cũ, giữ tuần này; số việc ở đầu khối tính theo các tuần đang hiện', () => {
  const tuan = tuanLich({ hom_nay: '2026-12-30', tu: '2026-07-08', ds: [{ ngay: '2026-07-08', so: 5 }, { ngay: '2026-10-12', so: 2 }, { ngay: '2026-12-30', so: 1 }] });
  assert.equal(tuan.length, 26);
  assert.deepEqual(tuanVua(tuan, 1100), tuan);
  assert.deepEqual(tongHien(tuan), { tu: '2026-07-08', so: 8 }, 'từ ngày đầu tiên có dữ liệu, không phải thứ Hai của tuần đó');
  const hep = tuanVua(tuan, 316);
  assert.deepEqual(hep, tuan.slice(-12), 'mỗi cột rộng ít nhất 24px');
  assert.deepEqual(tongHien(hep), { tu: '2026-10-12', so: 3 });
  assert.deepEqual(tuanVua(tuan, 20), tuan.slice(-1), 'hẹp mấy cũng còn tuần này');
});

test('lịch nhiệt: tên tháng đứng ở tuần có ngày 1, không sát nhau tới mức chồng chữ', () => {
  for (let i = 0, d = '2026-11-01'; i < 800; i++, d = themNgay(d, 1)) {
    const tuan = tuanLich({ hom_nay: d, tu: '2020-01-01', ds: [] });
    const coTen = tuan.map((t, j) => (t.thang ? j : -1)).filter((j) => j >= 0);
    assert.ok(coTen.length >= 5);
    coTen.slice(1).forEach((j, k) => assert.ok(j - coTen[k] >= 3, d));
    for (const j of coTen) if (j) assert.ok(tuan[j].ngay.some((o) => o?.ngay.endsWith('-01')), d);
  }
});

test('lịch nhiệt: bốn bậc màu, mỗi mốc sang đúng bậc', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 9, 10, 42].map(mucCua), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(MUC.map(([, chu]) => chu), ['1-2', '3-5', '6-9', '10 trở lên']);
});

test('lịch nhiệt: phím mũi tên đi theo ngày và theo tuần, không ra ngoài các ngày đang hiện', () => {
  const ds = Array.from({ length: 20 }, (_, i) => themNgay('2026-12-11', i));
  const di = (ngay, phim) => oDen(ds, ngay, phim);
  assert.equal(di('2026-12-24', 'ArrowUp'), '2026-12-23');
  assert.equal(di('2026-12-24', 'ArrowDown'), '2026-12-25');
  assert.equal(di('2026-12-24', 'ArrowLeft'), '2026-12-17');
  assert.equal(di('2026-12-23', 'ArrowRight'), '2026-12-30');
  assert.equal(di('2026-12-24', 'ArrowRight'), '2026-12-24', 'tuần sau chưa tới');
  assert.equal(di('2026-12-11', 'ArrowUp'), '2026-12-11');
  assert.deepEqual([di('2026-12-24', 'Home'), di('2026-12-24', 'End')], ['2026-12-11', '2026-12-30']);
  assert.equal(di('2026-12-24', 'a'), null, 'phím khác để trình duyệt xử lý');
});

test('API lịch nhiệt: số mỗi ngày bằng số dòng danh sách của ngày đó và bằng trang Hiệu suất; không lẫn tổ chức khác', async () => {
  const db = dungCsdl();
  for (const tc of ['a', 'b']) db.prepare('INSERT INTO to_chuc (id, ten, tao_luc) VALUES (?, ?, ?)').run(tc, tc, '2026-01-01');
  const env = { CSDL: d1(db) };
  const homNay = ngayVN();
  const them = (tc, ngay, gio, { noiDung = 'x', lyDo = null, tao = 20 } = {}) => {
    const luc = new Date(`${ngay}T${gio}:00+07:00`).toISOString();
    const id = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES (?, 'Việc', 'xong', ?, ?, 'x')").run(tc, luc, `${themNgay(homNay, -tao)}T05:00:00.000Z`).lastInsertRowid;
    db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, ly_do, luc) VALUES (?, ?, 'xong', ?, ?, ?)").run(tc, id, noiDung, lyDo, luc);
  };
  const h3 = themNgay(homNay, -3);
  const h9 = themNgay(homNay, -9);
  // 00:10 và 23:50 giờ Việt Nam là hai ngày khác nhau theo giờ quốc tế, nhưng cùng một ô.
  them('a', h3, '00:10'); them('a', h3, '23:50'); them('a', h9, '12:00');
  them('a', h9, '23:00', { noiDung: 'Tự xong sau 3 lần dời: Việc' });
  them('a', h9, '12:00', { lyDo: '[Sửa dữ liệu] Đã xong từ trước' });
  them('b', h3, '12:00', { tao: 200 });
  const lich = await (await xuLyHieuSuat(new Request('https://x/api/hieu-suat/lich'), env, 'a', '/api/hieu-suat/lich')).json();
  assert.deepEqual(lich, { hom_nay: homNay, tu: themNgay(homNay, -20), ds: [{ ngay: h9, so: 1 }, { ngay: h3, so: 2 }] });
  const phien = { to_chuc: { id: 'a', vai_tro: 'chu' }, nguoi_dung: { id: 'n' } };
  for (const { ngay, so } of lich.ds) {
    const url = new URL(duongNgay(ngay), 'https://x');
    assert.equal((await (await xuLyDashboard(new Request(url), env, phien, url)).json()).ds.length, so);
  }
  const hs = await (await xuLyHieuSuat(new Request('https://x/api/hieu-suat'), env, 'a', '/api/hieu-suat')).json();
  assert.deepEqual(hs.chuoi_30.filter((o) => o.so).map(({ ngay, so }) => ({ ngay, so })), lich.ds);
});

test('API lịch nhiệt: tính từ thứ Hai của tuần thứ 26 kể cả tuần này, không lấy ngày trước đó', async () => {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  const dau = tuanLich({ hom_nay: ngayVN(), tu: '2020-01-01', ds: [] })[0].dau;
  for (const ngay of [themNgay(dau, -1), dau]) db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES ('a', 'Việc', 'xong', ?, '2020-01-01T00:00:00.000Z', 'x')").run(new Date(`${ngay}T00:30:00+07:00`).toISOString());
  const lich = await (await xuLyHieuSuat(new Request('https://x/api/hieu-suat/lich'), env, 'a', '/api/hieu-suat/lich')).json();
  assert.deepEqual([lich.tu, lich.ds], [dau, [{ ngay: dau, so: 1 }]]);
});

test('API lịch nhiệt: tổ chức chưa có việc nào; việc cũ hơn 26 tuần không kéo lịch dài ra', async () => {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  const doc = async () => (await xuLyHieuSuat(new Request('https://x/api/hieu-suat/lich'), env, 'a', '/api/hieu-suat/lich')).json();
  assert.deepEqual(await doc(), { hom_nay: ngayVN(), tu: null, ds: [] });
  db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, xong_luc, tao_luc, cap_nhat_luc) VALUES ('a', 'Cũ', 'xong', '2020-01-02T00:00:00.000Z', '2020-01-01T00:00:00.000Z', 'x')").run();
  const cu = await doc();
  assert.deepEqual(cu.ds, []);
  assert.equal(cotThu(cu.tu), 0);
  assert.equal(tuanLich(cu).length, 26);
  assert.ok(phang(tuanLich(cu)).every((o) => o.so === 0), 'đã có dữ liệu từ trước nên ô nào cũng là 0 việc');
});
