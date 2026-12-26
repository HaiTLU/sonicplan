// Việc giao người khác: kiểm dữ liệu, nhắc một lần mỗi ngày, và không có đường nào tự gửi cho người được giao. Chạy: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { d1, dungCsdl } from './csdl-thu.js';
import { maHoa } from '../src/ma-hoa.js';
import { henHoiLai, kiemGiao, nhacViecGiao, nhapHoiTienDo, nutHoiLai, phanTichNutGiao } from '../src/viec-giao.js';
import { xuLyViec } from '../src/api/viec.js';
import { CAC_TAC_VU } from '../src/tac-vu.js';
import { timKhoaZalo } from '../src/api/tin.js';
import { biMatWebhook, nhanWebhook } from '../src/telegram.js';
import { banTinNgay } from '../src/ban-tin.js';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };

const SANG = '2026-12-14T01:00:00.000Z'; // 8h sáng 14/12 giờ Việt Nam
const KHOA = randomBytes(32).toString('base64');

async function moi() {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01'), ('k', 'K', '2026-01-01')");
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA };
  const dat = db.prepare('INSERT INTO cai_dat (to_chuc_id, khoa, gia_tri) VALUES (?, ?, ?)');
  dat.run('', 'telegram_bot', await maHoa({ token: '123456:abc', ten: 'bot' }, KHOA));
  dat.run('t', 'telegram_chat_id', '99');
  const viec = (ten, o = {}) => db.prepare("INSERT INTO viec (to_chuc_id, tieu_de, trang_thai, tao_luc, cap_nhat_luc, han_ngay, giao_cho, giao_khoa, hoi_lai_ngay, so_lan_doi) VALUES (?, ?, ?, '2026-12-01', '2026-12-01', ?, ?, ?, ?, ?) RETURNING id")
    .get(o.tc || 't', ten, o.tt || 'mo', o.han || null, o.cho || null, o.khoa || null, o.hoi || null, o.doi || 0).id;
  return { db, env, viec };
}
async function voiTelegram(lam, { loi = false } = {}) {
  const that = globalThis.fetch;
  const da = [];
  globalThis.fetch = async (u, o) => { da.push({ u: String(u), b: JSON.parse(o.body) }); return new Response(JSON.stringify({ ok: !loi, result: {} }), { status: loi || 200 }); };
  try { await lam(da); } finally { globalThis.fetch = that; }
  return da;
}
const goi = (env, m, p, than) => {
  const url = new URL(`http://x${p}`);
  return xuLyViec(new Request(url, { method: m, ...(than ? { body: JSON.stringify(than) } : {}) }), env, { email: 'a@b', to_chuc: { id: 't', vai_tro: 'chu' } }, url);
};

test('kiểm dữ liệu giao việc: bỏ người thì bỏ luôn cuộc trò chuyện và ngày hẹn', () => {
  assert.deepEqual(kiemGiao({ giao_cho: '  Chị   Lan ', giao_khoa: 'ca-nhan:12', hoi_lai_ngay: '2026-12-20' }).cot, { giao_cho: 'Chị Lan', giao_khoa: 'ca-nhan:12', hoi_lai_ngay: '2026-12-20' });
  assert.deepEqual(kiemGiao({ giao_cho: '' }).cot, { giao_cho: null, giao_khoa: null, hoi_lai_ngay: null });
  assert.deepEqual(kiemGiao({ tieu_de: 'x' }).cot, {}); // không gửi cột giao thì không đụng tới
  assert.ok(kiemGiao({ giao_khoa: 'ca-nhan~Lan' }).loi);
  assert.ok(kiemGiao({ giao_cho: 'L', hoi_lai_ngay: '2026-02-30' }).loi);
  assert.ok(kiemGiao({ giao_cho: '', hoi_lai_ngay: '2026-12-20' }).loi);
});

test('API: tạo, sửa, đọc việc đã giao; sửa tên không làm mất người được giao', async () => {
  const { db, env } = await moi();
  const { id } = await (await goi(env, 'POST', '/api/viec', { tieu_de: 'Gửi bảng lương tháng 12', giao_cho: 'Lan', giao_khoa: 'ca-nhan:5', hoi_lai_ngay: '2026-12-15' })).json();
  await goi(env, 'PATCH', `/api/viec/${id}`, { tieu_de: 'Gửi bảng lương quý 4' });
  const v = (await (await goi(env, 'GET', '/api/viec')).json()).viec[0];
  assert.deepEqual([v.giao_cho, v.giao_khoa, v.hoi_lai_ngay], ['Lan', 'ca-nhan:5', '2026-12-15']);
  const n = await (await goi(env, 'GET', `/api/viec/${id}/nhap-hoi`)).json();
  assert.equal(n.khoa, 'ca-nhan:5');
  assert.match(n.chu, /Gửi bảng lương quý 4/);
  await goi(env, 'PATCH', `/api/viec/${id}`, { giao_cho: null });
  assert.equal((await goi(env, 'GET', `/api/viec/${id}/nhap-hoi`)).status, 404);
  assert.deepEqual(db.prepare("SELECT noi_dung FROM viec_su_kien WHERE loai = 'giao' ORDER BY id").all().map((x) => x.noi_dung), ['Giao cho Lan', 'Không còn giao cho Lan']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM zalo_gui').get().n, 0);
});

test('nhắc đúng việc tới hẹn, mỗi ngày một lần, chỉ tới Telegram của chủ', async () => {
  const { db, env, viec } = await moi();
  const a = viec('Nộp hồ sơ', { cho: 'Lan', khoa: 'ca-nhan:5', hoi: '2026-12-14', han: '2026-12-16' });
  viec('Chưa tới hẹn', { cho: 'Lan', hoi: '2026-12-15' });
  viec('Đã xong', { cho: 'Lan', hoi: '2026-12-14', tt: 'xong' });
  viec('Không giao ai', { hoi: '2026-12-14' });
  viec('Tổ chức khác', { cho: 'Lan', hoi: '2026-12-14', tc: 'k' });
  const da = await voiTelegram(async () => {
    assert.equal(await nhacViecGiao(env, 't', SANG, 'https://plan.vi-du.vn'), 1);
    assert.equal(await nhacViecGiao(env, 't', '2026-12-14T09:00:00.000Z', 'https://plan.vi-du.vn'), 0); // cùng ngày: không nhắc lại
  });
  assert.equal(da.length, 1);
  assert.ok(da[0].u.startsWith('https://api.telegram.org/'));
  assert.equal(da[0].b.chat_id, '99');
  assert.match(da[0].b.text, /Nộp hồ sơ[\s\S]*Nháp tin hỏi/);
  assert.equal(da[0].b.reply_markup.inline_keyboard[0][0].url, `https://plan.vi-du.vn/#hoi-viec/${a}`);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM zalo_gui').get().n, 0);
  const mai = await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', '2026-12-15T01:00:00.000Z'), 2); });
  assert.equal(mai.length, 2); // hôm sau nhắc lại việc cũ và việc mới tới hẹn
  assert.match(mai.map((x) => x.b.text).join('\n---\n'), /Nộp hồ sơ[^\n]*\nĐây là lần nhắc cuối/);
  // Hai ngày sau ngày hẹn thì thôi: trước đây lời nhắc dừng nhờ 23h tự ghi xong, nay việc vẫn mở nên phải tự dừng.
  const kia = await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', '2026-12-16T01:00:00.000Z'), 1); });
  assert.match(kia[0].b.text, /Chưa tới hẹn/);
  await voiTelegram(async () => { for (const n of ['17', '18', '25']) assert.equal(await nhacViecGiao(env, 't', `2026-12-${n}T01:00:00.000Z`), 0); });
});

test('Telegram lỗi thì trả chỗ để lượt sau nhắc lại', async () => {
  const { env, viec } = await moi();
  viec('Nộp hồ sơ', { cho: 'Lan', hoi: '2026-12-14' });
  await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', SANG), 0); }, { loi: 403 });
  await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', SANG), 1); });
});

test('không chắc Telegram đã nhận hay chưa thì không gửi lại trong ngày', async () => {
  const that = globalThis.fetch;
  for (const hong of ['5xx', 'het_gio', 'tin_hieu']) {
    const { db, env, viec } = await moi();
    viec('Nộp hồ sơ', { cho: 'Lan', hoi: '2026-12-14' });
    if (hong === 'tin_hieu') db.exec('DROP TABLE IF EXISTS tin_hieu');
    let so = 0;
    globalThis.fetch = async () => {
      so++;
      if (hong === 'het_gio') throw new DOMException('timeout', 'TimeoutError');
      return new Response(JSON.stringify({ ok: hong !== '5xx', result: {} }), { status: hong === '5xx' ? 502 : 200 });
    };
    try { await nhacViecGiao(env, 't', SANG); await nhacViecGiao(env, 't', SANG); } finally { globalThis.fetch = that; }
    assert.equal(so, 1, hong);
  }
  // Chưa nối được tới Telegram thì chắc chắn chưa gửi: lượt sau gửi lại.
  const { env, viec } = await moi();
  viec('Nộp hồ sơ', { cho: 'Lan', hoi: '2026-12-14' });
  globalThis.fetch = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } }); };
  try { assert.equal(await nhacViecGiao(env, 't', SANG), 0); } finally { globalThis.fetch = that; }
  await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', SANG), 1); });
});

test('quá 8 việc tới hẹn: việc chưa được nhắc thì hôm sau được nhắc trước; lỡ cả hai ngày thì vẫn nhắc một lần', async () => {
  const { db, env, viec } = await moi();
  for (let i = 1; i <= 10; i++) viec(`V${i}`, { cho: 'Lan', hoi: '2026-12-14', han: '2026-12-14', doi: 3 });
  const dau = await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', SANG), 8); });
  assert.doesNotMatch(dau[0].b.text, /lần nhắc cuối/, 'đúng ngày hẹn thì hôm sau còn nhắc');
  assert.match(dau.at(-1).b.text, /Còn 2 việc/);
  const da = await voiTelegram(async () => { assert.equal(await nhacViecGiao(env, 't', '2026-12-15T01:00:00.000Z'), 8); });
  assert.match(da[0].b.text, /V9.*\nĐây là lần nhắc cuối/);
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-12-15T16:00:00.000Z');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM viec WHERE trang_thai = 'mo' AND han_ngay = '2026-12-14'").get().n, 10); // không bấm gì cũng không bị đóng hay đổi hạn
  // Telegram hỏng suốt hai ngày hẹn: nối lại thì nhắc đúng một lần.
  viec('Lỡ hẹn', { cho: 'Lan', hoi: '2026-12-10' });
  await voiTelegram(async () => {
    assert.equal(await nhacViecGiao(env, 't', '2026-12-16T01:00:00.000Z'), 1);
    assert.equal(await nhacViecGiao(env, 't', '2026-12-17T01:00:00.000Z'), 0);
  });
});

test('sự kiện Lịch đã giao, sáng vừa nhắc đúng ngày hẹn: 23h chưa đóng, hôm sau còn nhắc lần cuối', async () => {
  const { db, env, viec } = await moi();
  const id = viec('Đón đoàn', { cho: 'Lan', hoi: '2026-12-14', han: '2026-12-14' });
  db.prepare("UPDATE viec SET nguon = 'lich', gio_hen = '09:00' WHERE id = ?").run(id);
  await voiTelegram(() => nhacViecGiao(env, 't', SANG));
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-12-14T16:00:00.000Z');
  assert.equal(db.prepare('SELECT trang_thai AS t FROM viec WHERE id = ?').get(id).t, 'mo');
  const [lan2] = await voiTelegram(() => nhacViecGiao(env, 't', '2026-12-15T01:00:00.000Z'));
  assert.match(lan2.b.text, /lần nhắc cuối/);
});

test('nối Zalo theo tên: so toàn bộ cuộc trò chuyện, chuẩn hóa tên, trùng thì không đoán', async () => {
  const { db, env } = await moi();
  const tin = db.prepare("INSERT INTO tin_nhan (to_chuc_id, nguon, ma_goc, nguoi_gui, noi_dung, thoi_diem, tao_luc, ma_hoi_thoai) VALUES (?, 'zalo', ?, ?, 'x', ?, '1', ?)");
  tin.run('t', 'cu', 'Lan', '2020-01-01', 'ca-nhan:1');
  for (let i = 10; i < 320; i++) tin.run('t', `m${i}`, `Người ${i}`, '2026-01-01', `ca-nhan:${i}`);
  assert.deepEqual(await timKhoaZalo(env, 't', ' lan '), { khoa: 'ca-nhan:1', trung: false });
  tin.run('t', 'moi', 'Lan', '2026-12-01', 'ca-nhan:2');
  assert.deepEqual(await timKhoaZalo(env, 't', 'Lan'), { khoa: null, trung: true });
  tin.run('t', 'a', 'Nguyễn  Hà'.normalize('NFD'), '2026-12-01', 'ca-nhan:3');
  assert.equal((await timKhoaZalo(env, 't', 'Nguyễn Hà')).khoa, 'ca-nhan:3');
  tin.run('t', 'b', 'Nguyễn Hà', '2026-12-01', 'ca-nhan:4');
  assert.equal((await timKhoaZalo(env, 't', 'Nguyễn Hà')).trung, true);
  assert.equal((await timKhoaZalo(env, 'k', 'Người 10')).khoa, null);
  // Đổi người được giao thì cuộc trò chuyện đổi theo, không giữ của người cũ.
  const { id } = await (await goi(env, 'POST', '/api/viec', { tieu_de: 'Việc nối', giao_cho: 'Người 10' })).json();
  const khoa = () => db.prepare('SELECT giao_khoa AS k FROM viec WHERE id = ?').get(id).k;
  assert.equal(khoa(), 'ca-nhan:10');
  await goi(env, 'PATCH', `/api/viec/${id}`, { giao_cho: 'Lan' });
  assert.equal(khoa(), null);
});

test('lưu việc từ danh sách thiếu cột giao: không gửi cột giao nên không xóa người được giao', async () => {
  const o = () => ({ value: '', disabled: false });
  const goiY = { textContent: '' };
  // Trang cần có document và window ngay lúc nạp: dùng vật giả nhận mọi lệnh.
  const gia = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : gia), apply: () => gia, construct: () => gia, set: () => true });
  const cu = {};
  for (const k of ['document', 'window', 'location', 'history', 'matchMedia', 'addEventListener']) { cu[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: gia, configurable: true, writable: true }); }
  const { ganOGiao } = await import('../public/trang/viec-giao.js');
  globalThis.document = { createElement: () => gia, getElementById: (id) => (id === 'goi-y-giao' ? goiY : { replaceChildren() {} }) };
  const that = globalThis.fetch;
  globalThis.fetch = async (u) => new Response(JSON.stringify(String(u).includes('/api/viec/7') ? { viec: { id: 7, giao_cho: 'Lan', giao_khoa: 'ca-nhan:5', hoi_lai_ngay: '2026-12-20' } } : { ds: [] }), { headers: { 'content-type': 'application/json' } });
  try {
    const form = { elements: { giao_cho: o(), hoi_lai_ngay: o() } };
    const lay = ganOGiao(form, { id: 7, tieu_de: 'x' });
    assert.deepEqual(lay(), {});
    await new Promise((x) => setTimeout(x, 30));
    assert.deepEqual([form.elements.giao_cho.value, form.elements.hoi_lai_ngay.value], ['Lan', '2026-12-20']);
    assert.deepEqual(lay(), {});
    form.elements.hoi_lai_ngay.value = '2026-12-22'; form.elements.hoi_lai_ngay.oninput();
    assert.deepEqual(lay(), { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-22' });
  } finally { globalThis.fetch = that; for (const k in cu) { if (cu[k]) Object.defineProperty(globalThis, k, cu[k]); else delete globalThis[k]; } }
});

test('tổ chức khác không đọc, sửa hay bấm nút được việc đã giao', async () => {
  const { db, env, viec } = await moi();
  const id = viec('Việc của K', { tc: 'k', cho: 'Lan', khoa: 'ca-nhan:5', hoi: '2026-12-14' });
  assert.equal((await goi(env, 'GET', `/api/viec/${id}/nhap-hoi`)).status, 404);
  assert.equal((await goi(env, 'PATCH', `/api/viec/${id}`, { giao_cho: 'Minh' })).status, 404);
  const cho = [];
  await voiTelegram(async () => {
    const r = new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook('123456:abc') }, body: JSON.stringify({ update_id: 1, callback_query: { id: '1', data: `g:${id}:3`, from: { id: 99 }, message: { message_id: 1, chat: { id: 99, type: 'private' } } } }) });
    assert.equal((await nhanWebhook(r, env, { waitUntil: (p) => cho.push(p) })).status, 200);
    await Promise.all(cho);
  });
  assert.deepEqual({ ...db.prepare('SELECT giao_cho, hoi_lai_ngay FROM viec WHERE id = ?').get(id) }, { giao_cho: 'Lan', hoi_lai_ngay: '2026-12-14' });
});

test('nút hẹn lại: đổi ngày, không đụng việc của tổ chức khác, việc đã xong hoặc không giao ai', async () => {
  const { db, env, viec } = await moi();
  const a = viec('A', { cho: 'Lan', hoi: '2026-12-14' });
  const b = viec('B', { cho: 'Lan', hoi: '2026-12-14', tc: 'k' });
  const c = viec('C');
  assert.deepEqual(phanTichNutGiao(`g:${a}:3`), { viec_id: a, so_ngay: 3 });
  for (const x of ['g:1:2', 'g:1:30', 'v:1:xong', 'g:a:1', '']) assert.equal(phanTichNutGiao(x), null);
  assert.equal(await henHoiLai(env, 't', { viec_id: a, so_ngay: 3 }, SANG), 'Sẽ nhắc hỏi lại ngày 17/12.');
  assert.equal(db.prepare('SELECT hoi_lai_ngay AS n FROM viec WHERE id = ?').get(a).n, '2026-12-17');
  assert.equal(await henHoiLai(env, 't', { viec_id: b, so_ngay: 1 }, SANG), null);
  assert.equal(await henHoiLai(env, 't', { viec_id: c, so_ngay: 1 }, SANG), null);
  assert.ok(nutHoiLai({ id: 1, giao_khoa: null }, 'https://x').flat().every((n) => n.callback_data)); // chưa nối Zalo thì không có nút mở khung soạn
});

test('dọn cuối ngày: sự kiện Lịch đã giao người khác còn hẹn hỏi lại thì không tự đóng, hết hẹn thì đóng; việc thường không đóng', async () => {
  const { db, env, viec } = await moi();
  const con = viec('Còn hẹn', { cho: 'Lan', hoi: '2026-12-20', han: '2026-12-14', doi: 3 });
  const het = viec('Hết hẹn', { cho: 'Lan', hoi: '2026-12-14', han: '2026-12-14', doi: 3 });
  const thuong = viec('Việc thường', { han: '2026-12-14', doi: 3 });
  db.exec(`UPDATE viec SET nguon = 'lich', gio_hen = '09:00' WHERE id IN (${con}, ${het})`);
  db.exec(`UPDATE viec SET hoi_lai_nhac = '2026-12-14', hoi_lai_ngay = '2026-12-13' WHERE id = ${het}`); // sáng đã nhắc lại
  await CAC_TAC_VU['don-cuoi-ngay'](env, '2026-12-14T16:00:00.000Z');
  const tt = (id) => db.prepare('SELECT trang_thai AS t FROM viec WHERE id = ?').get(id).t;
  assert.deepEqual([tt(con), tt(het), tt(thuong)], ['mo', 'xong', 'mo']);
});

test('không có đường tự gửi: chỉ API do người dùng bấm mới gọi được lệnh gửi Zalo', () => {
  const tep = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? tep(`${d}/${f.name}`) : f.name.endsWith('.js') ? [`${d}/${f.name}`] : []));
  const goiLenh = tep('src').filter((f) => /\btaoLenhGui\b|INSERT INTO zalo_gui\b/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(goiLenh.sort(), ['src/api/tin.js', 'src/zalo-gui.js'].sort());
  assert.doesNotMatch(readFileSync('src/viec-giao.js', 'utf8'), /zalo-gui|zalo_gui|fetch\(/);
  // Trang: khung soạn chỉ nhận chữ, không tự bấm gửi; tệp việc đã giao không gọi địa chỉ gửi.
  assert.doesNotMatch(readFileSync('public/trang/viec-giao.js', 'utf8'), /zalo\/gui|requestSubmit|guiTheo/);
  assert.equal((readFileSync('public/trang/zalo-soan.js', 'utf8').match(/requestSubmit\(/g) || []).length, 1); // chỉ phím Enter
});

test('câu hỏi soạn sẵn chỉ chứa tên việc và hạn', () => {
  assert.equal(nhapHoiTienDo({ tieu_de: 'Nộp hồ sơ', han_ngay: '2026-12-16' }), 'Cho mình hỏi việc "Nộp hồ sơ" (hạn 16/12) đến đâu rồi, có vướng gì cần hỗ trợ không?');
});

test('hạn từng bị máy tự dời thì không nêu trong câu hỏi; bản tin sáng không còn khối "đã dời nhiều lần"', async () => {
  assert.doesNotMatch(nhapHoiTienDo({ tieu_de: 'Nộp hồ sơ', han_ngay: '2026-12-20', so_lan_doi: 2 }), /hạn/);
  const { env, viec } = await moi();
  viec('Dời thường', { han: '2026-12-14', doi: 3 });
  const da = await voiTelegram(async () => { await banTinNgay(env, SANG); });
  const chu = da.map((x) => x.b.text || '').join('\n');
  assert.match(chu, /Dời thường/);
  assert.doesNotMatch(chu, /tự dời|đánh dấu xong/);
});
