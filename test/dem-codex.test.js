// Bộ đếm lượt Codex mỗi ngày (thầy yêu cầu 21/12/2026): đếm đạt và lỗi theo giờ Việt Nam, hiện trên dòng AI ở Tổng quan.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { demCodex, docDemCodex, moTaDemCodex, ngayVN } from '../src/dem-codex.js';
import { chayAi } from '../src/ai.js';
import { xuLyApi } from '../src/api.js';

const msgs = [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }];
const phien = { email: 'a@vi-du.vn', nguoi_dung: { id: 'nd' }, to_chuc: { id: 'tc', vai_tro: 'chu' }, cac_to_chuc: [{ id: 'tc' }] };

// Trạm giả: trả lần lượt các kết quả cho mỗi lượt hoi-ai.
function moiTruong(ketQua) {
  const db = dungCsdl();
  const phong = { xuLy: async () => ketQua.shift() };
  return { db, env: { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: '{"viec":[]}' }) } } };
}

test('ngày tính theo giờ Việt Nam: 17:00 UTC đã sang ngày mới', () => {
  assert.equal(ngayVN('2026-12-21T16:59:00Z'), '2026-12-21');
  assert.equal(ngayVN('2026-12-21T17:00:00Z'), '2026-12-22');
});

test('cộng dồn đạt và lỗi theo từng tổ chức, từng ngày; nhiều lượt cùng lúc không đè nhau', async () => {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  await Promise.all([1, 2, 3].map(() => demCodex(env, 'tc', true, '2026-12-21T03:00:00Z')));
  await demCodex(env, 'tc', false, '2026-12-21T03:00:00Z');
  await demCodex(env, 'khac', true, '2026-12-21T03:00:00Z');
  await demCodex(env, 'tc', true, '2026-12-22T03:00:00Z');
  assert.deepEqual(await docDemCodex(env, 'tc', '2026-12-21T05:00:00Z'), { dat: 3, loi: 1 });
  assert.deepEqual(await docDemCodex(env, 'tc', '2026-12-22T05:00:00Z'), { dat: 1, loi: 0 });
  assert.deepEqual(await docDemCodex(env, 'tc', '2026-12-23T05:00:00Z'), { dat: 0, loi: 0 });
  assert.equal(moTaDemCodex({ dat: 3, loi: 1 }), 'Codex hôm nay: 3 lượt đạt, 1 lượt lỗi');
  assert.equal(moTaDemCodex({ dat: 5, loi: 0 }), 'Codex hôm nay: 5 lượt đạt');
  assert.equal(moTaDemCodex({ dat: 0, loi: 0 }), '');
});

test('ghi đếm lỗi CSDL không ném lỗi ra ngoài, để lượt AI vẫn chạy', async () => {
  await demCodex({ CSDL: { prepare: () => { throw new Error('hỏng'); } } }, 'tc', true);
  await demCodex({ CSDL: { prepare: () => ({ bind: () => ({ run: async () => { throw new Error('khóa'); } }) }) } }, 'tc', false);
});

test('chayAi đếm lượt Codex: đạt khi trả JSON đúng, lỗi khi trạm lỗi hoặc JSON hỏng; lượt Claude không đếm', async () => {
  const { env } = moiTruong([
    { ket_qua: '{"viec":[1]}' },
    { loi: 'Trạm chưa có Codex.' },
    { ket_qua: 'không phải JSON' },
    { ket_qua: 'chữ' },
  ]);
  const khuon = { name: 'k', schema: {} };
  const codex = { tram: { tc: 'tc', hen: 1000, may: 'codex' } };
  assert.equal(await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon }), '{"viec":[1]}');
  assert.equal(await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon }), '{"viec":[]}');
  assert.equal(await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon }), '{"viec":[]}');
  assert.equal(await chayAi(env, { tram: { tc: 'tc', hen: 1000 } }, msgs, { maxTokens: 10, nhietDo: 0 }), 'chữ');
  assert.deepEqual(await docDemCodex(env, 'tc'), { dat: 1, loi: 2 });
});

test('Tổng quan ghép số lượt Codex hôm nay vào dòng AI', async () => {
  const { env } = moiTruong([]);
  await demCodex(env, 'tc', true);
  await demCodex(env, 'tc', true);
  await demCodex(env, 'tc', false);
  const url = new URL('http://x/api/tinh-trang');
  const kq = await (await xuLyApi(new Request(url), env, phien, url)).json();
  const ai = JSON.stringify(kq).match(/"ma":"ai"[^}]*/)?.[0] || '';
  assert.match(ai, /Codex hôm nay: 2 lượt đạt, 1 lượt lỗi/);
});

test('đọc số Codex lỗi thì Tổng quan vẫn trả, dòng AI không ghi số', async () => {
  const { env } = moiTruong([]);
  const goc = env.CSDL.prepare;
  env.CSDL = { ...env.CSDL, prepare: (cau) => (/codex|khoa IN/.test(cau) ? { bind: () => ({ all: async () => { throw new Error('hỏng'); } }) } : goc(cau)) };
  const url = new URL('http://x/api/tinh-trang');
  const kq = await (await xuLyApi(new Request(url), env, phien, url)).json();
  assert.doesNotMatch(JSON.stringify(kq), /Codex hôm nay/);
  assert.match(JSON.stringify(kq), /"ma":"ai"/);
});
