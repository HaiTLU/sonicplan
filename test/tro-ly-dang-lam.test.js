// Phần "Trợ lý đang làm" (src/tro-ly-dang-lam.js): chỉ đọc, đúng tổ chức, lần quét kế tiếp tính đúng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { dangLam, lanQuetTiep } from '../src/tro-ly-dang-lam.js';
import { xuLyDeXuatTroLy } from '../src/api/de-xuat-tro-ly.js';

const NG = { yen_tu: 22, yen_den: 8 };

test('lần quét kế tiếp: giãn 3 giờ, đầu giờ, bỏ giờ yên lặng và ngày đã đủ lượt', () => {
  // 10h VN quét, bây giờ 10h20 -> 12h55 làm tròn lên 13h VN.
  assert.equal(lanQuetTiep({ lanTruoc: '2026-12-15T03:00:00.000Z', bayGio: '2026-12-15T03:20:00.000Z', nguong: NG }), '2026-12-15T06:00:00.000Z');
  // Chưa quét lần nào: đầu giờ kế tiếp.
  assert.equal(lanQuetTiep({ lanTruoc: null, bayGio: '2026-12-15T03:20:00.000Z', nguong: NG }), '2026-12-15T04:00:00.000Z');
  // 20h quét -> 23h là giờ yên lặng -> 8h sáng hôm sau.
  assert.equal(lanQuetTiep({ lanTruoc: '2026-12-15T13:00:00.000Z', bayGio: '2026-12-15T13:10:00.000Z', nguong: NG }), '2026-12-16T01:00:00.000Z');
  // Đủ 6 lượt hôm nay -> 8h sáng mai.
  assert.equal(lanQuetTiep({ lanTruoc: '2026-12-15T03:00:00.000Z', bayGio: '2026-12-15T03:20:00.000Z', nguong: NG, luotNgay: '2026-12-15|6' }), '2026-12-16T01:00:00.000Z');
});

async function moi() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01'), ('k', 'K', '2026-01-01')");
  const env = { CSDL: d1(db) };
  db.prepare("INSERT INTO dang_cho (to_chuc_id, khoa, ten, moc, cap_nhat_luc) VALUES ('t', 'zalo:ca-nhan:1', 'Lan', '2026-12-14T03:00:00.000Z', 'x'), ('t', 'gmail:abc', 'Hà', '2026-12-15T01:00:00.000Z', 'x'), ('k', 'zalo:ca-nhan:9', 'Người khác', '2026-12-14T03:00:00.000Z', 'x')").run();
  db.prepare("INSERT INTO dang_cho (to_chuc_id, khoa, ten, moc, cap_nhat_luc, trang_thai) VALUES ('t', 'zalo:ca-nhan:2', 'Đã bỏ qua', '2026-12-14T03:00:00.000Z', 'x', 'bo_qua')").run();
  const v = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc, giao_cho, hoi_lai_ngay, han_ngay) VALUES (?, ?, ?, 'x', 'x', ?, ?, ?)");
  v.run('t', 'Soạn danh sách học viên', 'mo', 'Dũng', '2026-12-16', '2026-12-18');
  v.run('t', 'Việc đã xong', 'xong', 'Dũng', null, null);
  v.run('t', 'Việc tự làm', 'mo', null, null, null);
  v.run('k', 'Việc giao của tổ chức khác', 'mo', 'An', null, null);
  return { db, env };
}

test('đang làm: người chờ, việc đã giao của đúng tổ chức; máy chủ chưa bật Claude thì claude = null; không đổi dữ liệu', async () => {
  const { db, env } = await moi();
  const truoc = db.prepare('SELECT COUNT(*) AS n, SUM(length(cap_nhat_luc)) AS c FROM viec').get();
  const r = await dangLam(env, 't', '2026-12-15T03:00:00.000Z');
  assert.deepEqual(r.cho.map((c) => [c.ten, c.kenh, c.ma, c.cho_bao_lau]), [['Lan', 'zalo', 'ca-nhan:1', '1 ngày'], ['Hà', 'gmail', 'abc', '2 giờ']]);
  assert.deepEqual(r.giao.map((v) => v.tieu_de), ['Soạn danh sách học viên']);
  assert.equal(r.claude, null);
  assert.equal(r.quet.bat, true);
  assert.equal(r.quet.lan_tiep, '2026-12-15T04:00:00.000Z');
  assert.deepEqual(db.prepare('SELECT COUNT(*) AS n, SUM(length(cap_nhat_luc)) AS c FROM viec').get(), truoc);
  db.prepare("INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES ('t', 'luong_bat_quet-de-xuat', '0')").run();
  const tat = await dangLam(env, 't', '2026-12-15T03:00:00.000Z');
  assert.deepEqual(tat.quet, { bat: false, lan_truoc: null, lan_tiep: null });
});

test('đang làm: phiên Claude chỉ lấy phiên còn chạy của đúng tổ chức; trạm lỗi không làm hỏng trang', async () => {
  const { env } = await moi();
  const hoi = [];
  const tram = (xuLy) => ({ TRAM_NOI_BO: { phong: (tc) => ({ xuLy: (hd, dl) => { hoi.push([tc, hd, dl]); return xuLy(hd, dl); } }) } });
  const ds = [
    { id: 'a', tieu_de: 'Soạn báo cáo', trang_thai: 'dang_chay' },
    { id: 'b', tieu_de: 'Chờ duyệt lệnh', trang_thai: 'cho_ban' },
    { id: 'c', tieu_de: 'Xong rồi', trang_thai: 'xong' },
    { id: 'd', tieu_de: 'Lỗi', trang_thai: 'loi' },
  ];
  const r = await dangLam({ ...env, ...tram(async () => ({ tram_mo: true, ds })) }, 't', '2026-12-15T03:00:00.000Z');
  assert.deepEqual(r.claude, { tram_mo: true, dang_chay: [{ id: 'a', tieu_de: 'Soạn báo cáo', trang_thai: 'dang_chay' }, { id: 'b', tieu_de: 'Chờ duyệt lệnh', trang_thai: 'cho_ban' }] });
  assert.deepEqual(hoi[0].slice(0, 2), ['t', 'cong-viec']);
  assert.equal((await dangLam({ ...env, ...tram(async () => null) }, 't', '2026-12-15T03:00:00.000Z')).claude, null);
  const hong = await dangLam({ ...env, ...tram(async () => { throw new Error('trạm hỏng'); }) }, 't', '2026-12-15T03:00:00.000Z');
  assert.equal(hong.claude, null);
  assert.equal(hong.cho.length, 2);
});

test('API: phần đang làm đi kèm danh sách đề xuất, chỉ chủ tổ chức', async () => {
  const { env } = await moi();
  const url = new URL('http://x/api/de-xuat-tro-ly');
  const goi = (vaiTro) => xuLyDeXuatTroLy(new Request(url), env, { email: 'a@b', to_chuc: { id: 't', vai_tro: vaiTro } }, url);
  assert.equal((await goi('thanh_vien')).status, 403);
  const r = await (await goi('chu')).json();
  assert.equal(r.dang_lam.cho.length, 2);
  assert.equal(r.dang_lam.giao.length, 1);
  // Lỗi CSDL ở phần đang làm: vẫn trả danh sách đề xuất.
  const envHong = { ...env, CSDL: { batch: env.CSDL.batch.bind(env.CSDL), prepare: (cau) => { if (cau.includes('FROM dang_cho')) throw new Error('hỏng'); return env.CSDL.prepare(cau); } } };
  const r2 = await (await xuLyDeXuatTroLy(new Request(url), envHong, { email: 'a@b', to_chuc: { id: 't', vai_tro: 'chu' } }, url)).json();
  assert.equal(r2.dang_lam, null);
  assert.ok(Array.isArray(r2.cho));
});
