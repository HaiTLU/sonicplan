// Canh Zalo chạy mỗi 5 phút: lúc tín hiệu ổn chỉ giữ một dòng nhật ký mỗi giờ, để trang Nhật ký (300 dòng gần nhất) không bị lấp đầy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { chayTacVu } from '../src/index.js';
import { TAC_VU } from '../src/lich-chay.js';

const CANH = TAC_VU.find((t) => t.ma === 'canh-zalo');
const PHUT = 60000;
const DAU = Date.parse('2026-12-29T03:00:00.050Z'); // 10:00 giờ Việt Nam

function dung() {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  db.exec("INSERT INTO khoa_truy_cap (ma_bam, to_chuc_id, loai, tao_luc) VALUES ('x', 't', 'zalo', '2026-01-01')");
  const tinHieu = (luc) => db.prepare("INSERT INTO tin_hieu (to_chuc_id, nguon, lan_cuoi, ghi_chu) VALUES ('t', 'zalo', ?1, '') ON CONFLICT (to_chuc_id, nguon) DO UPDATE SET lan_cuoi = excluded.lan_cuoi").run(new Date(luc).toISOString());
  const nhatKy = (ma = 'canh-zalo') => db.prepare('SELECT substr(bat_dau, 12, 5) AS gio, trang_thai, ghi_chu FROM nhat_ky_chay WHERE tac_vu = ? ORDER BY id').all(ma).map((r) => `${r.gio} ${r.trang_thai} ${r.ghi_chu}`);
  const chay = (phut) => chayTacVu(env, CANH, new Date(DAU + phut * PHUT).toISOString());
  return { db, env, tinHieu, nhatKy, chay };
}

test('tín hiệu ổn: mỗi giờ còn một dòng, là lượt mới nhất của giờ đó', async () => {
  const { tinHieu, nhatKy, chay } = dung();
  for (let p = 0; p <= 130; p += 5) { tinHieu(DAU + p * PHUT - 30000); assert.equal((await chay(p)).ghi_chu, 'Tín hiệu ổn'); }
  assert.deepEqual(nhatKy(), ['03:55 xong Tín hiệu ổn', '04:55 xong Tín hiệu ổn', '05:10 xong Tín hiệu ổn']);
});

test('dòng mất tín hiệu, dòng lỗi và dòng của tác vụ khác giữ nguyên', async () => {
  const { db, tinHieu, nhatKy, chay } = dung();
  const ghi = (ma, phut, trangThai, chu, toChuc = '') => db.prepare('INSERT INTO nhat_ky_chay (to_chuc_id, tac_vu, bat_dau, trang_thai, so_muc, ghi_chu) VALUES (?, ?, ?, ?, 0, ?)').run(toChuc, ma, new Date(DAU + phut * PHUT).toISOString(), trangThai, chu);
  ghi('tach-viec', 1, 'xong', 'Tín hiệu ổn');
  ghi('canh-zalo', 2, 'loi', 'Tín hiệu ổn');
  ghi('canh-zalo', 3, 'xong', 'Tín hiệu ổn', 'to-khac');
  tinHieu(DAU + 4 * PHUT);
  await chay(5);
  assert.match((await chay(10)).ghi_chu, /^Mất tín hiệu 6 phút/);
  tinHieu(DAU + 14 * PHUT);
  await chay(15);
  assert.deepEqual(nhatKy(), [
    '03:02 loi Tín hiệu ổn',
    '03:03 xong Tín hiệu ổn',
    '03:10 xong Mất tín hiệu 6 phút, chưa báo được vì chưa nối Telegram',
    '03:15 xong Tín hiệu ổn',
  ]);
  assert.equal(nhatKy('tach-viec').length, 1);
});

test('tác vụ không xin gộp thì giữ đủ từng lượt', async () => {
  const { env, nhatKy } = dung();
  const tuKiem = TAC_VU.find((t) => t.ma === 'tu-kiem');
  for (const p of [0, 5]) await chayTacVu(env, tuKiem, new Date(DAU + p * PHUT).toISOString());
  assert.equal(nhatKy('tu-kiem').length, 2);
});

test('gộp hỏng thì lượt chạy vẫn là xong, không báo lỗi tác vụ', async (t) => {
  const { db, env, tinHieu, nhatKy, chay } = dung();
  t.mock.method(console, 'error', () => {});
  const that = env.CSDL.prepare.bind(env.CSDL);
  env.CSDL.prepare = (cau) => { if (cau.startsWith('DELETE FROM nhat_ky_chay')) throw new Error('SQLITE_BUSY'); return that(cau); };
  tinHieu(DAU);
  assert.equal((await chay(1)).trang_thai, 'xong');
  assert.deepEqual(nhatKy(), ['03:01 xong Tín hiệu ổn']);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM cai_dat WHERE khoa LIKE 'loi_bao_%'").get().n, 0);
});
