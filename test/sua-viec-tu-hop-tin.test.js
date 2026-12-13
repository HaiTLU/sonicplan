// Sửa việc mở từ Hộp tin: ngăn sửa gửi lại mọi ô, nên API tin phải trả đủ cột, thiếu cột nào là lưu đè trống cột đó. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyTin } from '../src/api/tin.js';
import { xuLyTongQuan } from '../src/api/tong-quan.js';
import { xuLyViec } from '../src/api/viec.js';

const PHIEN = { email: 'a@b', to_chuc: { id: 't', vai_tro: 'chu' } };
const goi = async (xuLy, env, m, p, than) => {
  const url = new URL(`http://x${p}`);
  const r = await xuLy(new Request(url, { method: m, ...(than ? { body: JSON.stringify(than) } : {}) }), env, PHIEN, url);
  assert.equal(r.status, 200);
  return r.json();
};

function moi() {
  const db = dungCsdl();
  db.exec(`INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01');
    INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (5, 't', 'Dự án A', '2026-01-01');
    INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, noi_dung, thoi_diem, tao_luc) VALUES (1, 't', 'gmail', 'm1', 'Nội dung', '2026-12-01', '2026-12-01');
    INSERT INTO viec (id, to_chuc_id, tin_nhan_id, tieu_de, trang_thai, nguon, tao_luc, cap_nhat_luc, han_ngay, gio_hen, buoi, ghi_chu, du_an_id, mau, giao_cho, hoi_lai_ngay)
      VALUES (9, 't', 1, 'Việc', 'mo', 'gmail', '2026-12-01', '2026-12-01', '2026-12-20', NULL, 'sang', 'Ghi chú cần giữ', 5, '3', 'Chị Lan', '2026-12-18')`);
  return { db, env: { CSDL: d1(db) } };
}

test('mở việc từ Hộp tin, chỉ đổi tên rồi lưu: các ô khác còn nguyên', async () => {
  const { db, env } = moi();
  const { viec: [v] } = await goi(xuLyTin, env, 'GET', '/api/tin/1');
  // Dựng lại thân gửi như ngăn sửa ở public/trang/viec.js: ô nào thiếu dữ liệu thì thành null.
  const than = Object.fromEntries(['tieu_de', 'han_ngay', 'gio_hen', 'buoi', 'ghi_chu'].map((k) => [k, v[k] || null]));
  Object.assign(than, { du_an_id: v.du_an_id || null, mau: v.mau || null, tieu_de: 'Việc đổi tên' });
  await goi(xuLyViec, env, 'PATCH', '/api/viec/9', than);
  const sau = db.prepare('SELECT tieu_de, han_ngay, gio_hen, buoi, ghi_chu, du_an_id, mau, giao_cho, hoi_lai_ngay FROM viec WHERE id = 9').get();
  assert.deepEqual({ ...sau }, { tieu_de: 'Việc đổi tên', han_ngay: '2026-12-20', gio_hen: null, buoi: 'sang', ghi_chu: 'Ghi chú cần giữ', du_an_id: 5, mau: '3', giao_cho: 'Chị Lan', hoi_lai_ngay: '2026-12-18' });
});

test('API tin trả đủ mọi cột mà ngăn sửa việc đọc, kể cả khi ngăn thêm ô mới', async () => {
  const { env } = moi();
  const { viec: [v] } = await goi(xuLyTin, env, 'GET', '/api/tin/1');
  const ma = readFileSync(new URL('../public/trang/viec.js', import.meta.url), 'utf8');
  const ngan = ma.slice(ma.indexOf('export function moNganViec'), ma.indexOf('ngan.showModal()'));
  const ds = /for \(const k of \[([^\]]+)\]\) formViec\.elements\[k\]\.value = du\[k\]/.exec(ngan);
  assert.ok(ds, 'ngăn sửa việc đổi cách điền ô: sửa lại kiểm thử này');
  const cot = new Set([...ds[1].matchAll(/'(\w+)'/g), ...ngan.matchAll(/\b(?:du|v)\.(\w+)/g)].map((m) => m[1]));
  assert.ok(cot.has('ghi_chu') && cot.has('du_an_id') && cot.has('mau'));
  assert.deepEqual([...cot, 'giao_cho', 'giao_khoa', 'hoi_lai_ngay'].filter((c) => !(c in v)), []);
});

test('Tổng quan cũ: việc sắp tới và việc đề xuất cũng trả đủ cột cho ngăn sửa việc', async () => {
  const { db, env } = moi();
  db.exec("UPDATE viec SET nhom = 'claude_tu_lam'");
  const kq = await goi(xuLyTongQuan, env, 'GET', '/api/tong-quan');
  for (const v of [kq.viec_sap_toi[0], kq.de_xuat_claude.viec[0]]) {
    assert.deepEqual(['buoi', 'ghi_chu', 'du_an_id', 'mau', 'nguon', 'trang_thai', 'giao_cho', 'hoi_lai_ngay'].filter((c) => !(c in v)), []);
    assert.deepEqual([v.buoi, v.du_an_id, v.mau], ['sang', 5, '3']);
  }
  assert.equal(kq.de_xuat_claude.tong, 1);
});
