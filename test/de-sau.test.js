// Mục Để sau (PM chốt 26/12/2026): việc đã cất không nằm trong danh sách hằng ngày nào, vẫn thấy ở trang Việc và qua MCP; cất và đưa về bằng tay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { xuLyApi } from '../src/api.js';
import { xuLyDashboard } from '../src/api/dashboard.js';
import { xuLyLuong } from '../src/api/luong.js';
import { xuLyTaiKhoan } from '../src/api/tai-khoan.js';
import { xuLyTongQuan } from '../src/api/tong-quan.js';
import { xuLyViec } from '../src/api/viec.js';
import { gomDauVao } from '../src/de-xuat-tro-ly.js';
import { dsDuAnKemSo, lichSuDuAn } from '../src/du-an.js';
import { xuLyGame } from '../src/game.js';
import { layHieuSuat } from '../src/hieu-suat.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { CONG_CU } from '../src/mcp.js';
import { dsNguoi } from '../src/nguoi.js';
import { nhacViec } from '../src/nhac-viec.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { lenhViec } from '../src/telegram.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { dangLam } from '../src/tro-ly-dang-lam.js';
import { nhacViecGiao } from '../src/viec-giao.js';
import { tachViecChoToChuc } from '../src/viec.js';
import { catDeSau } from '../src/viec-qua-gio.js';

const NAY = ngayVN();
const CU = '2026-01-05T00:00:00.000Z';
const DEM = new Date(Date.now() - 86400000).toISOString();
const phien = { to_chuc: { id: 't', vai_tro: 'chu' }, nguoi_dung: { id: 'u' }, email: 'a@vi-du.vn' };

function moi(...ds) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', 'x'); INSERT INTO du_an (id, to_chuc_id, ten, tao_luc) VALUES (1, 't', 'Dự án A', 'x')");
  const them = (v) => {
    const cot = { to_chuc_id: 't', trang_thai: 'mo', nguon: 'zalo', tao_luc: CU, cap_nhat_luc: 'x', ...v };
    return Number(db.prepare(`INSERT INTO viec (${Object.keys(cot)}) VALUES (${Object.keys(cot).map(() => '?')})`).run(...Object.values(cot)).lastInsertRowid);
  };
  ds.forEach(them);
  const env = { CSDL: d1(db) };
  const goi = async (xuLy, duong, method = 'GET', than) => (await xuLy(new Request(`https://x${duong}`, { method, ...(than ? { body: JSON.stringify(than) } : {}) }), env, phien, new URL(`https://x${duong}`))).json();
  const mcp = (ten, a = {}) => CONG_CU.find((c) => c.name === ten).chay(env, 't', a);
  return { db, env, them, goi, mcp, doc: (cot, id) => db.prepare(`SELECT ${cot} AS x FROM viec WHERE id = ?`).get(id).x };
}
// Hai việc giống nhau mọi mặt, chỉ khác là việc thứ hai đã cất.
const doi = (v) => [{ tieu_de: 'Còn làm', ...v }, { tieu_de: 'Đã cất', ...v, de_sau_luc: DEM }];

test('các con số và danh sách trên web không tính việc trong Để sau', async () => {
  const { goi, env } = moi(...doi({ han_ngay: '2026-01-10', du_an_id: 1, uu_tien: 'cao', nhom: 'claude_tu_lam' }), ...doi({ han_ngay: NAY, gio_hen: '23:59' }));
  const tq = await goi(xuLyTongQuan, '/api/tong-quan');
  assert.deepEqual([tq.so_lieu.viec_mo, tq.so_lieu.viec_qua_han, tq.so_lieu.viec_hom_nay], [2, 1, 1]);
  assert.deepEqual(tq.viec_sap_toi.map((v) => v.tieu_de), ['Còn làm', 'Còn làm']);
  assert.deepEqual([tq.du_an[0].mo, tq.du_an[0].qua_han], [1, 1]);
  assert.doesNotMatch(JSON.stringify(tq), /Đã cất/);
  assert.equal((await goi(xuLyTaiKhoan, '/api/dem')).viec_mo, 2);
  const db = await goi(xuLyDashboard, '/api/dashboard/core');
  assert.deepEqual([db.viec.length, db.so_lieu.viec_mo, db.so_lieu.viec_qua_han, db.so_lieu.viec_hom_nay, db.so_lieu.viec_uu_tien], [2, 2, 1, 1, 1]);
  const lg = await goi(xuLyLuong, '/api/luong');
  assert.deepEqual([lg.so_lieu.viec_mo, lg.so_lieu.nhac_sap_toi], [2, 1]);
  const [da] = await dsDuAnKemSo(env, 't');
  assert.deepEqual([da.dang_mo, da.qua_han, da.de_sau], [1, 1, 1]);
  const ls = await lichSuDuAn(env, 't', 1);
  assert.deepEqual([ls.dang_mo, ls.de_sau], [1, 1]);
  const hs = await layHieuSuat(env, 't');
  assert.deepEqual([hs.mo.length, hs.tai.so_viec_hom_nay], [2, 2]);
  assert.doesNotMatch(JSON.stringify(await (await xuLyGame(new Request('https://x/api/game'), env, 't', '/api/game')).json()), /Đã cất/);
});

test('việc con nằm trong Để sau vẫn tính vào số đếm của việc cha, nhưng không hiện thành một việc đang làm', async () => {
  const con = (v) => ({ tieu_de: 'Con đã cất', viec_cha_id: 1, han_ngay: '2026-01-10', han_goc: '2026-01-10', de_sau_luc: DEM, ...v });
  const xong = { trang_thai: 'xong', xong_luc: DEM };
  const { env, goi } = moi({ tieu_de: 'Việc cha', han_ngay: NAY }, con({ phut_uoc: 60 }), { tieu_de: 'Con 1', viec_cha_id: 1, ...xong }, { tieu_de: 'Con 2', viec_cha_id: 1, ...xong },
    // Việc cha cũng đã cất, hay đã đóng: việc con trong Để sau không hiện ở đâu cả.
    { tieu_de: 'Cha đã cất', de_sau_luc: DEM }, con({ viec_cha_id: 5 }), { tieu_de: 'Cha xong', ...xong }, con({ viec_cha_id: 7 }));
  const hs = await goi(xuLyApi, '/api/hieu-suat');
  assert.deepEqual(hs.mo.map((v) => [v.tieu_de, v.con]), [['Việc cha', { tong: 3, xong: 2, phut_con_lai: 60 }]]);
  assert.deepEqual([hs.dung_han.qua_han_mo, hs.tai.so_viec_hom_nay, hs.tai.phut_hom_nay], [0, 1, 0]);
  const g = await goi(xuLyApi, '/api/game');
  assert.deepEqual(g.man.quai.map((q) => [q.tieu_de, q.mau, q.con.tong, q.con.xong]), [['Việc cha', 60, 3, 2]]);
  assert.deepEqual(g.man.lang_thang, []);
});

test('AI không gợi ý, không chấm việc trong Để sau; tin báo việc mới và số việc đang giao cũng không tính việc đó', async () => {
  const { db, env, doc } = moi(...doi({ han_ngay: NAY, giao_cho: 'Lan', tao_luc: `${NAY}T02:00:00.000Z` }), { tieu_de: 'Đã cất', giao_cho: 'Hoa', de_sau_luc: DEM });
  env.KHOA_MA_HOA = Buffer.alloc(32, 7).toString('base64');
  await ghiCaiDat(env, '', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, env.KHOA_MA_HOA));
  await ghiCaiDat(env, 't', 'telegram_chat_id', '99');
  await ghiCaiDat(env, 't', 'bao_viec_luc', `${NAY}T01:00:00.000Z`);
  const hoi = [];
  const tin = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (_u, o) => { tin.push(JSON.parse(o.body).text); return Response.json({ ok: true, result: {} }); };
  try {
    for (const [ma, tra] of [['goi-y', (await AI_GOI_Y.run()).response], ['cham-viec', '[{"id":1,"do_nang":"vua","phut":30}]'], ['bao-viec-moi', '']]) {
      env.AI = { run: async (_mo, o) => { hoi.push(o.messages.at(-1).content); return { response: tra }; } };
      await CAC_TAC_VU[ma](env, `${NAY}T03:00:00.000Z`);
    }
  } finally { globalThis.fetch = that; }
  assert.deepEqual([hoi.length, tin.length], [2, 1]);
  for (const x of [...hoi, ...tin]) { assert.match(x, /Còn làm/); assert.doesNotMatch(x, /Đã cất/); }
  assert.deepEqual([doc('do_nang', 1), doc('do_nang', 2), doc('ghi_chu', 2)], ['vua', null, null]);
  // Người chỉ còn việc trong Để sau vẫn có trong danh sách, để còn mở ra tìm việc đó.
  assert.deepEqual((await dsNguoi(env, 't')).map((n) => [n.ten, n.so_viec]), [['Lan', 1], ['Hoa', 0]]);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM viec WHERE de_sau_luc IS NOT NULL').get().n, 2);
});

test('trợ lý, Telegram và tổng quan của MCP không nêu việc trong Để sau', async () => {
  const { env, mcp } = moi(...doi({ han_ngay: NAY, gio_hen: '23:59', tao_luc: DEM }), ...doi({ han_ngay: '2026-01-10', giao_cho: 'Lan', hoi_lai_ngay: NAY }));
  const viec = await lenhViec(env, 't');
  assert.equal(viec.match(/Còn làm/g).length, 2);
  assert.doesNotMatch(viec, /Đã cất/);
  const tq = await mcp('sonicplan_tong_quan');
  assert.deepEqual([tq.viec_dang_mo, tq.viec_qua_han, tq.viec_han_hom_nay, tq.viec_de_sau, tq.viec_qua_han_va_hom_nay.length], [2, 1, 1, 2, 2]);
  const vao = await gomDauVao(env, 't', new Date().toISOString(), DEM);
  assert.deepEqual([vao.viec.map((v) => v.tieu_de), vao.lich.map((v) => v.tieu_de)], [['Còn làm'], ['Còn làm']]);
  assert.deepEqual((await dangLam(env, 't')).giao.map((v) => v.tieu_de), ['Còn làm']);
});

test('tin mới nói tới việc đang ở Để sau: AI vẫn thấy việc đó để gắn tin, và việc rời Để sau', async () => {
  const { env, db } = moi({ tieu_de: 'Báo giá máy chiếu', han_ngay: congNgay(NAY, -20), de_sau_luc: DEM });
  db.exec("INSERT INTO tin_nhan (id, to_chuc_id, nguon, ma_goc, nguoi_gui, tieu_de, noi_dung, thoi_diem, tao_luc) VALUES (1, 't', 'email', 'a', 'Cong ty A', 'Re: Báo giá máy chiếu', 'Em gửi anh báo giá máy chiếu ạ', '" + new Date().toISOString() + "', '" + new Date().toISOString() + "')");
  let hoi = '';
  env.AI = { run: async (_mo, o) => { hoi += o.messages.at(-1).content; return { response: JSON.stringify({ viec: [], lien_ket: [{ viec: 'V1', tin_so: 1, tien_do: 'Đã có báo giá' }] }) }; } };
  await tachViecChoToChuc(env, 't');
  assert.match(hoi, /\[V1\] Báo giá máy chiếu/);
  assert.equal(db.prepare('SELECT de_sau_luc FROM viec').get().de_sau_luc, null);
});

test('bấm Gộp một việc vào việc đang ở Để sau: việc đó về lại danh sách, dù không nhận hạn mới', async () => {
  const { db, goi, doc } = moi({ tieu_de: 'Báo giá máy chiếu', han_ngay: congNgay(NAY, -20), de_sau_luc: DEM }, { tieu_de: 'Xin báo giá máy chiếu mới' });
  db.exec(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc) VALUES ('t', 2, 'nghi_trung', 'Có thể trùng việc #1 "Báo giá máy chiếu" (giống 80%)', 'x')`);
  assert.equal((await goi(xuLyViec, '/api/viec/2/gop', 'POST')).ok, true);
  assert.deepEqual([doc('trang_thai', 1), doc('de_sau_luc', 1), doc('han_ngay', 1), doc('trang_thai', 2)], ['mo', null, congNgay(NAY, -20), 'huy']);
});

test('không nhắc giờ, không nhắc hỏi lại, không nâng ưu tiên việc trong Để sau', async () => {
  const { db, env } = moi(...doi({ han_ngay: '2026-12-16', gio_hen: '10:00' }), ...doi({ han_ngay: '2026-12-16', giao_cho: 'Lan', hoi_lai_ngay: '2026-12-16' }));
  env.KHOA_MA_HOA = Buffer.alloc(32, 7).toString('base64');
  await ghiCaiDat(env, '', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, env.KHOA_MA_HOA));
  await ghiCaiDat(env, 't', 'telegram_chat_id', '99');
  const tin = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (_u, o) => { tin.push(JSON.parse(o.body).text); return Response.json({ ok: true, result: {} }); };
  try {
    await nhacViec(env, '2026-12-16T03:00:00.000Z');
    await nhacViecGiao(env, 't', '2026-12-16T01:00:00.000Z');
  } finally { globalThis.fetch = that; }
  assert.equal(tin.length, 2);
  assert.doesNotMatch(tin.join('\n'), /Đã cất/);
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-12-16T16:00:00.000Z');
  assert.deepEqual(db.prepare("SELECT DISTINCT tieu_de FROM viec WHERE uu_tien = 'cao'").all().map((v) => v.tieu_de), ['Còn làm']);
});

test('giao việc sang GitHub: việc trong Để sau không được mở issue', async () => {
  const { db, env } = moi(...doi({ nhom: 'claude_tu_lam' }));
  env.KHOA_MA_HOA = Buffer.alloc(32, 7).toString('base64');
  await ghiCaiDat(env, 't', 'tich_hop_github', await maHoa({ token: 'x', repo: 'a/b', nhan: 'viec' }, env.KHOA_MA_HOA));
  await ghiCaiDat(env, 't', 'luong_bat_giao-github', '1');
  const mo = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (_u, o) => { mo.push(JSON.parse(o.body).title); return Response.json({ number: 5, html_url: 'https://github.com/a/b/issues/5' }); };
  try { await CAC_TAC_VU['giao-github'](env); } finally { globalThis.fetch = that; }
  assert.deepEqual(mo, ['Còn làm']);
  assert.deepEqual(db.prepare('SELECT github_issue AS x FROM viec ORDER BY id').all().map((v) => v.x), [5, null]);
});

test('trang Việc và MCP vẫn thấy việc đã cất, xếp sau mọi việc hằng ngày, kèm lúc cất', async () => {
  const { goi, mcp } = moi(...doi({ han_ngay: '2026-01-10' }));
  assert.deepEqual((await goi(xuLyViec, '/api/viec')).viec.map((v) => [v.tieu_de, v.de_sau_luc]), [['Còn làm', null], ['Đã cất', DEM]]);
  assert.deepEqual((await mcp('sonicplan_ds_viec')).viec.map((v) => v.de_sau_luc), [null, DEM]);
  assert.equal((await mcp('sonicplan_chi_tiet_viec', { id: 2 })).viec.de_sau_luc, DEM);
});

test('cất và đưa về bằng tay: ghi lịch sử và nhật ký; đưa về rồi thì 7 ngày sau máy mới cất lại; việc đã đóng thì không cất', async () => {
  const { db, env, goi, them, doc } = moi({ tieu_de: 'Việc A', han_ngay: '2026-01-10' });
  const sua = (id, than) => goi(xuLyApi, `/api/viec/${id}`, 'PATCH', than);
  const suKien = () => db.prepare('SELECT loai FROM viec_su_kien ORDER BY id').all().map((r) => r.loai);
  const nhatKy = () => db.prepare('SELECT loai FROM nhat_ky_hanh_dong ORDER BY id').all().map((r) => r.loai);
  assert.deepEqual(await sua(1, { de_sau: true }), { ok: true });
  const luc = doc('de_sau_luc', 1);
  assert.ok(Date.now() - Date.parse(luc) < 60000);
  assert.deepEqual([suKien(), nhatKy()], [['de_sau'], ['web_de_sau']]);
  await sua(1, { de_sau: true });
  assert.deepEqual([doc('de_sau_luc', 1), suKien()], [luc, ['de_sau']], 'cất lần nữa thì không đổi gì');
  await sua(1, { de_sau: false });
  assert.deepEqual([doc('de_sau_luc', 1), doc('han_ngay', 1), suKien(), nhatKy()], [null, '2026-01-10', ['de_sau', 'dua_ve'], ['web_de_sau', 'web_dua_ve']]);
  assert.equal(await catDeSau(env, 't', new Date().toISOString()), 0);
  assert.equal(await catDeSau(env, 't', new Date(Date.now() + 8 * 86400000).toISOString()), 1);
  await sua(1, { han_ngay: congNgay(NAY, 1) });
  assert.equal(doc('de_sau_luc', 1), null, 'đặt hạn mới là đưa về');
  const xong = them({ tieu_de: 'Việc B', trang_thai: 'xong' });
  assert.match((await sua(xong, { de_sau: true })).loi, /đã đóng/);
  assert.equal(doc('de_sau_luc', xong), null);
});

test('chỉ sửa ghi chú, giờ, sao, ưu tiên cũng là động tới: việc chưa bị cất trong 7 ngày; lưu mà không đổi gì thì không tính', async () => {
  const co = async (than) => {
    const { db, env, goi } = moi({ tieu_de: 'Việc A', han_ngay: '2026-01-10', ghi_chu: 'cũ', gio_hen: '09:00', uu_tien: 'vua', sao: 0 });
    await goi(xuLyApi, '/api/viec/1', 'PATCH', than);
    const nk = db.prepare('SELECT loai, sau FROM nhat_ky_hanh_dong').all().map((r) => `${r.loai}:${r.sau}`);
    return [nk, await catDeSau(env, 't', new Date().toISOString())];
  };
  assert.deepEqual(await co({ ghi_chu: 'mới', gio_hen: '10:00' }), [['web_sua:ghi_chu,gio_hen'], 0]);
  assert.deepEqual(await co({ uu_tien: 'cao' }), [['web_sua:uu_tien'], 0]);
  assert.deepEqual(await co({ sao: true }), [['web_sua:sao'], 0]);
  assert.deepEqual(await co({ ghi_chu: 'cũ', gio_hen: '09:00', uu_tien: 'vua', sao: false, buoi: null, mau: null, tieu_de: 'Việc A', han_ngay: '2026-01-10' }), [[], 1], 'ngăn sửa gửi lại mọi ô, ô không đổi thì bỏ qua');
  assert.deepEqual(await co({ ghi_chu: 'mới', ly_do: '[Sửa dữ liệu] gộp' }), [['web_sua:ghi_chu'], 1], 'lần dọn dữ liệu không phải người dùng động tới');
});

test('nói rõ là cất thì phải cất: gửi kèm hạn mới hay gắn sao, việc vẫn nằm trong Để sau và giữ lúc cất cũ', async () => {
  const han = congNgay(NAY, 60);
  const cat = async (sua) => {
    const m = moi({ tieu_de: 'Việc A', han_ngay: '2026-01-10', de_sau_luc: DEM });
    await sua(m);
    return [m.doc('de_sau_luc', 1), m.doc('han_ngay', 1), m.doc('sao', 1), m.db.prepare('SELECT loai FROM viec_su_kien ORDER BY id').all().map((r) => r.loai).join()];
  };
  assert.deepEqual(await cat(({ goi }) => goi(xuLyApi, '/api/viec/1', 'PATCH', { de_sau: true, han_ngay: han })), [DEM, han, 0, 'sua_han']);
  assert.deepEqual(await cat(({ goi }) => goi(xuLyApi, '/api/viec/1', 'PATCH', { de_sau: true, sao: true })), [DEM, '2026-01-10', 1, '']);
  assert.deepEqual(await cat(({ mcp }) => mcp('sonicplan_sua_viec', { id: 1, de_sau: true, han_ngay: han })), [DEM, han, 0, 'sua_han']);
  assert.deepEqual(await cat(({ goi }) => goi(xuLyApi, '/api/viec/1', 'PATCH', { han_ngay: han })), [null, han, 0, 'sua_han'], 'chỉ đổi hạn thì vẫn là đưa về');
});

test('đưa về, mở lại khi dọn dữ liệu cũng là vừa động tới: lượt dọn cùng ngày không cất lại', async () => {
  const lyDo = '[Sửa dữ liệu] đóng nhầm';
  for (const [cot, than] of [[{ de_sau_luc: DEM }, { de_sau: false }], [{ trang_thai: 'xong', xong_luc: DEM }, { trang_thai: 'mo' }]]) {
    const { env, mcp, doc } = moi({ tieu_de: 'Việc A', han_ngay: '2026-01-10', ...cot });
    await mcp('sonicplan_sua_viec', { id: 1, ...than, ly_do: lyDo });
    assert.equal(await catDeSau(env, 't', new Date().toISOString()), 0, JSON.stringify(than));
    assert.deepEqual([doc('trang_thai', 1), doc('de_sau_luc', 1)], ['mo', null]);
    assert.equal(await catDeSau(env, 't', new Date(Date.now() + 8 * 86400000).toISOString()), 1);
  }
});

// Mỗi thao tác của người dùng trên một việc trễ 10 ngày phải để lại dấu, nếu không lượt dọn cùng ngày cất luôn việc vừa động tới.
const AI_GOI_Y = { run: async () => ({ response: JSON.stringify({ nhom: 3, lyDo: 'cần tự làm', cacBuoc: ['Gọi hỏi lại', 'Gửi bản cuối'], viec_con: [{ tieu_de: 'Gom số liệu', phut: 30 }, { tieu_de: 'Viết nháp', phut: 60 }] }) }) };
const hieuSuat = (than) => ({ goi }) => goi(xuLyApi, '/api/hieu-suat/viec/1', 'PATCH', than);
for (const [ten, cot, lam, dau] of [
  ['bấm Bắt đầu rồi Dừng', {}, async (m) => { await hieuSuat({ hanh_dong: 'bat_dau' })(m); await hieuSuat({ hanh_dong: 'dung' })(m); }, ['web_bat_dau', 'web_dung']],
  ['bấm Dừng việc bắt đầu từ mấy hôm trước', { bat_dau_luc: '2026-01-07T00:00:00.000Z' }, hieuSuat({ hanh_dong: 'dung' }), ['web_dung']],
  ['tự chấm độ nặng và số phút', {}, hieuSuat({ hanh_dong: 'cham', do_nang: 'nang', phut_uoc: 90 }), ['web_cham']],
  ['nhờ AI chia thành việc con', {}, ({ goi }) => goi(xuLyApi, '/api/hieu-suat/viec/1/chia', 'POST'), ['web_chia']],
  ['tạo việc con', {}, ({ goi }) => goi(xuLyApi, '/api/hieu-suat/viec/1/tao-con', 'POST', { viec_con: [{ tieu_de: 'Gom số liệu', phut: 30 }, { tieu_de: 'Viết nháp', phut: 60 }] }), ['web_tach_con']],
  ['nhờ AI gợi ý cách làm', {}, ({ goi }) => goi(xuLyApi, '/api/viec/1/goi-y', 'POST'), ['web_goi_y']],
  ['soạn prompt', {}, ({ goi }) => goi(xuLyApi, '/api/claude/soan-prompt', 'POST', { viec_ids: [1] }), ['web_soan_prompt']],
  ['mở từ thông báo', {}, ({ goi }) => goi(xuLyApi, '/api/viec/1'), ['web_mo_viec']],
  ['mở ngăn sửa', {}, ({ goi }) => goi(xuLyApi, '/api/viec/1/prompt'), ['web_mo_viec']],
  ['mở khung hỏi tiến độ', { giao_cho: 'Lan' }, ({ goi }) => goi(xuLyApi, '/api/viec/1/nhap-hoi'), ['web_mo_viec']],
  ['bỏ đề xuất dời hạn của trợ lý', {}, ({ db, goi }) => {
    db.prepare("INSERT INTO de_xuat_tro_ly (id, to_chuc_id, loai, tieu_de, du_lieu, khoa, tao_luc) VALUES (1, 't', 'doi_han', 'T', ?, 'k', ?)").run(JSON.stringify({ viec_id: 1, han_moi: congNgay(NAY, 3) }), new Date().toISOString());
    return goi(xuLyApi, '/api/de-xuat-tro-ly/1/bo', 'POST');
  }, ['de_xuat_bo']],
]) {
  test(`động tới việc trễ 10 ngày thì chưa bị cất vào Để sau: ${ten}`, async () => {
    const m = moi({ tieu_de: 'Khảo sát bạn đọc 2031', han_ngay: congNgay(NAY, -10), ...cot });
    m.env.AI = AI_GOI_Y;
    const kq = await lam(m);
    assert.equal(kq?.loi, undefined);
    assert.equal(await catDeSau(m.env, 't', new Date().toISOString()), 0);
    assert.match(await lenhViec(m.env, 't'), /Khảo sát bạn đọc 2031/);
    assert.deepEqual(m.db.prepare('SELECT nguon, loai, viec_id FROM nhat_ky_hanh_dong ORDER BY id').all().map((r) => `${r.nguon} ${r.loai} ${r.viec_id}`), dau.map((x) => `web ${x} 1`));
    await catDeSau(m.env, 't', new Date(Date.now() + 8 * 86400000).toISOString());
    assert.ok(m.doc('de_sau_luc', 1), 'quá 7 ngày không ai động tới nữa thì cất');
  });
}

test('động tới việc con cũng là động tới việc cha: hôm nay mới xong, bắt đầu hay sửa một việc con thì cha trễ 10 ngày chưa bị cất', async () => {
  const cha = async (lam, con = {}) => {
    const m = moi({ tieu_de: 'Khảo sát bạn đọc 2031', han_ngay: congNgay(NAY, -10) }, { tieu_de: 'Gom số liệu', viec_cha_id: 1, ...con });
    await lam(m);
    await catDeSau(m.env, 't', new Date().toISOString());
    return m.doc('de_sau_luc', 1);
  };
  const goiCon = (duong, than) => ({ goi }) => goi(xuLyApi, duong, 'PATCH', than);
  assert.equal(await cha(goiCon('/api/viec/2', { trang_thai: 'xong' })), null);
  assert.equal(await cha(goiCon('/api/hieu-suat/viec/2', { hanh_dong: 'bat_dau' })), null);
  assert.equal(await cha(goiCon('/api/viec/2', { ghi_chu: 'Đã có nửa số liệu' })), null);
  assert.ok(await cha(() => {}), 'không ai động tới cả cha lẫn con thì vẫn cất');
  assert.ok(await cha(goiCon('/api/viec/2', { ghi_chu: 'gộp', ly_do: '[Sửa dữ liệu] gộp' })), 'dọn dữ liệu ở việc con không phải người dùng động tới');
  assert.ok(await cha(goiCon('/api/viec/2', { trang_thai: 'xong' }), { viec_cha_id: null }), 'việc không phải con thì không liên quan');
});

test('mở một mã việc không có hoặc của tổ chức khác thì không ghi dấu động tới', async () => {
  const { db, goi } = moi({ tieu_de: 'Việc A', giao_cho: 'Lan', to_chuc_id: 'khac' });
  for (const p of ['1', '1/prompt', '1/nhap-hoi', '9', '9/prompt', '9/nhap-hoi']) await goi(xuLyApi, `/api/viec/${p}`);
  assert.deepEqual(db.prepare('SELECT * FROM nhat_ky_hanh_dong').all(), []);
});

test('kéo thả sắp xếp: chỉ việc vừa kéo là được động tới; mã lạ hoặc của tổ chức khác thì bỏ qua', async () => {
  const tre = { han_ngay: congNgay(NAY, -10) };
  const con = async (viecId, ids = [2, 1, 3]) => {
    const { db, env, goi } = moi({ tieu_de: 'Việc A', ...tre }, { tieu_de: 'Việc B', ...tre }, { tieu_de: 'Việc C', ...tre, to_chuc_id: 'khac' });
    assert.deepEqual(await goi(xuLyApi, '/api/viec/sap-xep', 'POST', { ids, viec_id: viecId }), { ok: true });
    await catDeSau(env, 't', new Date().toISOString());
    return [db.prepare("SELECT tieu_de FROM viec WHERE to_chuc_id = 't' AND de_sau_luc IS NULL").all().map((v) => v.tieu_de).join(), db.prepare('SELECT viec_id FROM nhat_ky_hanh_dong').get().viec_id];
  };
  assert.deepEqual(await con(1), ['Việc A', 1]);
  assert.deepEqual(await con('2'), ['Việc B', 2]);
  assert.deepEqual(await con(3), ['', null], 'việc của tổ chức khác');
  assert.deepEqual(await con(1, [2]), ['', null], 'mã không nằm trong danh sách gửi lên');
  assert.deepEqual(await con(undefined), ['', null], 'trang cũ chưa gửi mã thì vẫn lưu được thứ tự');
});

test('soạn prompt cho nhiều việc một lượt: việc nào trong lượt cũng được động tới', async () => {
  const tre = { han_ngay: congNgay(NAY, -10) };
  const { db, env, goi } = moi({ tieu_de: 'Việc A', ...tre }, { tieu_de: 'Việc B', ...tre }, { tieu_de: 'Việc C', ...tre });
  env.AI = AI_GOI_Y;
  assert.equal((await goi(xuLyApi, '/api/claude/soan-prompt', 'POST', { viec_ids: [1, 3] })).loi, undefined);
  assert.equal(await catDeSau(env, 't', new Date().toISOString()), 1);
  assert.deepEqual(db.prepare('SELECT tieu_de FROM viec WHERE de_sau_luc IS NULL ORDER BY id').all().map((v) => v.tieu_de), ['Việc A', 'Việc C']);
});

test('MCP: sonicplan_sua_viec cất và đưa về được, giữ nhãn dọn dữ liệu trong lịch sử; tạo việc thì không có lựa chọn này', async () => {
  const { db, mcp, doc } = moi({ tieu_de: 'Việc A' });
  const cc = (ten) => CONG_CU.find((c) => c.name === ten).inputSchema.properties;
  assert.equal(cc('sonicplan_sua_viec').de_sau.type, 'boolean');
  assert.ok(!('de_sau' in cc('sonicplan_tao_viec')));
  assert.deepEqual(await mcp('sonicplan_sua_viec', { id: 1, de_sau: true, ly_do: '[Sửa dữ liệu] mảng cũ' }), { id: 1, da_sua: ['de_sau'] });
  assert.ok(doc('de_sau_luc', 1));
  assert.deepEqual({ ...db.prepare('SELECT loai, ly_do FROM viec_su_kien').get() }, { loai: 'de_sau', ly_do: '[Sửa dữ liệu] mảng cũ' });
  await mcp('sonicplan_sua_viec', { id: 1, de_sau: false });
  assert.equal(doc('de_sau_luc', 1), null);
});
