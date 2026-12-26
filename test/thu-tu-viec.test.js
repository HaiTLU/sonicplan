// Danh sách có giới hạn số dòng: việc hôm nay không bị việc trễ đẩy ra ngoài. Từ 26/12/2026 việc trễ giữ hạn thật nên dồn lại nhiều hơn trước.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyApi } from '../src/api.js';
import { CONG_CU } from '../src/mcp.js';
import { maHoa } from '../src/ma-hoa.js';
import { biMatWebhook, lenhViec, nhanWebhook } from '../src/telegram.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { catChoAi, thuTuDoc, xepDeDoc } from '../src/viec-qua-gio.js';

const phien = { nguoi_dung: { id: 'nd' }, to_chuc: { id: 'tc1', vai_tro: 'chu' }, cac_to_chuc: [{ id: 'tc1' }] };
const goi = async (env, duong) => { const url = new URL(`http://x${duong}`); return (await xuLyApi(new Request(url), env, phien, url)).json(); };

// 35 việc trễ, 2 việc hôm nay (một việc có giờ), 2 việc sắp tới, 1 việc chưa có hạn.
function dung() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('tc1', 'T', '2026-01-01')");
  const homNay = ngayVN();
  const them = (ten, han, gio = null, sao = 0) => db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, sao, tao_luc, cap_nhat_luc) VALUES ('tc1', ?, 'mo', ?, ?, ?, 'x', 'x')").run(ten, han, gio, sao);
  for (let i = 35; i >= 1; i--) them(`trễ ${i} ngày`, congNgay(homNay, -i), null, i === 9 ? 1 : 0);
  them('chưa có hạn', null);
  them('ba ngày nữa', congNgay(homNay, 3));
  them('hôm nay', homNay);
  them('mai', congNgay(homNay, 1));
  them('hôm nay 14:00', homNay, '14:00');
  return { db, homNay, env: { CSDL: d1(db) } };
}
const DAU = ['hôm nay 14:00', 'hôm nay', 'trễ 9 ngày', 'trễ 1 ngày', 'trễ 2 ngày'];

test('câu SQL xếp giống hàm xepDeDoc', () => {
  const { db, homNay } = dung();
  // Cùng ngày thì theo giờ, cùng giờ thì việc mới trước: ở cả bốn nhóm.
  const them = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('k', 'x', 'mo', ?, ?, 'x', 'x')");
  for (const han of [homNay, congNgay(homNay, -4), congNgay(homNay, 5), null]) for (const gio of [null, '15:00', '08:00', '15:00', null]) them.run(han, gio);
  const doc = (tc) => db.prepare(`SELECT v.id, v.tieu_de, v.han_ngay, v.gio_hen, v.sao FROM viec v WHERE v.to_chuc_id = ?1 ORDER BY ${thuTuDoc('?2', 'v.')}`).all(tc, homNay).map((v) => ({ ...v }));
  const ma = (ds) => ds.map((v) => v.id);
  for (const tc of ['tc1', 'k']) assert.deepEqual(ma(doc(tc)), ma(xepDeDoc([...doc(tc)].reverse(), homNay)));
  const sql = doc('tc1');
  const ten = (ds) => ds.map((v) => v.tieu_de);
  assert.deepEqual(ten(sql).slice(0, 5), DAU);
  assert.deepEqual(ten(sql).slice(-3), ['mai', 'ba ngày nữa', 'chưa có hạn']);
});

test('thứ tự đọc: hôm nay theo giờ, việc trễ, việc sắp tới, việc chưa có hạn', () => {
  const v = [{ id: 1 }, { id: 2, han_ngay: '2026-12-16' }, { id: 3, han_ngay: '2026-12-13' }, { id: 4, han_ngay: '2026-12-14', gio_hen: '15:00' }, { id: 5, han_ngay: '2026-12-14', gio_hen: '08:00' }];
  assert.deepEqual(xepDeDoc(v, '2026-12-14').map((x) => x.id), [5, 4, 3, 2, 1]);
});

test('danh sách cắt cho AI: việc trễ chiếm tối đa một nửa, trừ khi phần còn lại không đủ việc', () => {
  const nhieu = (n, han) => Array.from({ length: n }, () => ({ han_ngay: han }));
  const dem = (ds) => ['2026-12-14', '2026-12-10', '2026-12-20', undefined].map((han) => ds.filter((v) => v.han_ngay === han).length);
  const cat = (nay, tre, toi, chua, toiDa) => dem(catChoAi([...nhieu(nay, '2026-12-14'), ...nhieu(tre, '2026-12-10'), ...nhieu(toi, '2026-12-20'), ...nhieu(chua)], '2026-12-14', toiDa));
  assert.deepEqual(cat(4, 50, 50, 50, 30), [4, 15, 11, 0]);
  assert.deepEqual(cat(4, 50, 3, 2, 30), [4, 21, 3, 2]);
  assert.deepEqual(cat(2, 3, 4, 1, 30), [2, 3, 4, 1]);
  assert.deepEqual(cat(40, 50, 3, 2, 30), [30, 0, 0, 0]);
});

test('35 việc trễ: Claude (MCP), lệnh /viec và trang điều hành vẫn thấy việc hôm nay trước', async () => {
  const { db, env, homNay } = dung();
  const xemTongQuan = () => CONG_CU.find((c) => c.name === 'sonicplan_tong_quan').chay(env, 'tc1', {});
  const tq = await xemTongQuan();
  assert.deepEqual([tq.viec_dang_mo, tq.viec_qua_han, tq.viec_han_hom_nay], [40, 35, 2]);
  assert.deepEqual(Object.keys(tq.viec_qua_han_va_hom_nay[0]), ['id', 'tieu_de', 'han_ngay', 'gio_hen']);
  assert.equal(tq.viec_qua_han_va_hom_nay.length, 20);
  const hop = db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, sao, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban', 'mo', ?, '09:00', 1, '2026-01-01', 'x') RETURNING id").get(congNgay(homNay, -1)).id;
  assert.deepEqual(await xemTongQuan(), tq, 'cuộc hẹn đã qua giờ không vào danh sách và số đếm Claude đọc');
  db.prepare('DELETE FROM viec WHERE id = ?').run(hop);
  assert.deepEqual(tq.viec_qua_han_va_hom_nay.slice(0, 5).map((v) => v.tieu_de), DAU);
  const dong = (await lenhViec(env, 'tc1')).split('\n').slice(1);
  assert.equal(dong.length, 12);
  for (const [i, ten] of DAU.entries()) assert.ok(dong[i].includes(ten), `${dong[i]} phải là ${ten}`);
  const bang = await goi(env, '/api/dashboard/core');
  assert.deepEqual(bang.viec.slice(0, 5).map((v) => v.tieu_de), ['hôm nay 14:00', 'hôm nay', 'trễ 1 ngày', 'trễ 2 ngày', 'trễ 3 ngày']);
});

test('Claude đọc danh sách việc mở có giới hạn dòng: việc hôm nay trước, rồi việc trễ', async () => {
  const { env } = dung();
  const cc = CONG_CU.find((c) => c.name === 'sonicplan_ds_viec');
  assert.deepEqual((await cc.chay(env, 'tc1', { gioi_han: 5 })).viec.map((v) => v.tieu_de), DAU);
  assert.match(cc.description, /hôm nay trước/);
});

test('lệnh /chat và /hoi trên Telegram: AI nhận việc hôm nay trước, không nhận cuộc hẹn đã qua', async () => {
  const { db, env, homNay } = dung();
  const khoa = Buffer.alloc(32, 7).toString('base64');
  const dat = db.prepare('INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?, ?, ?)');
  dat.run('', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, khoa));
  dat.run('tc1', 'telegram_chat_id', '99');
  db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, han_ngay, gio_hen, tao_luc, cap_nhat_luc) VALUES ('tc1', 'Họp giao ban', 'mo', ?, '09:00', '2026-01-01', 'x')").run(congNgay(homNay, -1));
  for (let i = 0; i < 3; i++) db.exec("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc) VALUES ('tc1', 'chưa có hạn', 'mo', 'x', 'x')");
  const daHoi = [];
  Object.assign(env, { KHOA_MA_HOA: khoa, AI: { run: async (_m, { messages }) => { daHoi.push(messages.map((x) => x.content).join('\n')); return { response: 'Đã rõ.' }; } } });
  const that = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ ok: true, result: {} });
  try {
    for (const text of ['/chat tôi còn việc gì', '/hoi tôi còn việc gì']) {
      const cho = [];
      const r = new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook('123456:abc') }, body: JSON.stringify({ update_id: 1, message: { message_id: 1, text, chat: { id: 99, type: 'private' }, from: { id: 99 } } }) });
      await nhanWebhook(r, env, { waitUntil: (p) => cho.push(p) });
      await Promise.all(cho);
    }
  } finally { globalThis.fetch = that; }
  assert.equal(daHoi.length, 2);
  for (const [i, chu] of daHoi.entries()) {
    assert.doesNotMatch(chu, /Họp giao ban/);
    assert.ok(chu.indexOf('hôm nay 14:00') > 0 && chu.indexOf('hôm nay 14:00') < chu.indexOf('trễ 9 ngày'));
    // 35 việc trễ nhường chỗ cho việc sắp tới và việc chưa có hạn: hỏi "mai tôi có việc gì" thì AI phải thấy việc ngày mai.
    for (const ten of ['mai (hạn', 'ba ngày nữa (hạn']) assert.ok(chu.includes(ten), ten);
    assert.deepEqual([chu.match(/trễ \d+ ngày/g).length, chu.match(/chưa có hạn/g).length], [[22, 4], [32, 4]][i], 'tối đa 30 việc cho /chat, 40 việc cho /hoi');
    assert.match(chu, [/còn 13 việc đang mở khác/, /còn 3 việc đang mở khác/][i], 'AI biết danh sách chưa đủ');
  }
});

test('thẻ "Việc sắp tới" ở Tổng quan cũ: hôm nay, các ngày tới, rồi mới tới việc trễ gần nhất', async () => {
  const { env } = dung();
  assert.deepEqual((await goi(env, '/api/tong-quan')).viec_sap_toi.map((v) => v.tieu_de),
    ['hôm nay 14:00', 'hôm nay', 'mai', 'ba ngày nữa', 'trễ 1 ngày', 'trễ 2 ngày', 'trễ 3 ngày', 'trễ 4 ngày']);
});
