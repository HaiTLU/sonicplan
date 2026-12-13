import test from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';

const KHOA = Buffer.alloc(32, 7).toString('base64');
const MAT = '2026-11-14T16:29:00.000Z'; // 23:29 ngày 14/11 giờ Việt Nam

// Telegram giả: ghi lại tin đã gửi, không gọi mạng. tuChoi = true thì trả lỗi như Telegram thật.
async function dung(t, { noi = true } = {}) {
  const db = dungCsdl();
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA };
  db.prepare(`INSERT INTO khoa_truy_cap (ma_bam, to_chuc_id, loai, tao_luc) VALUES ('x', 't', 'zalo', ?)`).run(MAT);
  const tinHieu = (luc) => db.prepare(`INSERT INTO tin_hieu (to_chuc_id, nguon, lan_cuoi, ghi_chu) VALUES ('t', 'zalo', ?1, '') ON CONFLICT (to_chuc_id, nguon) DO UPDATE SET lan_cuoi = excluded.lan_cuoi`).run(luc);
  tinHieu(MAT);
  await ghiCaiDat(env, '', 'telegram_bot', await maHoa({ token: '12345:giả', ten: 'thu' }, KHOA));
  if (noi) await ghiCaiDat(env, 't', 'telegram_chat_id', '1');
  const tg = { tin: [], tuChoi: false };
  t.mock.method(globalThis, 'fetch', async (url, o) => {
    assert.match(String(url), /^https:\/\/api\.telegram\.org\//);
    if (tg.tuChoi) return Response.json({ ok: false, description: 'thử lỗi' }, { status: 400 });
    tg.tin.push(JSON.parse(o.body).text);
    return Response.json({ ok: true, result: {} });
  });
  return { tinHieu, tg, chay: (luc) => CAC_TAC_VU['canh-zalo'](env, luc) };
}

test('lúc mất: chưa quá ngưỡng thì ổn; giờ yên lặng không gửi nhưng nhật ký vẫn ghi số giờ mất; 8 giờ sáng gửi một lần', async (t) => {
  const { chay, tg } = await dung(t);
  assert.equal((await chay('2026-11-14T18:00:00.050Z')).ghi_chu, 'Tín hiệu ổn');
  assert.deepEqual(await chay('2026-11-15T00:00:00.050Z'), { so_muc: 0, ghi_chu: 'Mất tín hiệu 7 giờ' });
  assert.equal(tg.tin.length, 0);
  assert.deepEqual(await chay('2026-11-15T01:00:00.050Z'), { so_muc: 1, ghi_chu: 'Mất tín hiệu 8 giờ, đã báo Telegram' });
  assert.match(tg.tin[0], /^Cảnh báo: 8 giờ không nhận được tin Zalo/);
  assert.deepEqual(await chay('2026-11-15T02:00:00.050Z'), { so_muc: 0, ghi_chu: 'Mất tín hiệu 9 giờ' });
  assert.equal(tg.tin.length, 1);
});

test('nhắc lại mỗi ngày đúng một lần, kể cả khi lượt hôm sau chạy sớm hơn vài phần nghìn giây', async (t) => {
  const { chay, tg } = await dung(t);
  for (let gio = 0; gio < 72; gio++) await chay(new Date(Date.parse('2026-11-15T01:00:00.080Z') + gio * 3600000 - gio).toISOString());
  assert.equal(tg.tin.length, 3);
  assert.match(tg.tin[1], /^Nhắc lại: đã 32 giờ chưa nhận được tin Zalo/);
  assert.match(tg.tin[2], /^Nhắc lại: đã 56 giờ/);
});

test('có lại tín hiệu thì thôi nhắc; mất lần khác thì báo như lần đầu', async (t) => {
  const { chay, tg, tinHieu } = await dung(t);
  await chay('2026-11-15T01:00:00.050Z');
  tinHieu('2026-11-16T00:50:00.000Z');
  assert.deepEqual(await chay('2026-11-16T01:00:00.050Z'), { so_muc: 0, ghi_chu: 'Tín hiệu ổn' });
  assert.equal(tg.tin.length, 1);
  await chay('2026-11-16T07:00:00.050Z');
  assert.equal(tg.tin.length, 2);
  assert.match(tg.tin[1], /^Cảnh báo: 6 giờ/);
});

test('chưa nối Telegram thì nhật ký nói rõ chưa báo được, không ghi là đã báo', async (t) => {
  const { chay } = await dung(t, { noi: false });
  for (const luc of ['2026-11-15T01:00:00.050Z', '2026-11-15T02:00:00.050Z']) {
    const kq = await chay(luc);
    assert.equal(kq.so_muc, 0);
    assert.match(kq.ghi_chu, /chưa báo được vì chưa nối Telegram/);
  }
});

test('Telegram từ chối thì tác vụ báo lỗi và lượt sau thử lại', async (t) => {
  const { chay, tg } = await dung(t);
  tg.tuChoi = true;
  await assert.rejects(chay('2026-11-15T01:00:00.050Z'), /Telegram từ chối/);
  tg.tuChoi = false;
  assert.equal((await chay('2026-11-15T02:00:00.050Z')).so_muc, 1);
});
