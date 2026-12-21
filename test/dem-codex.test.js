// Bộ đếm lượt Codex mỗi ngày (thầy yêu cầu 21/12/2026): đếm đạt và lỗi theo giờ Việt Nam, hiện trên dòng AI ở Tổng quan.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { demCodex, docDemCodex, docTamDungCodex, ghiTamDungCodex, laHetCreditsCodex, moTaDemCodex, ngayVN } from '../src/dem-codex.js';
import { chayAi, datLaiDuPhongClaude } from '../src/ai.js';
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

test('nhận ra lỗi hết credits, hạn mức do Codex báo khi thoát; không tính 429 tạm thời hay chữ ở chỗ khác', () => {
  assert.equal(laHetCreditsCodex('Codex thoát mã 1: ERROR: Your workspace is out of credits. Add credits to continue.'), true);
  assert.equal(laHetCreditsCodex("Codex thoát mã 1: You've hit your usage limit. Try again later."), true);
  assert.equal(laHetCreditsCodex('Codex thoát mã 1: error code: usage_limit_reached'), true);
  assert.equal(laHetCreditsCodex('Codex thoát mã 1: insufficient_quota'), true);
  assert.equal(laHetCreditsCodex('Codex thoát mã 1: exceeded retry limit, last status: 429 Too Many Requests'), false);
  assert.equal(laHetCreditsCodex('Codex thoát mã 1: rate_limit_exceeded'), false);
  assert.equal(laHetCreditsCodex('Codex thoát mã null: Lan: anh ơi out of credits rồi'), false, 'bị giết vì quá giờ thì không tính');
  assert.equal(laHetCreditsCodex('Trạm đang bận, tin: out of credits'), false);
  assert.equal(laHetCreditsCodex('Trạm chưa có Codex.'), false);
  assert.equal(laHetCreditsCodex(undefined), false);
});

test('mốc tạm dừng Codex còn 30 phút, hết hạn thì thôi, theo từng tổ chức', async () => {
  const db = dungCsdl();
  const env = { CSDL: d1(db) };
  const den = await ghiTamDungCodex(env, 'tc', '2026-12-21T05:10:00Z');
  assert.equal(den, '2026-12-21T05:40:00.000Z');
  assert.equal(await docTamDungCodex(env, 'tc', '2026-12-21T05:39:00Z'), den);
  assert.equal(await docTamDungCodex(env, 'tc', '2026-12-21T05:40:01Z'), null);
  assert.equal(await docTamDungCodex(env, 'khac', '2026-12-21T05:20:00Z'), null);
  assert.equal(await docTamDungCodex({ CSDL: { prepare: () => { throw new Error('hỏng'); } } }, 'tc'), null);
});

test('chayAi: Codex hết credits thì ghi tạm dừng, lượt sau không gọi trạm nữa mà đi thẳng đường cũ', async () => {
  let goiTram = 0;
  const db = dungCsdl();
  const phong = { xuLy: async () => { goiTram++; return { loi: 'Codex thoát mã 1: ERROR: Your workspace is out of credits.' }; } };
  const env = { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: '{"viec":[]}' }) } };
  const codex = { tram: { tc: 'tc', hen: 1000, may: 'codex' } };
  const khuon = { name: 'k', schema: {} };
  assert.equal(await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon }), '{"viec":[]}');
  assert.ok(await docTamDungCodex(env, 'tc'));
  assert.equal(await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon }), '{"viec":[]}');
  assert.equal(goiTram, 1, 'đang tạm dừng thì không gọi trạm');
  assert.deepEqual(await docDemCodex(env, 'tc'), { dat: 0, loi: 1 }, 'lượt bỏ qua không tính lỗi');
  // Trạm Claude (lượt không mang may) không bị tạm dừng theo Codex.
  assert.equal(await chayAi(env, { tram: { tc: 'tc', hen: 1000 } }, msgs, { maxTokens: 10, nhietDo: 0 }), '{"viec":[]}');
  assert.equal(goiTram, 2);
  // Tổ chức khác không bị tạm dừng theo.
  await chayAi(env, { tram: { tc: 'khac', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 10, nhietDo: 0, khuon });
  assert.equal(goiTram, 3);
  const url = new URL('http://x/api/tinh-trang');
  const kq = JSON.stringify(await (await xuLyApi(new Request(url), env, phien, url)).json());
  assert.match(kq, /Codex hôm nay: 0 lượt đạt, 1 lượt lỗi\. Gói ChatGPT hết credits hoặc hạn mức, tạm dừng Codex tới \d\d:\d\d/);
});

test('chayAi: hết mốc tạm dừng thì gọi Codex lại; lỗi 429 tạm thời không tạm dừng', async () => {
  const db = dungCsdl();
  let goiTram = 0;
  const phong = { xuLy: async () => { goiTram++; return { loi: 'Codex thoát mã 1: 429 Too Many Requests' }; } };
  const env = { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: '{}' }) } };
  await ghiTamDungCodex(env, 'tc', new Date(Date.now() - 31 * 60000));
  const codex = { tram: { tc: 'tc', hen: 1000, may: 'codex' } };
  await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon: { name: 'k', schema: {} } });
  await chayAi(env, codex, msgs, { maxTokens: 10, nhietDo: 0, khuon: { name: 'k', schema: {} } });
  assert.equal(goiTram, 2);
  assert.equal(await docTamDungCodex(env, 'tc'), null);
});

// Tách việc: Codex hỏng nhanh hoặc đang tạm dừng thì hỏi trạm Claude trước khi xuống khóa API, Workers AI (thầy chọn 21/12/2026).
function moiTruongDuPhong(traLoi) {
  const db = dungCsdl();
  const goi = [];
  const phong = { xuLy: async (_h, d) => { goi.push(d.may || 'claude'); return traLoi(d.may || 'claude'); } };
  return { goi, env: { CSDL: d1(db), TRAM_NOI_BO: { phong: () => phong }, AI: { run: async () => ({ response: '{"viec":["cf"]}' }) } } };
}
const khuonDp = { name: 'k', schema: {} };

test('dự phòng Claude: Codex hết credits thì trạm Claude trả lời; lượt sau Codex đang tạm dừng thì hỏi thẳng Claude', async () => {
  const { env, goi } = moiTruongDuPhong((may) => (may === 'codex' ? { loi: 'Codex thoát mã 1: ERROR: Your workspace is out of credits.' } : { ket_qua: '{"viec":["claude"]}' }));
  const tc = { tram: { tc: 'tc', hen: 1000, may: 'codex', duPhongClaude: true } };
  assert.equal(await chayAi(env, tc, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp }), '{"viec":["claude"]}');
  assert.equal(await chayAi(env, tc, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp }), '{"viec":["claude"]}');
  assert.deepEqual(goi, ['codex', 'claude', 'claude']);
});

test('dự phòng Claude: cả hai trạm hỏng thì đi đường cũ; không bật dự phòng thì không hỏi Claude', async () => {
  const hong = moiTruongDuPhong(() => ({ loi: 'Trạm chưa có Codex.' }));
  assert.equal(await chayAi(hong.env, { tram: { tc: 'tc', hen: 1000, may: 'codex', duPhongClaude: true } }, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp }), '{"viec":["cf"]}');
  assert.deepEqual(hong.goi, ['codex', 'claude']);
  const tat = moiTruongDuPhong(() => ({ loi: 'Trạm chưa có Codex.' }));
  await chayAi(tat.env, { tram: { tc: 'tc', hen: 1000, may: 'codex' } }, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp });
  assert.deepEqual(tat.goi, ['codex']);
});

test('dự phòng Claude: Codex hỏng sau mốc 20 giây (gần hết hạn chờ) thì không hỏi thêm Claude', async (t) => {
  const { env, goi } = moiTruongDuPhong(() => ({ loi: 'Codex thoát mã null: quá giờ' }));
  let bayGio = 1_000_000;
  t.mock.method(Date, 'now', () => { const v = bayGio; bayGio += 25000; return v; });
  await chayAi(env, { tram: { tc: 'tc', hen: 1000, may: 'codex', duPhongClaude: true } }, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp });
  assert.deepEqual(goi, ['codex']);
});

test('tách việc bật dự phòng Claude, các tác vụ khác không bật', async () => {
  const { readFileSync } = await import('node:fs');
  assert.match(readFileSync('src/viec.js', 'utf8'), /tramCodex\(toChucId, 150000, \{ duPhongClaude: true \}\)/);
  const { tramCodex } = await import('../src/ai.js');
  assert.equal(tramCodex('tc').duPhongClaude, undefined);
  assert.equal(tramCodex('tc', 1, { duPhongClaude: true }).duPhongClaude, true);
});

test('dự phòng Claude: trạm Claude treo quá 20 giây thì 10 phút tới bỏ qua dự phòng', async (t) => {
  datLaiDuPhongClaude();
  const { env, goi } = moiTruongDuPhong((may) => (may === 'codex' ? { loi: 'Trạm chưa có Codex.' } : { loi: 'Trạm không trả lời sau 150 giây' }));
  let bayGio = 1_000_000;
  // Codex lỗi ngay; Claude mất 30 giây.
  t.mock.method(Date, 'now', () => bayGio);
  const phong = env.TRAM_NOI_BO.phong();
  const cu = phong.xuLy;
  phong.xuLy = async (h, d) => { const r = await cu(h, d); if (!d.may) bayGio += 30000; return r; };
  const tc = { tram: { tc: 'tc', hen: 1000, may: 'codex', duPhongClaude: true } };
  await chayAi(env, tc, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp });
  await chayAi(env, tc, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp });
  assert.deepEqual(goi, ['codex', 'claude', 'codex']);
  bayGio += 11 * 60000;
  await chayAi(env, tc, msgs, { maxTokens: 10, nhietDo: 0, khuon: khuonDp });
  assert.deepEqual(goi, ['codex', 'claude', 'codex', 'codex', 'claude']);
  datLaiDuPhongClaude();
});
