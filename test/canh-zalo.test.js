import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { NGUONG } from '../src/luong.js';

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
    assert.match(String(url), /^https:\/\/api\.telegram\.org\/.*\/sendMessage$/);
    if (tg.tuChoi) return Response.json({ ok: false, description: 'thử lỗi' }, { status: 400 });
    tg.tin.push(JSON.parse(o.body).text);
    return Response.json({ ok: true, result: {} });
  });
  return { env, tinHieu, tg, chay: (luc) => CAC_TAC_VU['canh-zalo'](env, luc) };
}

test('lúc mất: chưa quá ngưỡng thì ổn; giờ yên lặng không gửi nhưng nhật ký vẫn ghi thời gian mất; 8 giờ sáng gửi một lần', async (t) => {
  const { chay, tg } = await dung(t);
  assert.equal((await chay('2026-11-14T16:30:00.050Z')).ghi_chu, 'Tín hiệu ổn');
  assert.deepEqual(await chay('2026-11-15T00:00:00.050Z'), { so_muc: 0, ghi_chu: 'Mất tín hiệu 7 giờ' });
  assert.equal(tg.tin.length, 0);
  assert.deepEqual(await chay('2026-11-15T01:00:00.050Z'), { so_muc: 1, ghi_chu: 'Mất tín hiệu 8 giờ, đã báo Telegram' });
  assert.match(tg.tin[0], /^Cảnh báo: 8 giờ không nhận được tín hiệu Zalo/);
  assert.deepEqual(await chay('2026-11-15T02:00:00.050Z'), { so_muc: 0, ghi_chu: 'Mất tín hiệu 9 giờ' });
  assert.equal(tg.tin.length, 1);
});

test('nhắc lại mỗi ngày đúng một lần, kể cả khi lượt hôm sau chạy sớm hơn vài phần nghìn giây', async (t) => {
  const { chay, tg } = await dung(t);
  for (let gio = 0; gio < 72; gio++) await chay(new Date(Date.parse('2026-11-15T01:00:00.080Z') + gio * 3600000 - gio).toISOString());
  assert.equal(tg.tin.length, 3);
  assert.match(tg.tin[1], /^Nhắc lại: đã 32 giờ chưa nhận được tín hiệu Zalo/);
  assert.match(tg.tin[2], /^Nhắc lại: đã 56 giờ/);
});

test('có lại tín hiệu thì thôi nhắc; mất lần khác thì báo như lần đầu', async (t) => {
  const { chay, tg, tinHieu } = await dung(t);
  await chay('2026-11-15T01:00:00.050Z');
  tinHieu('2026-11-16T00:59:00.000Z');
  assert.deepEqual(await chay('2026-11-16T01:00:00.050Z'), { so_muc: 0, ghi_chu: 'Tín hiệu ổn', gop_theo_gio: true });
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

// Lịch thật: tác vụ chạy mỗi 5 phút. Trình đọc Zalo hỏi lệnh mỗi phút (đó là tín hiệu); chờ quét QR thì không hỏi nữa.
const PHUT = 60000;
async function chayNhuThat({ chay, tinHieu, tg }, { tu, den, matLuc }) {
  let hoi = tu;
  for (let luc = Math.ceil(tu / (5 * PHUT)) * 5 * PHUT; luc <= den; luc += 5 * PHUT) {
    for (; hoi <= Math.min(luc, matLuc); hoi += PHUT) tinHieu(new Date(hoi).toISOString());
    await chay(new Date(luc + 50).toISOString());
    if (tg.tin.length) return luc;
  }
  return null;
}

test('chờ quét QR như 17:43 ngày 29/12/2026: báo lúc 17:50, một lần, nói rõ cách làm và không kèm mã QR', async (t) => {
  const moi = await dung(t);
  const luc = await chayNhuThat(moi, { tu: Date.parse('2026-12-29T09:00:35Z'), den: Date.parse('2026-12-29T12:00:00Z'), matLuc: Date.parse('2026-12-29T10:43:14Z') });
  assert.equal(new Date(luc).toISOString(), '2026-12-29T10:50:00.000Z');
  assert.match(moi.tg.tin[0], /^Cảnh báo: 7 phút không nhận được tín hiệu Zalo \(lần cuối 17:42/);
  assert.match(moi.tg.tin[0], /chờ quét mã QR/);
  assert.doesNotMatch(moi.tg.tin[0], /https?:|data:|qr\.png/);
  for (let k = 1; k <= 48; k++) await moi.chay(new Date(luc + k * 5 * PHUT + 50).toISOString());
  assert.equal(moi.tg.tin.length, 1, 'bốn giờ sau vẫn chỉ một tin');
});

test('mất ở bất kỳ giây nào giữa hai lượt chạy cũng được báo trong 10 phút', async (t) => {
  const moi = await dung(t);
  for (let giay = 0; giay < 300; giay += 7) {
    moi.tg.tin.length = 0;
    const matLuc = Date.parse('2026-12-29T03:00:00Z') + giay * 1000;
    const luc = await chayNhuThat(moi, { tu: matLuc - 10 * PHUT, den: matLuc + 60 * PHUT, matLuc });
    assert.ok(luc && luc - matLuc <= 10 * PHUT, `mất ở giây ${giay} báo sau ${(luc - matLuc) / PHUT} phút`);
  }
});

test('ngày hôm sau nhắc lại đúng giờ cũ, không sớm dần theo lượt 5 phút', async (t) => {
  const { chay, tg } = await dung(t);
  const dau = Date.parse('2026-11-15T03:00:00.050Z');
  const luc = [];
  for (let p = 0; p <= 48 * 60; p += 5) {
    const truoc = tg.tin.length;
    await chay(new Date(dau + p * PHUT - (p ? 20 : 0)).toISOString());
    if (tg.tin.length > truoc) luc.push(p / 60);
  }
  assert.deepEqual(luc, [0, 24, 48]);
});

// Trình đọc Zalo vẫn tốt nhưng Sonicplan tắt nên không nhận được tín hiệu; mới lên lại thì chờ đủ một nhịp hỏi lệnh rồi mới xét.
for (const [ten, cuoi, khoiDong, luot] of [
  ['tắt 5 phút, không lỡ lượt nào', '2026-12-29T02:59:40.000Z', '2026-12-29T03:04:50.000Z', '2026-12-29T03:05:00.050Z'],
  ['tắt 9 phút, lỡ một lượt', '2026-12-29T03:00:20.000Z', '2026-12-29T03:09:30.000Z', '2026-12-29T03:10:00.050Z'],
  ['tắt 30 phút', '2026-12-29T02:40:00.000Z', '2026-12-29T03:08:10.000Z', '2026-12-29T03:10:00.050Z'],
]) {
  test(`Sonicplan vừa chạy lại (${ten}): chưa báo vội, lượt sau vẫn mất thì báo`, async (t) => {
    const { env, chay, tg } = await dung(t);
    await env.CSDL.prepare(`UPDATE tin_hieu SET lan_cuoi = ?1`).bind(cuoi).run();
    env.KHOI_DONG = khoiDong;
    assert.match((await chay(luot)).ghi_chu, /vừa chạy lại/);
    assert.match((await chay(luot)).ghi_chu, /vừa chạy lại/, 'bấm Chạy ngay không làm mất đoạn chờ');
    assert.equal(tg.tin.length, 0);
    assert.equal((await chay(new Date(Date.parse(luot) + 5 * PHUT).toISOString())).so_muc, 1);
    assert.equal(tg.tin.length, 1);
  });
}

test('Sonicplan chạy lại đã hơn 2 phút thì xét ngay, không chờ thêm lượt', async (t) => {
  const { env, chay } = await dung(t);
  env.KHOI_DONG = '2026-12-29T03:07:50.000Z';
  assert.equal((await chay('2026-12-29T03:10:00.050Z')).so_muc, 1);
});

test('trang Luồng chỉ dùng tên ngưỡng mà máy chủ nhận', () => {
  const trang = readFileSync(new URL('../public/luong.js', import.meta.url), 'utf8');
  const ten = [...trang.matchAll(/nguong: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
  assert.ok(ten.includes('zalo_im_phut'));
  assert.deepEqual(ten.filter((k) => !NGUONG[k]), []);
});
