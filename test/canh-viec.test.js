// Canh việc mất: việc biến mất mà không rõ lý do thì báo; việc người dùng tự bấm Bỏ hay hủy khi dọn dữ liệu thì không (PM duyệt 27/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { suaViec } from '../src/api/viec.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { apDungNutViec } from '../src/telegram.js';

const KHOA = Buffer.alloc(32, 7).toString('base64');
const BOT = await maHoa({ token: '123456:abc', ten: 'bot' }, KHOA);

// 12 việc đang mở, đã qua một lượt canh. mat(f): chạy f rồi canh tiếp, trả chữ của tin cảnh báo (undefined khi không báo).
async function moiTruong() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x')");
  for (let i = 1; i <= 12; i++) db.prepare("INSERT INTO viec (id, to_chuc_id, tieu_de, trang_thai, nguon, tao_luc, cap_nhat_luc) VALUES (?, 't', ?, 'mo', 'zalo', 'x', 'x')").run(i, `Nộp báo cáo ${i}`);
  const kho = new Map();
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA, TEP: { get: async (k) => (kho.has(k) ? { json: async () => JSON.parse(kho.get(k)) } : null), put: async (k, v) => { kho.set(k, v); } } };
  await ghiCaiDat(env, '', 'telegram_bot', BOT);
  await ghiCaiDat(env, 't', 'telegram_chat_id', '99');
  const canh = async () => {
    let chu;
    const that = globalThis.fetch;
    globalThis.fetch = async (_u, o) => { chu = JSON.parse(o.body).text; return Response.json({ ok: true, result: {} }); };
    try { await CAC_TAC_VU['canh-viec'](env, new Date().toISOString()); } finally { globalThis.fetch = that; }
    return chu;
  };
  assert.equal(await canh(), undefined);
  return { db, env, mat: async (f) => { for (let i = 1; i <= 12; i++) await f(i); return canh(); } };
}
const huy = (env, id, lyDo) => suaViec(env, 't', id, { trang_thai: 'huy', ...(lyDo ? { ly_do: lyDo } : {}) });
const bo = (env, id) => apDungNutViec(env, 't', { viec_id: id, hanh_dong: 'bo' });

test('tự bấm Bỏ trên Telegram hoặc hủy khi dọn dữ liệu thì không cảnh báo, dù bao nhiêu việc', async () => {
  for (const f of [(env, i) => bo(env, i), (env, i) => huy(env, i, '[Sửa dữ liệu] Việc của người khác')]) {
    const m = await moiTruong();
    assert.equal(await m.mat((i) => f(m.env, i)), undefined);
  }
});

test('việc mất không rõ lý do vẫn cảnh báo: hủy không nhãn, xóa hẳn, đổi trạng thái mà không để lại dấu', async () => {
  for (const f of [
    (m, i) => huy(m.env, i),
    (m, i) => huy(m.env, i, 'Không cần nữa'),
    (m, i) => m.db.prepare('DELETE FROM viec WHERE id = ?').run(i),
    (m, i) => m.db.prepare("UPDATE viec SET trang_thai = 'huy' WHERE id = ?").run(i),
  ]) {
    const m = await moiTruong();
    assert.match(await m.mat((i) => f(m, i)), /^Cảnh báo: 12 việc biến mất trong một giờ \(12 chưa xong\)/);
  }
});

test('lần Bỏ cũ đã mở lại không che việc mất về sau; việc có lý do không tính vào số và danh sách của cảnh báo', async () => {
  const m = await moiTruong();
  assert.equal(await m.mat(async (i) => { await bo(m.env, i); await suaViec(m.env, 't', i, { trang_thai: 'mo' }); }), undefined);
  assert.match(await m.mat((i) => m.db.prepare("UPDATE viec SET trang_thai = 'huy' WHERE id = ?").run(i)), /^Cảnh báo: 12 việc/);

  const n = await moiTruong();
  const chu = await n.mat((i) => (i <= 6 ? bo(n.env, i) : huy(n.env, i)));
  assert.match(chu, /^Cảnh báo: 6 việc biến mất trong một giờ \(6 chưa xong\)/);
  assert.deepEqual([...chu.matchAll(/^- Nộp báo cáo (\d+)$/gm)].map((x) => Number(x[1])), [7, 8, 9, 10, 11, 12]);
  const k = await moiTruong();
  assert.equal(await k.mat((i) => (i <= 8 ? bo(k.env, i) : huy(k.env, i))), undefined, 'bốn việc không rõ lý do thì chưa tới ngưỡng');
});

test('nhãn dọn dữ liệu ở lần ghi xong hay mở lại, và dấu của tổ chức khác, không che việc mất về sau', async () => {
  const don = (tt) => (m, i) => suaViec(m.env, 't', i, { trang_thai: tt, ly_do: '[Sửa dữ liệu] Rà lại danh sách' });
  for (const dau of [
    don('xong'),
    async (m, i) => { await don('huy')(m, i); await don('mo')(m, i); },
    (m, i) => m.db.prepare("INSERT INTO nhat_ky_hanh_dong (to_chuc_id, nguon, loai, viec_id, luc) VALUES ('t2', 'telegram', 'nut_bo', ?, 'x')").run(i),
  ]) {
    const m = await moiTruong();
    assert.equal(await m.mat((i) => dau(m, i)), undefined);
    assert.match(await m.mat((i) => m.db.prepare("UPDATE viec SET trang_thai = 'huy' WHERE id = ?").run(i)), /^Cảnh báo: 12 việc/);
  }
});
