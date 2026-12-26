// Danh sách có giới hạn số dòng: việc hôm nay không bị việc trễ đẩy ra ngoài. Từ 26/12/2026 việc trễ giữ hạn thật nên dồn lại nhiều hơn trước.
// Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyApi } from '../src/api.js';
import { CONG_CU } from '../src/mcp.js';
import { lenhViec } from '../src/telegram.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { thuTuDoc, xepDeDoc } from '../src/viec-qua-gio.js';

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
  const sql = db.prepare(`SELECT v.tieu_de, v.han_ngay, v.gio_hen, v.sao FROM viec v WHERE v.to_chuc_id = ?1 ORDER BY ${thuTuDoc('?2', 'v.')}`).all('tc1', homNay).map((v) => ({ ...v }));
  const ten = (ds) => ds.map((v) => v.tieu_de);
  assert.deepEqual(ten(sql), ten(xepDeDoc([...sql].reverse(), homNay)));
  assert.deepEqual(ten(sql).slice(0, 5), DAU);
  assert.deepEqual(ten(sql).slice(-3), ['mai', 'ba ngày nữa', 'chưa có hạn']);
});

test('thứ tự đọc: hôm nay theo giờ, việc trễ, việc sắp tới, việc chưa có hạn', () => {
  const v = [{ id: 1 }, { id: 2, han_ngay: '2026-12-16' }, { id: 3, han_ngay: '2026-12-13' }, { id: 4, han_ngay: '2026-12-14', gio_hen: '15:00' }, { id: 5, han_ngay: '2026-12-14', gio_hen: '08:00' }];
  assert.deepEqual(xepDeDoc(v, '2026-12-14').map((x) => x.id), [5, 4, 3, 2, 1]);
});

test('35 việc trễ: Claude (MCP), lệnh /viec và trang điều hành vẫn thấy việc hôm nay trước', async () => {
  const { env } = dung();
  const tq = await CONG_CU.find((c) => c.name === 'sonicplan_tong_quan').chay(env, 'tc1', {});
  assert.equal(tq.viec_qua_han, 35);
  assert.deepEqual(tq.viec_qua_han_va_hom_nay.slice(0, 5).map((v) => v.tieu_de), DAU);
  const dong = (await lenhViec(env, 'tc1')).split('\n').slice(1);
  assert.equal(dong.length, 12);
  for (const [i, ten] of DAU.entries()) assert.ok(dong[i].includes(ten), `${dong[i]} phải là ${ten}`);
  const bang = await goi(env, '/api/dashboard/core');
  assert.deepEqual(bang.viec.slice(0, 5).map((v) => v.tieu_de), ['hôm nay 14:00', 'hôm nay', 'trễ 1 ngày', 'trễ 2 ngày', 'trễ 3 ngày']);
});

test('thẻ "Việc sắp tới" ở Tổng quan cũ: hôm nay, các ngày tới, rồi mới tới việc trễ gần nhất', async () => {
  const { env } = dung();
  assert.deepEqual((await goi(env, '/api/tong-quan')).viec_sap_toi.map((v) => v.tieu_de),
    ['hôm nay 14:00', 'hôm nay', 'mai', 'ba ngày nữa', 'trễ 1 ngày', 'trễ 2 ngày', 'trễ 3 ngày', 'trễ 4 ngày']);
});
