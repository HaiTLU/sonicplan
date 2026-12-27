// Hỏi về việc trễ ở bản tin 8h, nút chọn ngày trên Telegram, danh sách Để sau sáng thứ Hai (PM chốt 26/12/2026). Tên việc là tên giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { d1, dungCsdl } from './csdl-thu.js';
import { suaViec } from '../src/api/viec.js';
import { banTinNgay, baoCaoTuan } from '../src/ban-tin.js';
import { tinhChatLuongTachViec } from '../src/danh-gia-tach-viec.js';
import { ghiCaiDat } from '../src/hop-tin.js';
import { maHoa } from '../src/ma-hoa.js';
import { apDungNutViec, biMatWebhook, lenhViec, nhanWebhook, phanTichNut } from '../src/telegram.js';
import { congNgay, ngayVN } from '../src/tien-ich.js';
import { nhacViecGiao } from '../src/viec-giao.js';
import { themViec } from '../src/viec.js';
import { catDeSau, docViecMo, dongHenDaQua, MAY_DONG_HEN } from '../src/viec-qua-gio.js';
import { chonViecTre, dauTuanSau, deNghiNgay } from '../src/viec-tre.js';

const KHOA = Buffer.alloc(32, 7).toString('base64');
const BOT = '123456:abc';
const vn = (ngay, gio) => new Date(`${ngay}T${gio}:00+07:00`).toISOString();
const SANG = vn('2026-12-16', '08:00'); // thứ Tư

async function moiTruong(...ds) {
  const db = dungCsdl();
  db.exec("INSERT INTO to_chuc (id, ten, tao_luc) VALUES ('t', 'T', '2026-01-01'), ('t2', 'T2', '2026-01-01')");
  const env = { CSDL: d1(db), KHOA_MA_HOA: KHOA, AI: { run: async (_m, o) => { env.ai.push(o.messages.at(-1).content); return { response: '- Làm việc này trước' }; } }, ai: [], goi: [] };
  await ghiCaiDat(env, '', 'telegram_bot', await maHoa({ token: BOT, ten: 'bot' }, KHOA));
  await ghiCaiDat(env, 't', 'telegram_chat_id', '99');
  ds.forEach((v, i) => {
    const cot = { id: i + 1, to_chuc_id: 't', tieu_de: `Nộp báo cáo ${i + 1}`, trang_thai: 'mo', nguon: 'zalo', tao_luc: vn('2026-12-15', '00:00'), cap_nhat_luc: 'x', ...v };
    db.prepare(`INSERT INTO viec (${Object.keys(cot)}) VALUES (${Object.keys(cot).map(() => '?')})`).run(...Object.values(cot));
  });
  return { db, env, doc: (cot, id) => db.prepare(`SELECT ${cot} AS x FROM viec WHERE id = ?`).get(id).x };
}
// Chạy f với Telegram giả, trả các lần gọi: { p: phương thức, text, nut: chữ các nút theo hàng, ma: dữ liệu các nút theo hàng }.
async function ghiLai(env, f) {
  const goi = [];
  const that = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    const than = JSON.parse(o.body);
    const hang = than.reply_markup?.inline_keyboard;
    goi.push({ p: String(u).split('/').at(-1), text: than.text, ...(hang ? { nut: hang.map((h) => h.map((n) => n.text)), ma: hang.map((h) => h.map((n) => n.callback_data)) } : {}) });
    return Response.json({ ok: true, result: { message_id: 7 } });
  };
  try { await f(env); } finally { globalThis.fetch = that; }
  return goi;
}

test('ngày đề nghị: rải vào các ngày kế tiếp từ ngày mai, bỏ Chủ nhật và ngày nghỉ lễ dương lịch', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => deNghiNgay('2026-12-27', i)), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-02']);
  assert.deepEqual([deNghiNgay('2027-04-29'), deNghiNgay('2027-09-01')], ['2027-05-03', '2027-09-03']); // 02/05/2027 là Chủ nhật
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => deNghiNgay('2026-12-16', i)), ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-21', '2026-12-22']);
  assert.equal(deNghiNgay('2026-12-26'), '2026-12-28', 'thứ Bảy thì đề nghị thứ Hai');
  assert.equal(deNghiNgay('2026-12-27'), '2026-12-28');
  assert.deepEqual([deNghiNgay('2026-12-31'), deNghiNgay('2026-12-31', 1)], ['2027-01-02', '2027-01-04']);
});

test('chọn việc trễ để hỏi: chưa hỏi đứng trước theo thứ tự đọc, đã hỏi thì hỏi lâu nhất trước, tối đa 5 việc', () => {
  const viec = [['a', '2026-12-10'], ['b', '2026-12-15'], ['c', '2026-12-14'], ['d', '2026-12-13'], ['e', '2026-12-12'], ['f', '2026-12-11'], ['g', '2026-12-09'], ['nay', '2026-12-16'], ['sau', '2026-12-17'], ['khong', null]].map(([id, han]) => ({ id, han_ngay: han }));
  const chon = (hoi) => chonViecTre(viec, new Map(hoi), '2026-12-16').map((v) => v.id).join('');
  assert.equal(chon([]), 'abcde');
  assert.equal(chon([['a', '2026-12-15'], ['b', '2026-12-14'], ['c', '2026-12-15']]), 'defgb');
  assert.equal(chon('abcdefg'.split('').map((id, i) => [id, `2026-11-${20 - i}`])), 'gfedc');
});

test('8h: bản tin chỉ ghi số việc trễ; tin kế tiếp nêu 5 việc, mỗi việc một ngày đề nghị và nút Đồng ý, Xong, Bỏ', async () => {
  const { env } = await moiTruong({ han_ngay: '2026-12-16' }, ...[15, 14, 13, 12, 11, 10].map((n) => ({ han_ngay: `2026-12-${n}` })), { han_ngay: '2026-12-10', sao: 1, gio_hen: '09:00' });
  const goi = await ghiLai(env, () => banTinNgay(env, SANG));
  assert.equal(goi.length, 2);
  assert.match(goi[0].text, /^Bản tin sáng 16\/12\n\nQuá hạn: 7 việc[^\n]*\n\nHạn hôm nay \(1\):\n- Nộp báo cáo 1 \(hạn 16\/12\)/);
  assert.doesNotMatch(goi[0].text, /Nộp báo cáo [2-8]/, 'việc trễ không nêu tên hai lần');
  assert.match(goi[1].text, /^Việc quá hạn cần chọn \(5 trên 7\)[^\n]*\n\n1\. Nộp báo cáo 8 \(hạn 10\/12 09:00\) - đề nghị 17\/12\n2\. Nộp báo cáo 2 \(hạn 15\/12\) - đề nghị 18\/12\n3\. Nộp báo cáo 3 \(hạn 14\/12\) - đề nghị 19\/12\n4\. Nộp báo cáo 4 \(hạn 13\/12\) - đề nghị 21\/12\n5\. Nộp báo cáo 5 \(hạn 12\/12\) - đề nghị 22\/12$/);
  assert.deepEqual(goi[1].nut, [1, 2, 3, 4, 5].map((i) => [`${i}. Đồng ý`, `${i}. Xong`, `${i}. Bỏ`]), 'nút ngắn để không bị cắt chữ trên điện thoại');
  assert.deepEqual(goi[1].ma.slice(0, 2), [['v:8:han:2026-12-17', 'v:8:xong', 'v:8:bo'], ['v:2:han:2026-12-18', 'v:2:xong', 'v:2:bo']]);
  assert.match(env.ai[0], /Nộp báo cáo 5/);
  assert.doesNotMatch(env.ai[0], /Nộp báo cáo [67]/, 'AI lập kế hoạch ngày chỉ thấy các việc trễ đang hỏi');
});

test('sáng hôm sau hỏi các việc chưa hỏi trước; hỏi hết vòng thì quay lại; gửi hỏng thì không ghi là đã hỏi', async () => {
  const { db, env } = await moiTruong(...[15, 14, 13, 12, 11, 10, 9].map((n) => ({ han_ngay: `2026-12-${String(n).padStart(2, '0')}` })));
  const ten = (goi) => goi.filter((g) => g.nut).flatMap((g) => [...g.text.matchAll(/^\d\. Nộp báo cáo (\d)/gm)].map((m) => m[1])).join('');
  const that = globalThis.fetch;
  globalThis.fetch = async (_u, o) => (o.body.includes('inline_keyboard') ? Response.json({ ok: false, description: 'bị từ chối' }, { status: 400 }) : Response.json({ ok: true, result: {} }));
  try { assert.equal((await banTinNgay(env, SANG)).so_muc, 1); } finally { globalThis.fetch = that; }
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhac_da_gui').get().n, 0);
  assert.equal(ten(await ghiLai(env, () => banTinNgay(env, SANG))), '12345');
  assert.equal(ten(await ghiLai(env, () => banTinNgay(env, vn('2026-12-17', '08:00')))), '67123');
  // Người dùng dời việc 6 rồi việc lại trễ: dấu đã hỏi bị xóa cùng lúc đổi hạn nên được hỏi lại ngay. Sau đó tới 4, 5 (hỏi từ hôm kia).
  await apDungNutViec(env, 't', { viec_id: 6, hanh_dong: 'han', ngay: '2026-12-17' }, vn('2026-12-17', '09:00'));
  assert.equal(ten(await ghiLai(env, () => banTinNgay(env, vn('2026-12-18', '08:00')))), '64512');
});

test('chưa nối Telegram: không gửi được tin nào nên không việc nào bị ghi là đã hỏi hay đã liệt kê', async () => {
  const { db, env } = await moiTruong({ han_ngay: '2026-12-10' }, { han_ngay: '2026-12-01', de_sau_luc: vn('2026-12-15', '23:00') });
  db.exec("DELETE FROM cai_dat WHERE khoa = 'telegram_chat_id'");
  await ghiLai(env, async () => { await banTinNgay(env, SANG); await baoCaoTuan(env, vn('2026-12-21', '08:00')); });
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM nhac_da_gui').get().n, 0);
});

test('17h: chỉ nêu việc hôm nay và số việc trễ; không còn việc hôm nay thì không gửi', async () => {
  const tre = [15, 14].map((n) => ({ han_ngay: `2026-12-${n}` }));
  const co = await moiTruong({ han_ngay: '2026-12-16' }, ...tre);
  const goi = await ghiLai(co.env, () => banTinNgay(co.env, vn('2026-12-16', '17:00')));
  assert.equal(goi.length, 1);
  assert.match(goi[0].text, /^Việc còn mở cuối ngày\n\nHạn hôm nay \(1\):\n- Nộp báo cáo 1 \(hạn 16\/12\)\n\nQuá hạn: 2 việc[^\n]*$/);
  const het = await moiTruong(...tre);
  assert.deepEqual(await ghiLai(het.env, () => banTinNgay(het.env, vn('2026-12-16', '17:00'))), []);
});

test('trước bản tin máy tự đóng cuộc hẹn đã qua và cất việc trễ lâu, trừ khi tắt mục Dọn cuối ngày; dọn lỗi thì bản tin vẫn gửi', async () => {
  const ds = [{ tieu_de: 'Họp giao ban', han_ngay: '2026-12-15', gio_hen: '21:30', tao_luc: vn('2026-12-01', '00:00') }, { han_ngay: '2026-12-01', tao_luc: vn('2026-11-20', '00:00') }, { han_ngay: '2026-12-16' }];
  const m = await moiTruong(...ds);
  const goi = await ghiLai(m.env, () => banTinNgay(m.env, SANG));
  assert.deepEqual([m.doc('trang_thai', 1), m.doc('de_sau_luc', 2)], ['xong', SANG]);
  assert.equal(goi.length, 1);
  assert.doesNotMatch(goi[0].text, /Quá hạn|Nộp báo cáo 2/, 'việc trong Để sau không đếm, không nêu');

  const tat = await moiTruong(...ds);
  await ghiCaiDat(tat.env, 't', 'luong_bat_don-cuoi-ngay', '0');
  await ghiLai(tat.env, () => banTinNgay(tat.env, SANG));
  assert.deepEqual([tat.doc('trang_thai', 1), tat.doc('de_sau_luc', 2)], ['mo', null]);

  const hong = await moiTruong(...ds);
  hong.db.exec("CREATE TRIGGER hong BEFORE INSERT ON viec_su_kien BEGIN SELECT RAISE(ABORT, 'hỏng'); END");
  assert.match((await ghiLai(hong.env, () => banTinNgay(hong.env, SANG)))[0].text, /Nộp báo cáo 3/);
});

test('nút chọn ngày: chỉ nhận ngày có thật; đặt hạn mới, đồng bộ Google, ghi là lựa chọn của người dùng', async () => {
  assert.deepEqual(phanTichNut('v:42:han:2026-12-28'), { viec_id: 42, hanh_dong: 'han', ngay: '2026-12-28' });
  assert.deepEqual(phanTichNut('v:42:xong'), { viec_id: 42, hanh_dong: 'xong' });
  for (const x of ['v:42:han', 'v:42:han:', 'v:42:han:2026-02-30', 'v:42:han:28/12', 'v:42:xong:2026-12-28', 'v:42:giu']) assert.equal(phanTichNut(x), null, x);

  const { db, env, doc } = await moiTruong({ han_ngay: '2026-12-10' }, { han_ngay: '2026-12-10', trang_thai: 'xong', xong_luc: 'x' }, { han_ngay: '2026-12-10' });
  const bam = (id, ngay, luc = SANG) => apDungNutViec(env, 't', { viec_id: id, hanh_dong: 'han', ngay }, luc);
  assert.equal(await bam(1, '2026-12-17'), 'Đã đặt hạn 17/12.');
  assert.equal(doc("trang_thai || ' ' || han_ngay || ' ' || can_dong_bo", 1), 'mo 2026-12-17 1');
  assert.deepEqual({ ...db.prepare('SELECT nguon, loai, truoc, sau FROM nhat_ky_hanh_dong').get() }, { nguon: 'telegram', loai: 'nut_dat_han', truoc: '2026-12-10', sau: '2026-12-17' });
  assert.equal(await bam(3, '2026-12-16'), 'Đã đặt hạn 16/12.', 'đúng hôm nay thì vẫn nhận');
  // Bấm trên tin cũ, ngày đề nghị đã qua: tính lại và nói rõ.
  assert.equal(await bam(1, '2026-12-17', vn('2026-12-19', '10:00')), 'Ngày 17/12 đã qua nên đặt hạn 21/12.');
  assert.equal(doc('han_ngay', 1), '2026-12-21');
  assert.equal(await bam(2, '2026-12-17'), 'Đã mở lại và đặt hạn 17/12.');
  assert.equal(doc("trang_thai || ' ' || han_ngay", 2), 'mo 2026-12-17');
  assert.equal(await apDungNutViec(env, 't', { viec_id: 1, hanh_dong: 'la' }, SANG), null, 'hành động lạ thì không làm gì');
  assert.equal(doc('han_ngay', 1), '2026-12-21');
  assert.equal(await apDungNutViec(env, 't2', { viec_id: 1, hanh_dong: 'han', ngay: '2026-12-17' }, SANG), null, 'việc của tổ chức khác');
});

test('bấm Đồng ý trên tin cũ: người dùng đã tự đặt hạn khác còn ở phía trước thì giữ hạn đó, chỉ đưa việc ra khỏi Để sau', async () => {
  const { db, env, doc } = await moiTruong({ han_ngay: '2027-01-15', de_sau_luc: SANG }, { han_ngay: '2026-12-24' }, { han_ngay: '2026-12-23' }, { han_ngay: '2027-01-15', trang_thai: 'xong', xong_luc: 'x' },
    { han_ngay: '2026-12-24', gio_hen: '08:00' }, { han_ngay: '2026-12-24', gio_hen: '14:00' });
  const bam = (id, ngay) => apDungNutViec(env, 't', { viec_id: id, hanh_dong: 'han', ngay }, vn('2026-12-24', '09:00'));
  assert.equal(await bam(1, '2026-12-17'), 'Việc này đang có hạn 15/01 nên giữ nguyên.', 'ngày trên nút đã qua');
  assert.equal(await bam(1, '2026-12-28'), 'Việc này đang có hạn 15/01 nên giữ nguyên.', 'ngày trên nút còn ở phía trước');
  assert.deepEqual([doc('han_ngay', 1), doc('de_sau_luc', 1)], ['2027-01-15', null]);
  assert.equal(await bam(2, '2026-12-28'), 'Việc này đang có hạn 24/12 nên giữ nguyên.', 'hạn đúng hôm nay cũng là hạn còn dùng');
  assert.equal(await bam(3, '2026-12-28'), 'Đã đặt hạn 28/12.', 'hạn đã qua thì đặt theo nút');
  assert.equal(await bam(5, '2026-12-28'), 'Đã đặt hạn 28/12.', 'hạn hôm nay nhưng giờ đã qua cũng là đã qua');
  assert.equal(await bam(6, '2026-12-28'), 'Việc này đang có hạn 24/12 nên giữ nguyên.', 'chiều nay mới tới giờ');
  assert.equal(await bam(4, '2026-12-28'), 'Đã mở lại và đặt hạn 28/12.', 'việc đã đóng: bấm là muốn làm lại vào ngày đó');
  assert.deepEqual({ ...db.prepare('SELECT loai, viec_id, truoc, sau FROM nhat_ky_hanh_dong').get() }, { loai: 'nut_giu_han', viec_id: 1, truoc: '2027-01-15', sau: '2027-01-15' });
});

test('bấm hết nút của một tin cũ mà ngày đã qua: việc rải ra ngày ít việc nhất trong 5 ngày kế tiếp, không dồn vào một ngày', async () => {
  const tre = (n) => ({ han_ngay: `2026-12-${n}` });
  // Bấm sáng 24/12: các ngày có thể đặt là 25, 26, 28, 29, 30. Ngày 25 đang có hai việc, ngày 26 một; việc trong Để sau, việc đã xong và việc của tổ chức khác không tính.
  const { env, doc } = await moiTruong(tre(15), tre(14), tre(13), tre(12), tre(11), tre(25), tre(25), tre(26),
    { ...tre(28), de_sau_luc: SANG }, { ...tre(28), trang_thai: 'xong', xong_luc: 'x' }, { ...tre(28), to_chuc_id: 't2' });
  const chu = [];
  for (const [i, ngay] of ['17', '18', '19', '21', '22'].entries()) chu.push(await apDungNutViec(env, 't', { viec_id: i + 1, hanh_dong: 'han', ngay: `2026-12-${ngay}` }, vn('2026-12-24', '09:00')));
  assert.deepEqual([1, 2, 3, 4, 5].map((id) => doc('han_ngay', id).slice(-2)), ['28', '29', '30', '26', '28']);
  assert.equal(chu[0], 'Ngày 17/12 đã qua nên đặt hạn 28/12.');
});

test('chọn hạn bằng nút sau giờ hẹn cùng ngày thì việc vẫn còn; chọn trước giờ hẹn thì hết giờ máy vẫn tự đóng', async () => {
  const hen = { tieu_de: 'Họp giao ban', gio_hen: '14:00', tao_luc: vn('2026-12-01', '00:00') };
  const thu = async (cot, hanh, luc, ngay = '2026-12-17') => {
    const { db, env, doc } = await moiTruong({ ...hen, ...cot });
    await apDungNutViec(env, 't', { viec_id: 1, ...hanh }, luc);
    const con = (await docViecMo(env, 't', vn(ngay, '15:05'))).length;
    await dongHenDaQua(env, 't', vn(ngay, '23:00'));
    return [con, doc('trang_thai', 1), db.prepare("SELECT group_concat(noi_dung) AS x FROM viec_su_kien WHERE loai = 'doi_han'").get().x];
  };
  const dongY = { hanh_dong: 'han', ngay: '2026-12-17' };
  assert.deepEqual(await thu({ han_ngay: '2026-12-15' }, dongY, vn('2026-12-17', '15:00')), [1, 'mo', '2026-12-15 -> 2026-12-17']);
  assert.deepEqual(await thu({ han_ngay: '2026-12-15' }, dongY, vn('2026-12-17', '10:00')), [0, 'xong', '2026-12-15 -> 2026-12-17']);
  assert.deepEqual(await thu({ han_ngay: '2026-12-17' }, dongY, vn('2026-12-17', '10:00')), [0, 'xong', null], 'hạn không đổi thì không ghi lần đổi');
  assert.deepEqual(await thu({ han_ngay: '2026-12-16' }, { hanh_dong: 'mai' }, vn('2026-12-16', '15:00')), [0, 'xong', '2026-12-16 -> 2026-12-17'], 'dời sang hôm sau thì hết giờ hôm sau lại đóng');

  // Tin nhắn thẳng cho bot cũng ghi loại doi_han mà không kèm tin gốc: đó là giờ mới của cuộc hẹn, không phải người dùng kéo hạn vì còn việc.
  const { db, env, doc } = await moiTruong({ ...hen, han_ngay: congNgay(ngayVN(), 1) });
  await themViec(env, 't', { tieu_de: hen.tieu_de, han_ngay: congNgay(ngayVN(), 1), gio_hen: '15:00' });
  assert.deepEqual({ ...db.prepare('SELECT loai, tin_nhan_id FROM viec_su_kien').get() }, { loai: 'doi_han', tin_nhan_id: null });
  db.prepare('UPDATE viec_su_kien SET luc = ?').run(vn(doc('han_ngay', 1), '15:10'));
  await dongHenDaQua(env, 't', vn(doc('han_ngay', 1), '23:00'));
  assert.equal(doc('trang_thai', 1), 'xong');
});

test('Xong, Bỏ trên Telegram ghi vào lịch sử việc như trên web, bấm lại không ghi thêm; chỉ số tách việc tính mỗi việc bỏ một lần', async () => {
  const { db, env, doc } = await moiTruong({ tieu_de: 'Họp giao ban', han_ngay: '2026-12-15', gio_hen: '09:00', tao_luc: vn('2026-12-01', '00:00') }, ...Array(4).fill({}));
  const bam = async (id, ...ds) => { for (const x of ds) await apDungNutViec(env, 't', { viec_id: id, hanh_dong: x }, SANG); };
  const mayDong = () => db.prepare(`SELECT ${MAY_DONG_HEN} AS x FROM viec WHERE id = 1`).get().x;
  const suKien = (id) => db.prepare('SELECT loai, noi_dung FROM viec_su_kien WHERE viec_id = ? ORDER BY id').all(id).map((r) => `${r.loai}: ${r.noi_dung}`);
  await dongHenDaQua(env, 't', SANG);
  assert.equal(mayDong(), 1);
  await bam(1, 'xong');
  assert.equal(mayDong(), 1, 'việc máy đã đóng thì bấm Xong không đổi gì');
  await suaViec(env, 't', 1, { trang_thai: 'mo' });
  await bam(1, 'xong');
  assert.equal(mayDong(), 0, 'người dùng mở lại rồi tự bấm Xong');

  await bam(2, 'xong', 'xong', 'bo', 'bo');
  await suaViec(env, 't', 3, { trang_thai: 'huy' });
  await bam(4, 'bo');
  assert.deepEqual([suKien(2), suKien(3), suKien(4)], [['xong: Nộp báo cáo 2', 'huy: Nộp báo cáo 2'], ['huy: Nộp báo cáo 3'], ['huy: Nộp báo cáo 4']]);
  assert.deepEqual([2, 3, 4].map((id) => doc('trang_thai', id)), ['huy', 'huy', 'huy']);
  const { tu_so: bo, mau_so: tong } = (await tinhChatLuongTachViec(env, 't', { tu: '2026-01-01', den: '9999' })).chi_so.find((c) => c.ma === 'dung_viec');
  assert.deepEqual([bo, tong], [3, 5]);
});

test('bấm Xong, Bỏ, Đồng ý trên việc đã gộp vào việc khác còn mở: không đổi gì, chỉ sang việc đang giữ', async () => {
  const dai = `Nộp hồ sơ thầu ${'gói số hai '.repeat(30)}`;
  const { db, env, doc } = await moiTruong({ trang_thai: 'huy' }, { tieu_de: 'Nộp hồ sơ thầu', han_ngay: '2026-12-20' }, { trang_thai: 'huy' }, { tieu_de: dai });
  db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('t', 1, 'huy', 'x', 'x', 'Trùng với việc #2'), ('t', 3, 'huy', 'x', 'x', 'Trùng với việc #4')");
  const bam = (id, hanhDong) => apDungNutViec(env, 't', { viec_id: id, hanh_dong: hanhDong, ngay: '2026-12-17' }, SANG);
  assert.equal(await bam(1, 'xong'), 'Việc này đã gộp vào việc #2 "Nộp hồ sơ thầu". Bạn đánh dấu xong ở việc đó.');
  assert.equal(await bam(1, 'bo'), 'Việc này đã gộp vào việc #2 "Nộp hồ sơ thầu". Bạn bỏ ở việc đó.');
  assert.equal(await bam(1, 'han'), 'Việc này đã gộp vào việc #2 "Nộp hồ sơ thầu". Bạn dời ở việc đó.');
  assert.ok((await bam(3, 'xong')).length <= 200, 'câu trả lời nhanh của Telegram tối đa 200 ký tự');
  assert.deepEqual([1, 2].map((id) => doc("trang_thai || ' ' || COALESCE(han_ngay, '-') || ' ' || COALESCE(xong_luc, '-')", id)), ['huy - -', 'mo 2026-12-20 -']);
  assert.equal(db.prepare('SELECT (SELECT COUNT(*) FROM viec_su_kien) + (SELECT COUNT(*) FROM nhat_ky_hanh_dong) AS n').get().n, 2);
  await suaViec(env, 't', 2, { trang_thai: 'xong' });
  assert.equal(await bam(1, 'xong'), 'Đã đánh dấu xong.', 'việc kia cũng đã đóng thì nút chạy như thường');
});

// Gửi một lượt bấm nút (data) hoặc một tin trả lời (tin) qua đúng đường Telegram gọi vào.
async function quaWebhook(env, { data, tin }) {
  const cho = [];
  const than = data ? { callback_query: { id: '1', data, message: { message_id: 7, chat: { id: 99 }, text: 'x', ...tin } } } : { message: { message_id: 8, chat: { id: 99, type: 'private' }, ...tin } };
  return ghiLai(env, async () => {
    await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) }, body: JSON.stringify(than) }), env, { waitUntil: (p) => cho.push(p) });
    await Promise.all(cho);
  });
}

// Bấm hay trả lời về một việc trễ 10 ngày là động tới việc đó, kể cả khi câu trả lời không đổi gì trong việc.
for (const [ten, cot, hoi, gui, loai] of [
  ['hẹn hỏi lại mai', { giao_cho: 'Lan' }, null, { data: 'g:1:1' }, 'nut_hoi_lai'],
  ['ô hỏi: đúng như AI đoán', {}, ['viec', ['Đúng là việc', 'Không phải việc']], { data: 'h:1:0' }, 'hoi_tra_loi'],
  ['ô hỏi: nhắn tên người', {}, ['nguoi', []], { tin: { text: 'chị Hoa', reply_to_message: { message_id: 55, text: 'Ai nhờ việc này?' } } }, 'hoi_tra_loi'],
  ['ô hỏi: bỏ qua câu hỏi', {}, ['gio', ['09:00', '14:00']], { data: 'h:1:bo' }, 'hoi_bo_qua'],
]) {
  test(`Telegram, động tới việc trễ 10 ngày thì chưa bị cất vào Để sau: ${ten}`, async () => {
    const nay = Date.now();
    const sau = (n) => new Date(nay + n * 86400000).toISOString();
    const { db, env } = await moiTruong({ tieu_de: 'Khảo sát bạn đọc 2031', han_ngay: congNgay(ngayVN(), -10), tao_luc: sau(-30), ...cot });
    if (hoi) db.prepare("INSERT INTO cau_hoi_ai (id, to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tg_tin_id, tao_luc) VALUES (1, 't', 1, ?, '?', ?, 'cho', 55, 'x')").run(hoi[0], JSON.stringify(hoi[1]));
    await quaWebhook(env, gui);
    // Việc đã giao: máy nhắc đúng ngày hẹn và hôm sau rồi hết chờ. Người dùng mới bấm hai ngày trước nên việc vẫn được giữ.
    await ghiLai(env, async () => { for (const n of [1, 2]) await nhacViecGiao(env, 't', sau(n)); });
    assert.equal(await catDeSau(env, 't', sau(2)), 0);
    assert.match(await lenhViec(env, 't'), /Khảo sát bạn đọc 2031/);
    assert.deepEqual({ ...db.prepare('SELECT nguon, loai, viec_id FROM nhat_ky_hanh_dong').get() }, { nguon: 'telegram', loai, viec_id: 1 });
    assert.equal(await catDeSau(env, 't', sau(9)), 1, 'quá 7 ngày không ai động tới nữa thì cất');
  });
}

test('bấm nút của một việc: chỉ gỡ nút của việc đó, ghi kết quả kèm số thứ tự; tin nhắc một việc thì gỡ hết nút như trước', async () => {
  const { env, doc } = await moiTruong({ han_ngay: '2026-12-10' }, { han_ngay: '2026-12-10' });
  const hang = (id, so) => [{ text: `${so}. Đồng ý`, callback_data: `v:${id}:han:2099-12-30` }, { text: `${so}. Xong`, callback_data: `v:${id}:xong` }, { text: `${so}. Bỏ`, callback_data: `v:${id}:bo` }];
  const bam = async (data, message) => {
    const cho = [];
    const goi = await ghiLai(env, async () => {
      await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) },
        body: JSON.stringify({ callback_query: { id: '1', data, message: { message_id: 7, chat: { id: 99 }, ...message } } }) }), env, { waitUntil: (p) => cho.push(p) });
      await Promise.all(cho);
    });
    return goi.find((g) => g.p === 'editMessageText');
  };
  const sua = await bam('v:2:xong', { text: 'Việc quá hạn\n1. A\n2. B', reply_markup: { inline_keyboard: [hang(1, 1), hang(2, 2)] } });
  assert.equal(doc('trang_thai', 2), 'xong');
  assert.equal(sua.text, 'Việc quá hạn\n1. A\n2. B\n2. Đã đánh dấu xong.');
  assert.deepEqual(sua.ma, [['v:1:han:2099-12-30', 'v:1:xong', 'v:1:bo']]);
  const cuoi = await bam('v:1:han:2099-12-30', { text: 'x', reply_markup: { inline_keyboard: [hang(1, 1)] } });
  assert.equal(cuoi.text, 'x\n1. Đã đặt hạn 30/12.');
  assert.deepEqual(cuoi.ma ?? [], []);
  // Tin nhắc một việc đã giao: có nút mở khung soạn và nút hẹn lại, bấm Xong thì gỡ hết.
  const mot = await bam('v:1:xong', { text: 'Đến ngày hỏi lại Lan', reply_markup: { inline_keyboard: [[{ text: 'Mở khung soạn Zalo', url: 'https://x' }], [{ text: 'Đã xong', callback_data: 'v:1:xong' }, { text: 'Hỏi lại mai', callback_data: 'g:1:1' }]] } });
  assert.equal(mot.text, 'Đến ngày hỏi lại Lan\nĐã đánh dấu xong.');
  assert.deepEqual(mot.ma ?? [], []);
});

test('bấm nút của một tin đã dài gần hết giới hạn: bỏ bớt phần đầu tin để kết quả vẫn ghi được và nút vẫn gỡ được', async () => {
  const { env } = await moiTruong({ han_ngay: '2026-12-10' });
  const nut = [[{ text: '1. Xong', callback_data: 'v:1:xong' }]];
  const goi = await quaWebhook(env, { data: 'v:1:xong', tin: { text: `Đầu tin ${'a'.repeat(4080)}`, reply_markup: { inline_keyboard: nut } } });
  const sua = goi.find((g) => g.p === 'editMessageText');
  assert.ok(sua.text.length <= 4096, 'Telegram từ chối tin trên 4.096 ký tự');
  assert.match(sua.text, /a\n1\. Đã đánh dấu xong\.$/);
  assert.deepEqual(sua.ma ?? [], []);
});

test('bấm nhanh nhiều việc trong một tin: lượt sau tới khi tin chưa kịp sửa thì vẫn giữ kết quả của lượt trước', async () => {
  const { db, env } = await moiTruong(...[1, 2, 3, 4].map(() => ({ han_ngay: '2026-12-10' })));
  const nut = [1, 2, 3, 4].map((i) => [{ text: `${i}. Đồng ý`, callback_data: `v:${i}:han:2099-12-30` }, { text: `${i}. Xong`, callback_data: `v:${i}:xong` }, { text: `${i}. Bỏ`, callback_data: `v:${i}:bo` }]);
  const message = { message_id: 7, date: Math.floor(Date.now() / 1000) - 60, chat: { id: 99 }, text: 'Danh sách', reply_markup: { inline_keyboard: nut } };
  db.exec("INSERT INTO nhat_ky_hanh_dong (to_chuc_id, viec_id, nguon, loai, luc) VALUES ('t', 4, 'telegram', 'nut_xong', '2026-12-01T00:00:00.000Z')"); // lựa chọn cũ, trước khi gửi tin này
  const goi = await ghiLai(env, async () => {
    const cho = [];
    for (const data of ['v:1:han:2099-12-30', 'v:3:bo', 'v:2:xong']) {
      await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) }, body: JSON.stringify({ callback_query: { id: '1', data, message } }) }), env, { waitUntil: (p) => cho.push(p) });
    }
    await Promise.all(cho);
  });
  const cuoi = goi.filter((g) => g.p === 'editMessageText').at(-1);
  assert.equal(cuoi.text, 'Danh sách\n1. Đã đặt hạn 30/12.\n2. Đã đánh dấu xong.\n3. Đã bỏ việc này.');
  assert.deepEqual(cuoi.ma, [['v:4:han:2099-12-30', 'v:4:xong', 'v:4:bo']]);
});

test('sáng thứ Hai: sau báo cáo là các việc mới vào Để sau, mỗi tin 10 việc, nút Giữ kèm hạn và Bỏ; đã liệt kê rồi thì thôi', async () => {
  const T2 = vn('2026-12-28', '08:00');
  const cat = vn('2026-12-22', '23:00');
  const { db, env, doc } = await moiTruong(...Array.from({ length: 12 }, () => ({ han_ngay: '2026-12-01', de_sau_luc: cat })), { han_ngay: '2026-12-26' }, { de_sau_luc: cat, trang_thai: 'huy' }, { to_chuc_id: 't2', de_sau_luc: cat });
  const goi = await ghiLai(env, () => baoCaoTuan(env, T2));
  assert.equal(goi.length, 3);
  assert.match(goi[0].text, /^Báo cáo tuần[^]*\n- Còn mở: 1, trong đó quá hạn: 1\n- Trong Để sau: 12 việc/);
  assert.match(goi[1].text, /^Mới vào Để sau: 12 việc \(tin 1\/2\)\. [^\n]*không bấm thì việc nằm yên[^\n]*\n\n1\. Nộp báo cáo 1 \(hạn 01\/12\)\n/);
  assert.equal(goi[1].nut.length, 10);
  assert.deepEqual([goi[1].nut[0], goi[1].nut[9]], [['1. Giữ, hạn 29/12', '1. Bỏ'], ['10. Giữ, hạn 09/01', '10. Bỏ']]);
  assert.deepEqual(goi[1].ma[0], ['v:1:han:2026-12-29', 'v:1:bo']);
  assert.match(goi[2].text, /\n\n11\. Nộp báo cáo 11 \(hạn 01\/12\)\n12\. /);
  assert.deepEqual(goi[2].nut, [['11. Giữ, hạn 29/12', '11. Bỏ'], ['12. Giữ, hạn 30/12', '12. Bỏ']]);
  // Bấm Giữ thì việc trở lại danh sách hằng ngày.
  await apDungNutViec(env, 't', phanTichNut('v:1:han:2026-12-29'), T2);
  assert.deepEqual([doc('de_sau_luc', 1), doc('han_ngay', 1), doc('de_sau_luc', 2)], [null, '2026-12-29', cat]);
  // Thứ Hai sau chỉ nêu việc mới vào Để sau, kể cả việc từng được giữ rồi lại trễ.
  db.exec(`UPDATE viec SET de_sau_luc = '${vn('2027-01-10', '23:00')}' WHERE id = 1; UPDATE viec SET de_sau_luc = '${vn('2027-01-08', '23:00')}' WHERE id = 13`);
  const sau = await ghiLai(env, () => baoCaoTuan(env, vn('2027-01-11', '08:00')));
  assert.equal(sau.length, 2);
  assert.match(sau[0].text, /Trong Để sau: 13 việc/);
  assert.deepEqual([...sau[1].text.matchAll(/^\d+\. Nộp báo cáo (\d+)/gm)].map((m) => m[1]).sort(), ['1', '13']);
  assert.doesNotMatch(sau[1].text, /tin 1\/1/);
});

test('sáng thứ Hai: việc cất bằng tay còn hạn phía trước thì Giữ giữ đúng hạn đó; việc chưa có hạn thì có ngày đề nghị', async () => {
  const T2 = vn('2026-12-28', '08:00');
  const cat = vn('2026-12-22', '23:00');
  const { env, doc } = await moiTruong({ han_ngay: '2027-01-15', de_sau_luc: cat }, { de_sau_luc: cat });
  const goi = await ghiLai(env, () => baoCaoTuan(env, T2));
  assert.match(goi[1].text, /^Mới vào Để sau: 2 việc\. [^]*\n\n1\. Nộp báo cáo 1 \(hạn 15\/01\)\n2\. Nộp báo cáo 2$/);
  assert.deepEqual(goi[1].ma, [['v:1:han:2027-01-15', 'v:1:bo'], ['v:2:han:2026-12-30', 'v:2:bo']]);
  for (const ma of goi[1].ma) await apDungNutViec(env, 't', phanTichNut(ma[0]), T2);
  assert.deepEqual([1, 2].map((i) => [doc('de_sau_luc', i), doc('han_ngay', i)]), [[null, '2027-01-15'], [null, '2026-12-30']]);
});

test('sáng thứ Hai: việc cất bằng tay mà hạn đúng hôm nay thì Giữ đưa việc về với chính hạn hôm nay', async () => {
  const T2 = vn('2026-12-28', '08:00');
  const { env, doc } = await moiTruong({ han_ngay: '2026-12-28', de_sau_luc: vn('2026-12-22', '23:00') });
  const [, tin] = await ghiLai(env, () => baoCaoTuan(env, T2));
  assert.deepEqual([tin.nut, tin.ma], [[['1. Giữ, hạn 28/12', '1. Bỏ']], [['v:1:han:2026-12-28', 'v:1:bo']]]);
  assert.equal(await apDungNutViec(env, 't', phanTichNut(tin.ma[0][0]), T2), 'Đã đặt hạn 28/12.');
  assert.deepEqual([doc('de_sau_luc', 1), doc('han_ngay', 1)], [null, '2026-12-28']);
});

test('sáng thứ Hai: gửi hỏng giữa chừng thì tuần sau vẫn liệt kê đủ các việc chưa gửi; báo cáo tuần tắt, không có việc mới cất thì không gửi', async () => {
  const cat = vn('2026-12-22', '23:00');
  const { env } = await moiTruong(...Array.from({ length: 12 }, () => ({ han_ngay: '2026-12-01', de_sau_luc: cat })));
  const that = globalThis.fetch;
  let lan = 0;
  globalThis.fetch = async (_u, o) => (o.body.includes('inline_keyboard') && ++lan === 2 ? Response.json({ ok: false, description: 'bị từ chối' }, { status: 400 }) : Response.json({ ok: true, result: {} }));
  try { assert.equal((await baoCaoTuan(env, vn('2026-12-28', '08:00'))).so_muc, 1); } finally { globalThis.fetch = that; }
  const sau = await ghiLai(env, () => baoCaoTuan(env, vn('2027-01-04', '08:00')));
  assert.deepEqual([...sau[1].text.matchAll(/^\d+\. Nộp báo cáo (\d+)/gm)].map((m) => m[1]), ['11', '12']);
  await ghiCaiDat(env, 't', 'luong_bat_bao-cao-tuan', '0');
  assert.deepEqual(await ghiLai(env, () => baoCaoTuan(env, vn('2027-01-11', '08:00'))), []);
});

test('danh sách Để sau gửi khi Dọn cuối ngày hoặc Báo cáo tuần đang bật, kể cả việc vừa cất sáng nay; tắt cả hai thì không nêu', async () => {
  const T2 = vn('2026-12-28', '08:00');
  const { db, env, doc } = await moiTruong({ han_ngay: '2026-12-01', de_sau_luc: vn('2026-12-22', '23:00') }, { han_ngay: '2026-12-20' }, { han_ngay: '2026-12-27' });
  const bat = async (ma, gt) => { for (const { id } of db.prepare('SELECT id FROM to_chuc').all()) await ghiCaiDat(env, id, `luong_bat_${ma}`, gt); };
  let kq;
  const chay = (luc) => ghiLai(env, async () => { kq = await baoCaoTuan(env, luc); });
  await bat('bao-cao-tuan', '0');
  // Bản tin cùng giờ cũng dọn, nhưng hai tác vụ không chờ nhau: bản tin chưa chạy thì việc 2, vừa đủ ngày cất, vẫn có trong danh sách sáng nay.
  const goi = await chay(T2);
  assert.equal(goi.length, 1);
  assert.match(goi[0].text, /^Mới vào Để sau: 2 việc\. [^]*\n\n1\. Nộp báo cáo 1 \(hạn 01\/12\)\n2\. Nộp báo cáo 2 \(hạn 20\/12\)$/);
  assert.deepEqual(await chay(vn('2027-01-04', '08:00')).then((ds) => ds.map((g) => g.text)), ['Mới vào Để sau: 1 việc. Các việc này không còn trong danh sách hằng ngày. Giữ là đưa về với hạn ghi trên nút; không bấm thì việc nằm yên trong Để sau.\n\n1. Nộp báo cáo 3 (hạn 27/12)']);
  assert.match(kq.ghi_chu, /1 việc mới vào Để sau/);
  assert.deepEqual([await chay(vn('2027-01-11', '08:00')), kq], [[], { bo_qua: true }], 'không có việc mới cất thì thôi');
  // Tắt nốt mục Dọn cuối ngày: không nêu nữa. Bật lại báo cáo tuần: máy không cất thêm, nhưng việc đã cất mà chưa nêu thì vẫn nêu.
  db.exec(`UPDATE viec SET de_sau_luc = '${vn('2027-01-12', '10:00')}' WHERE id = 1`);
  await bat('don-cuoi-ngay', '0');
  assert.deepEqual([await chay(vn('2027-01-18', '08:00')), kq], [[], { bo_qua: true }]);
  await bat('bao-cao-tuan', '1');
  assert.deepEqual((await chay(vn('2027-01-18', '08:00'))).map((g) => g.text.slice(0, 12)), ['Báo cáo tuần', 'Mới vào Để s']);
  assert.deepEqual((await chay(vn('2027-01-25', '08:00'))).map((g) => g.text.slice(0, 12)), ['Báo cáo tuần'], 'đã nêu rồi thì thôi');
  assert.equal(doc('de_sau_luc', 1), vn('2027-01-12', '10:00'));
});

test('hai lượt dọn chồng nhau: lượt sau đọc trước khi lượt kia ghi thì việc vẫn chỉ vào Để sau một lần', async () => {
  const { db, env, doc } = await moiTruong({ han_ngay: '2026-12-01', tao_luc: vn('2026-11-20', '08:00') });
  const chen = { ...env, CSDL: { ...env.CSDL, batch: async (ds) => { await catDeSau(env, 't', SANG); return env.CSDL.batch(ds); } } };
  await catDeSau(chen, 't', vn('2026-12-16', '08:01'));
  assert.deepEqual([db.prepare("SELECT COUNT(*) AS n FROM viec_su_kien WHERE loai = 'de_sau'").get().n, doc('de_sau_luc', 1)], [1, SANG]);
});

for (const [ten, f, luc, nhan, ghi] of [
  ['bản tin', banTinNgay, SANG, ['Bản tin sáng'], 'Gửi bản tin cho 1 tổ chức'],
  ['báo cáo tuần và danh sách Để sau', baoCaoTuan, vn('2026-12-21', '08:00'), ['Báo cáo tuần', 'Mới vào Để sau'], 'Gửi báo cáo tuần cho 1 tổ chức, nêu 1 việc mới vào Để sau'],
]) {
  test(`một tổ chức chặn bot thì tổ chức sau vẫn nhận ${ten}; lỗi ghi vào nhật ký chạy, không ai nhận được thì tác vụ báo lỗi`, async () => {
    const { env } = await moiTruong({ han_ngay: '2026-12-16' }, { to_chuc_id: 't2', han_ngay: '2026-12-16' }, { to_chuc_id: 't2', han_ngay: '2027-01-15', de_sau_luc: vn('2026-12-14', '09:00') });
    await ghiCaiDat(env, 't2', 'telegram_chat_id', '77');
    const that = globalThis.fetch;
    const chay = async (...chan) => {
      const tin = [];
      globalThis.fetch = async (_u, o) => {
        const { chat_id: chat, text } = JSON.parse(o.body);
        if (chan.includes(chat)) return Response.json({ ok: false, description: 'Forbidden: bot was blocked by the user' }, { status: 403 });
        tin.push(`${chat} ${/^(Bản tin sáng|Báo cáo tuần|Mới vào Để sau)/.exec(text)?.[0]}`);
        return Response.json({ ok: true, result: {} });
      };
      try { return { tin, ...(await f(env, luc)) }; } finally { globalThis.fetch = that; }
    };
    assert.deepEqual(await chay('99'), { tin: nhan.map((t) => `77 ${t}`), so_muc: 1, ghi_chu: `${ghi}, lỗi 1 tổ chức (tổ chức t: Telegram từ chối: Forbidden: bot was blocked by the user)` });
    await assert.rejects(chay('99', '77'), { message: ['t', 't2'].map((t) => `tổ chức ${t}: Telegram từ chối: Forbidden: bot was blocked by the user`).join('; ') });
  });
}

test('báo cáo tuần gửi hỏng thì việc mới vào Để sau vẫn được nêu, lỗi vẫn ghi vào nhật ký chạy', async () => {
  const { env } = await moiTruong({ han_ngay: '2026-12-01', de_sau_luc: vn('2026-12-22', '23:00') });
  const that = globalThis.fetch;
  const nhan = [];
  globalThis.fetch = async (_u, o) => {
    const { text } = JSON.parse(o.body);
    if (/^Báo cáo tuần/.test(text)) return Response.json({ ok: false, description: 'bị từ chối' }, { status: 400 });
    nhan.push(text.slice(0, 22));
    return Response.json({ ok: true, result: {} });
  };
  let kq;
  try { kq = await baoCaoTuan(env, vn('2026-12-28', '08:00')); } finally { globalThis.fetch = that; }
  assert.deepEqual(nhan, ['Mới vào Để sau: 1 việc']);
  assert.match(kq.ghi_chu, /nêu 1 việc mới vào Để sau, lỗi 1 tổ chức \(tổ chức t: [^)]*bị từ chối\)$/);
});

test('tên việc rất dài: tin việc trễ và tin Để sau vẫn nêu đủ việc của mọi hàng nút, trong giới hạn của Telegram', async () => {
  const dai = (i) => `Nộp báo cáo ${i} ${'📎'.repeat(500)}`; // biểu tượng dài hai đơn vị, tên 1 đến 9 bị cắt đúng giữa một biểu tượng
  const { env } = await moiTruong(...[1, 2, 3, 4, 5].map((i) => ({ tieu_de: dai(i), han_ngay: '2026-12-27' })), ...Array.from({ length: 10 }, (_, i) => ({ tieu_de: dai(i + 6), han_ngay: '2026-12-01', gio_hen: '09:00', de_sau_luc: vn('2026-12-22', '23:00') })));
  const T2 = vn('2026-12-28', '08:00');
  for (const [f, dau, so] of [[banTinNgay, /^Việc quá hạn cần chọn/, 5], [baoCaoTuan, /^Mới vào Để sau/, 10]]) {
    const tin = (await ghiLai(env, () => f(env, T2))).find((g) => dau.test(g.text));
    assert.deepEqual([tin.nut.length, [...tin.text.matchAll(/^(\d+)\. Nộp báo cáo \d+ 📎+… \(hạn \d\d\/12/gmu)].map((m) => Number(m[1]))], [so, Array.from({ length: so }, (_, i) => i + 1)]);
    assert.ok(tin.text.length < 3900 && tin.text.isWellFormed(), 'cắt giữa một ký tự ghép thì Telegram từ chối cả tin');
  }
});

test('báo cáo tuần: một dòng số việc chưa có hạn mà quá 7 ngày không ai động tới, kèm đường dẫn trang Việc', async () => {
  const cu = vn('2026-12-10', '09:00');
  const moi = vn('2026-12-25', '09:00');
  const { db, env } = await moiTruong({ tao_luc: cu }, { tao_luc: cu }, { tao_luc: cu }, { tao_luc: moi }, { tao_luc: cu, de_sau_luc: moi }, { tao_luc: cu, han_ngay: '2027-01-20' }, { tao_luc: cu, bat_dau_luc: moi }, { tao_luc: cu, giao_cho: 'Lan', hoi_lai_ngay: '2026-12-30' });
  db.exec(`INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, luc) VALUES ('t', 3, 'tien_do', '${moi}')`);
  env.PUBLIC_ORIGIN = 'https://plan.vi-du.vn';
  const bao = async () => (await ghiLai(env, () => baoCaoTuan(env, vn('2026-12-28', '08:00'))))[0].text;
  assert.match(await bao(), /\nChưa có hạn và quá 7 ngày không ai động tới: 2 việc, xem https:\/\/plan\.vi-du\.vn\/#viec\n/);
  db.exec("UPDATE viec SET han_ngay = '2027-01-20' WHERE id IN (1, 2)");
  assert.doesNotMatch(await bao(), /Chưa có hạn/);
});

// ---- Nút chọn ngày của việc mới (PM chọn 27/12/2026) ----
test('thứ Hai tuần sau: tính theo ngày bấm, Chủ nhật thì là tuần kế nữa, gặp ngày lễ thì lùi một ngày', () => {
  assert.deepEqual(['21', '22', '23', '24', '25', '26'].map((n) => dauTuanSau(`2026-12-${n}`)), Array(6).fill('2026-12-28'));
  assert.equal(dauTuanSau('2026-12-27'), '2027-01-04', 'thứ Hai 28/12 đã có nút Mai');
  assert.equal(dauTuanSau('2026-12-28'), '2027-01-04');
  assert.equal(dauTuanSau('2028-12-27'), '2029-01-02', '01/01/2029 là thứ Hai');
});

test('nút Mai, Tuần sau của việc mới: ngày tính lúc bấm, ghi là người dùng đặt hạn, đồng bộ Google', async () => {
  const CN = vn('2026-12-27', '21:00');
  const { db, env, doc } = await moiTruong({}, {}, { tieu_de: 'Họp nhóm rà soát' });
  const bam = (id, x, luc = CN) => apDungNutViec(env, 't', phanTichNut(`v:${id}:${x}`), luc);
  assert.equal(await bam(1, 'nmai'), 'Đã đặt hạn 28/12.');
  assert.equal(await bam(2, 'ntuan'), 'Đã đặt hạn 04/01.');
  assert.deepEqual([1, 2].map((id) => [doc('han_ngay', id), doc('can_dong_bo', id)]), [['2026-12-28', 1], ['2027-01-04', 1]]);
  assert.deepEqual(db.prepare('SELECT viec_id, loai, truoc, sau FROM nhat_ky_hanh_dong').all().map((r) => ({ ...r })), [
    { viec_id: 1, loai: 'nut_dat_han', truoc: null, sau: '2026-12-28' }, { viec_id: 2, loai: 'nut_dat_han', truoc: null, sau: '2027-01-04' }]);
  // Bấm muộn mấy ngày trên tin cũ: ngày mai là ngày mai của lúc bấm. Chọn ngày không kèm giờ thì hết ngày việc vẫn còn, dù tên là cuộc họp.
  assert.equal(await bam(3, 'nmai', vn('2027-01-05', '09:00')), 'Đã đặt hạn 06/01.');
  await dongHenDaQua(env, 't', vn('2027-01-08', '23:00'));
  assert.equal(doc('trang_thai', 3), 'mo');
});

test('nút Mai, Tuần sau khi việc đã đổi từ lúc gửi tin: hạn người dùng tự đặt thì giữ, việc đã đóng thì mở lại, việc đã gộp thì chỉ sang việc kia', async () => {
  const { db, env, doc } = await moiTruong({ han_ngay: '2027-01-15' }, { trang_thai: 'xong', xong_luc: 'x' }, { trang_thai: 'huy' }, { tieu_de: 'Nộp hồ sơ thầu' }, { de_sau_luc: SANG }, { han_ngay: '2026-12-10' });
  db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('t', 3, 'huy', 'x', 'x', 'Trùng với việc #4')");
  const bam = (id, x) => apDungNutViec(env, 't', phanTichNut(`v:${id}:${x}`), SANG);
  assert.equal(await bam(1, 'nmai'), 'Việc này đang có hạn 15/01 nên giữ nguyên.');
  assert.equal(await bam(2, 'nmai'), 'Đã mở lại và đặt hạn 17/12.');
  assert.equal(await bam(3, 'ntuan'), 'Việc này đã gộp vào việc #4 "Nộp hồ sơ thầu". Bạn đặt ngày ở việc đó.');
  assert.equal(await bam(5, 'ntuan'), 'Đã đặt hạn 21/12.');
  assert.equal(await bam(6, 'nmai'), 'Đã đặt hạn 17/12.', 'hạn cũ đã qua thì đặt hạn mới');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((id) => [doc('trang_thai', id), doc('han_ngay', id), doc('de_sau_luc', id)]), [['mo', '2027-01-15', null], ['mo', '2026-12-17', null], ['huy', null, null], ['mo', null, null], ['mo', '2026-12-21', null], ['mo', '2026-12-17', null]]);
});

test('nút Để sau: cất kèm lịch sử và nhật ký, bấm lại không ghi thêm; việc vừa có hạn thì giữ hạn, việc đã đóng thì giữ nguyên', async () => {
  const { db, env, doc } = await moiTruong({}, { han_ngay: '2027-01-15' }, { trang_thai: 'xong', xong_luc: 'x' }, { trang_thai: 'huy' }, { tieu_de: 'Nộp hồ sơ thầu' }, { han_ngay: '2026-12-10' }, { han_ngay: '2026-12-16', gio_hen: '07:00' });
  db.exec("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('t', 4, 'huy', 'x', 'x', 'Trùng với việc #5')");
  const bam = (id) => apDungNutViec(env, 't', phanTichNut(`v:${id}:sau`), SANG);
  const suKien = (id) => db.prepare('SELECT loai, noi_dung, luc FROM viec_su_kien WHERE viec_id = ?').all(id).map((r) => ({ ...r }));
  const nhatKy = (id) => db.prepare('SELECT loai FROM nhat_ky_hanh_dong WHERE viec_id = ?').all(id).map((r) => r.loai);
  assert.deepEqual([await bam(1), await bam(1)], ['Đã cất vào Để sau.', 'Đã cất vào Để sau.']);
  assert.deepEqual([doc('de_sau_luc', 1), doc('trang_thai', 1), suKien(1), nhatKy(1)], [SANG, 'mo', [{ loai: 'de_sau', noi_dung: 'Nộp báo cáo 1', luc: SANG }], ['nut_de_sau']]);
  assert.equal(await bam(2), 'Việc này đang có hạn 15/01 nên giữ nguyên.');
  assert.deepEqual([doc('de_sau_luc', 2), doc('han_ngay', 2), suKien(2), nhatKy(2)], [null, '2027-01-15', [], ['nut_giu_han']]);
  assert.equal(await bam(3), 'Việc này đã đóng nên giữ nguyên.');
  assert.deepEqual([doc('de_sau_luc', 3), doc('trang_thai', 3), suKien(3), nhatKy(3)], [null, 'xong', [], []]);
  assert.equal(await bam(4), 'Việc này đã gộp vào việc #5 "Nộp hồ sơ thầu". Bạn cất ở việc đó.');
  assert.equal(doc('de_sau_luc', 5), null);
  assert.deepEqual([await bam(6), await bam(7)], ['Đã cất vào Để sau.', 'Đã cất vào Để sau.'], 'hạn đã qua thì không còn gì để giữ');
  assert.deepEqual([doc('de_sau_luc', 6), doc('han_ngay', 6)], [SANG, '2026-12-10']);
});

test('việc của tin nhiều việc đã được dời bằng nút ở tin nhắc khác: tin này cũng ghi kết quả đó và gỡ nút của việc đó', async () => {
  const { env } = await moiTruong({ han_ngay: congNgay(ngayVN(), 3) }, { han_ngay: congNgay(ngayVN(), 3) }, {});
  const nut = [1, 2, 3].map((i) => [{ text: `${i}. Xong`, callback_data: `v:${i}:xong` }, { text: `${i}. Bỏ`, callback_data: `v:${i}:bo` }]);
  await apDungNutViec(env, 't', { viec_id: 1, hanh_dong: 'mai' });
  await apDungNutViec(env, 't', { viec_id: 2, hanh_dong: 'tuan' });
  const goi = await quaWebhook(env, { data: 'v:3:xong', tin: { date: Math.floor(Date.now() / 1000) - 60, text: 'Danh sách', reply_markup: { inline_keyboard: nut } } });
  const sua = goi.find((g) => g.p === 'editMessageText');
  const ngan = (n) => { const d = congNgay(ngayVN(), n); return `${d.slice(8)}/${d.slice(5, 7)}`; };
  assert.equal(sua.text, `Danh sách\n1. Đã dời sang ${ngan(4)}.\n2. Đã dời sang ${ngan(10)}.\n3. Đã đánh dấu xong.`);
  assert.deepEqual(sua.ma ?? [], []);
});

// Tin gửi đã lâu: Telegram báo có người bấm nút mà không gửi kèm chữ của tin. Sửa lúc đó là thay cả tin bằng mỗi dòng kết quả.
for (const [ten, data] of [['nút của một việc', 'v:1:xong'], ['hẹn hỏi lại', 'g:1:1'], ['duyệt đề xuất', 'dx:1:bo'], ['ô hỏi', 'h:1:bo'], ['bỏ qua người đang chờ', `c:1:${Date.parse(SANG) / 1000}`]]) {
  test(`tin quá cũ, không có chữ kèm theo: ${ten} vẫn trả lời nhanh, tin để nguyên`, async () => {
    const { db, env } = await moiTruong({ giao_cho: 'Lan' });
    db.exec("INSERT INTO cau_hoi_ai (id, to_chuc_id, viec_id, loai, cau_hoi, lua_chon, trang_thai, tao_luc) VALUES (1, 't', 1, 'viec', '?', '[\"Đúng\"]', 'cho', 'x'); INSERT INTO de_xuat_tro_ly (id, to_chuc_id, loai, tieu_de, du_lieu, khoa, trang_thai, tao_luc) VALUES (1, 't', 'tao_viec', 'x', '{}', 'k1', 'cho', 'x')");
    db.prepare("INSERT INTO dang_cho (id, to_chuc_id, khoa, ten, moc, cap_nhat_luc) VALUES (1, 't', 'ca-nhan:lan', 'Lan', ?, 'x')").run(SANG);
    const cho = [];
    const goi = await ghiLai(env, async () => {
      await nhanWebhook(new Request('https://x/nhan/telegram', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': await biMatWebhook(BOT) }, body: JSON.stringify({ callback_query: { id: '1', data, from: { id: 99 }, message: { message_id: 7, date: 0, chat: { id: 99, type: 'private' } } } }) }), env, { waitUntil: (p) => cho.push(p) });
      await Promise.all(cho);
    });
    assert.deepEqual(goi.map((g) => g.p), ['answerCallbackQuery']);
    assert.doesNotMatch(goi[0].text, /không còn dùng được/, 'nút có làm việc');
  });
}

// ---- Danh sách Để sau sáng thứ Hai: chỉ việc máy hoặc người dùng cất, dự án đang chạy đứng trước, tối đa 30 việc ----
test('sáng thứ Hai: việc cất khi dọn dữ liệu thì không nêu; máy cất lại sau đó thì nêu', async () => {
  const cat = vn('2026-12-22', '23:00');
  const { db, env } = await moiTruong({ de_sau_luc: cat }, { de_sau_luc: cat }, { de_sau_luc: cat });
  const ghi = db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('t', ?, ?, 'x', 'x', ?)");
  for (const [id, loai, lyDo] of [[1, 'de_sau', '[Sửa dữ liệu] Mảng không còn phụ trách'], [2, 'de_sau', '[Sửa dữ liệu] Mảng không còn phụ trách'], [2, 'dua_ve', null], [2, 'de_sau', null], [3, 'de_sau', 'Chưa cần tới']]) ghi.run(id, loai, lyDo);
  const goi = await ghiLai(env, () => baoCaoTuan(env, vn('2026-12-28', '08:00')));
  assert.match(goi[0].text, /Trong Để sau: 3 việc/);
  assert.match(goi[1].text, /^Mới vào Để sau: 2 việc\. [^]*\n\n1\. Nộp báo cáo 2\n2\. Nộp báo cáo 3$/);
});

test('sáng thứ Hai: việc của dự án đang chạy đứng trước, rồi việc vào trước; tối đa 30 việc, ghi còn bao nhiêu, thứ Hai sau nêu tiếp', async () => {
  const [cu, moi] = [vn('2026-12-20', '23:00'), vn('2026-12-27', '23:00')];
  const { db, env } = await moiTruong({ de_sau_luc: cu }, { de_sau_luc: moi }, { du_an_id: 1, de_sau_luc: cu }, { du_an_id: 2, de_sau_luc: moi }, { du_an_id: 2, de_sau_luc: cu }, ...Array.from({ length: 30 }, () => ({ de_sau_luc: moi })));
  db.exec("INSERT INTO du_an (id, to_chuc_id, ten, ngung_luc, tao_luc) VALUES (1, 't', 'Đã ngừng', 'x', 'x'), (2, 't', 'Đang chạy', NULL, 'x')");
  const nhom = (goi) => goi.filter((g) => /^Mới vào/.test(g.text));
  const so = (goi) => nhom(goi).flatMap((g) => [...g.text.matchAll(/^\d+\. Nộp báo cáo (\d+)$/gm)].map((x) => Number(x[1])));
  const goi = await ghiLai(env, () => baoCaoTuan(env, vn('2026-12-28', '08:00')));
  assert.deepEqual([so(goi).slice(0, 5), so(goi).length, nhom(goi).length], [[5, 4, 1, 3, 2], 30, 3]);
  assert.match(nhom(goi)[0].text, /^Mới vào Để sau: 35 việc, hôm nay nêu 30, còn 5 việc để thứ Hai sau \(tin 1\/3\)\. /);
  const sau = await ghiLai(env, () => baoCaoTuan(env, vn('2027-01-04', '08:00')));
  assert.deepEqual(so(sau), [31, 32, 33, 34, 35]);
  assert.match(nhom(sau)[0].text, /^Mới vào Để sau: 5 việc\. /);
});

test('báo cáo tuần: việc đóng khi dọn dữ liệu không tính vào số xong trong tuần, cũng không nêu là xong muộn', async () => {
  const xong = { trang_thai: 'xong', xong_luc: vn('2026-12-27', '12:00'), han_ngay: '2026-12-20' };
  const { db, env } = await moiTruong({ ...xong, tieu_de: 'Nộp hồ sơ thầu' }, { ...xong, tieu_de: 'Gửi biên bản' }, { ...xong, tieu_de: 'Soạn đề cương' });
  const ghi = db.prepare("INSERT INTO viec_su_kien (to_chuc_id, viec_id, loai, noi_dung, luc, ly_do) VALUES ('t', ?, 'xong', 'x', 'x', ?)");
  [null, '[Claude làm xong] https://vi-du.vn', '[Sửa dữ liệu] Đã xong từ lâu'].forEach((lyDo, i) => ghi.run(i + 1, lyDo));
  const [tin] = await ghiLai(env, () => baoCaoTuan(env, vn('2026-12-28', '08:00')));
  assert.match(tin.text, /\n- Xong trong tuần: 2\n/);
  const soLieu = env.ai.join('\n');
  assert.match(soLieu, /Nộp hồ sơ thầu/);
  assert.match(soLieu, /Gửi biên bản/);
  assert.doesNotMatch(soLieu, /Soạn đề cương/);
});
