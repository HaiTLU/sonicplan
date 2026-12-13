// Thay khóa AI: khóa mới phải gọi thử đạt mới được lưu; thử hỏng thì bản đang lưu còn nguyên. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyApi } from '../src/api.js';

const KHOA_CU = 'khoa-thu-cu-khong-that-0001';
const KHOA_MOI = 'khoa-thu-moi-khong-that-0002';

test('khóa mới sai thì báo lỗi và giữ khóa cũ, khóa mới đúng thì thay', async () => {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const env = { CSDL: d1(db), KHOA_MA_HOA: Buffer.alloc(32, 7).toString('base64'), QUAN_TRI: 'quan-tri@vi-du.vn' };
  const phien = { email: 'chu@vi-du.vn', nguoi_dung: { id: 'nd1' }, to_chuc: { id: 'tc1', vai_tro: 'chu' }, cac_to_chuc: [{ id: 'tc1' }] };
  const url = new URL('https://plan.vi-du.vn/api/ket-noi/ai');
  const luu = (khoa) => xuLyApi(new Request(url, { method: 'POST', headers: { origin: url.origin, 'content-type': 'application/json' }, body: JSON.stringify({ loai: 'claude', khoa, mo_hinh: '' }) }), env, phien, url);
  const dangLuu = () => db.prepare("SELECT gia_tri FROM cai_dat WHERE to_chuc_id = 'tc1' AND khoa = 'tich_hop_ai'").get()?.gia_tri;

  const fetchCu = globalThis.fetch;
  let dung = true;
  globalThis.fetch = async () => (dung
    ? Response.json({ content: [{ text: 'ok' }] })
    : Response.json({ error: { message: 'invalid x-api-key' } }, { status: 401 }));
  try {
    assert.equal((await luu(KHOA_CU)).status, 200);
    const truoc = dangLuu();
    assert.ok(truoc);

    dung = false;
    const hong = await luu(KHOA_MOI);
    assert.equal(hong.status, 400);
    assert.match(JSON.stringify(await hong.json()), /401/);
    assert.equal(dangLuu(), truoc, 'thử hỏng thì không được đụng bản đang lưu');

    dung = true;
    assert.equal((await luu(KHOA_MOI)).status, 200);
    assert.notEqual(dangLuu(), truoc, 'thử đạt thì thay thẳng, không cần gỡ trước');
  } finally {
    globalThis.fetch = fetchCu;
  }
});
